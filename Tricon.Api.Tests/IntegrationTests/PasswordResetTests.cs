using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Data.Sqlite;
using Tricon.Api.Controllers;
using Tricon.Api.Data;
using Tricon.Api.DTOs;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public sealed class FakeEmailService : IEmailService
{
    public readonly List<EmailMessage> Sent = new();
    public bool Fail;
    public EmailErrorCode FailCode = EmailErrorCode.ProviderError;
    public TimeSpan Delay;

    public Task<EmailResult> SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        if (Delay > TimeSpan.Zero)
        {
            Thread.Sleep(Delay);
            ct.ThrowIfCancellationRequested();
        }
        if (Fail) return Task.FromResult(EmailResult.Fail(FailCode, "provider boom"));
        Sent.Add(message);
        return Task.FromResult(EmailResult.Ok());
    }
}

public sealed class FakeTimeProvider : TimeProvider
{
    private DateTimeOffset _now;
    public FakeTimeProvider(DateTimeOffset now) => _now = now;
    public override DateTimeOffset GetUtcNow() => _now;
    public void Advance(TimeSpan span) => _now = _now.Add(span);
}

public sealed class FailProvider : IEmailProvider
{
    public string Name => "Fail";
    public Task<EmailResult> SendAsync(EmailMessage message, CancellationToken ct = default) =>
        Task.FromResult(EmailResult.Fail(EmailErrorCode.ProviderError, "boom"));
}

public sealed class SlowProvider : IEmailProvider
{
    public string Name => "Slow";
    public readonly TimeSpan Delay;
    public SlowProvider(TimeSpan delay) => Delay = delay;
    public async Task<EmailResult> SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        await Task.Delay(Delay, ct).ConfigureAwait(false);
        return EmailResult.Ok();
    }
}

public class PasswordResetTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AppDbContext _db;
    private readonly IServiceScope _scope;
    private readonly UserManager<AppUser> _users;
    private readonly SignInManager<AppUser> _signIn;
    private readonly PasswordResetService _reset;
    private readonly FakeEmailService _email;
    private readonly FakeTimeProvider _time;

    public PasswordResetTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options;
        _db = new AppDbContext(options);
        _db.Database.EnsureCreated();

        _email = new FakeEmailService();
        _time = new FakeTimeProvider(DateTimeOffset.UtcNow);

        var services = new ServiceCollection();
        services.AddDbContext<AppDbContext>(o => o.UseSqlite(_connection));
        services.AddDataProtection();
        services.AddHttpContextAccessor();
        services.AddLogging();
        services.AddIdentity<AppUser, IdentityRole>(o =>
        {
            o.Password.RequiredLength = 6;
            o.Password.RequireNonAlphanumeric = false;
            o.Password.RequireUppercase = false;
            o.Password.RequireLowercase = false;
            o.Password.RequireDigit = false;
            o.User.RequireUniqueEmail = true;
        }).AddEntityFrameworkStores<AppDbContext>().AddDefaultTokenProviders();
        services.AddSingleton<IEmailService>(_email);
services.AddScoped<PasswordResetService>();
        services.AddSingleton<IPasswordResetRateLimiter>(new InMemoryPasswordResetRateLimiter(_time));
        services.AddSingleton<TimeProvider>(_time);
        var config = new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string, string> { ["Frontend:Url"] = "http://localhost:5173" }).Build();
        services.AddSingleton<IConfiguration>(config);
        services.Configure<EmailOptions>(o =>
        {
            o.Provider = "Resend";
            o.ResendApiKey = "key_test";
            o.ResendFromEmail = "no-reply@tricon.test";
            o.ResendFromName = "Tricon";
            o.FrontendUrl = "http://localhost:5173";
            o.ResetTokenMinutes = 30;
            o.RateLimitEmailsPerHour = 5;
            o.RateLimitIpPerHour = 20;
        });
        _sp = services.BuildServiceProvider();
        _scope = _sp.CreateScope();
        var prov = _scope.ServiceProvider;
        _users = prov.GetRequiredService<UserManager<AppUser>>();
        _signIn = prov.GetRequiredService<SignInManager<AppUser>>();
        _reset = prov.GetRequiredService<PasswordResetService>();
    }

    private ServiceProvider _sp = null!;

    private async Task<AppUser> SeedUserAsync(string email, string password = "OldPass1!")
    {
        var user = new AppUser { UserName = email, Email = email, FullName = "Test User", EmailConfirmed = true };
        var r = await _users.CreateAsync(user, password);
        Assert.True(r.Succeeded, string.Join(",", r.Errors.Select(e => e.Description)));
        return user;
    }

    private static string ExtractToken(string html)
    {
        var m = Regex.Match(html, @"reset-password\?token=([^""&\s<]+)");
        Assert.True(m.Success, "reset token link not found in email");
        return Uri.UnescapeDataString(m.Groups[1].Value);
    }

    private static string GetMessage(OkObjectResult result)
    {
        var prop = result.Value!.GetType().GetProperty("message");
        return prop!.GetValue(result.Value)!.ToString()!;
    }

    private Task<string> ExtractSentToken()
    {
        return Task.FromResult(ExtractToken(_email.Sent.Last().HtmlBody));
    }

    private AuthController BuildController()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string, string>
            {
                ["Jwt:Key"] = "01234567890123456789012345678901",
                ["Jwt:Issuer"] = "TriconApi",
                ["Jwt:Audience"] = "TriconClient",
                ["Jwt:ExpiryDays"] = "7",
            }).Build();
        var tokenService = new TokenService(config);
        return new AuthController(
            _users, _signIn, tokenService, _reset,
            _scope.ServiceProvider.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<AuthController>.Instance)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    Connection = { RemoteIpAddress = IPAddress.Parse("1.2.3.4") },
                },
            },
        };
    }

    [Fact]
    public async Task Existing_email_sends_reset_email_with_link()
    {
        var user = await SeedUserAsync("alice@tricon.test");
        var ip = IPAddress.Parse("1.2.3.4").ToString();
        var result = await _reset.RequestResetAsync(user.Email, ip, CancellationToken.None);

        Assert.False(result.RateLimited);
        Assert.Single(_email.Sent);
        Assert.Contains(user.Email, _email.Sent[0].To);
        var token = ExtractToken(_email.Sent[0].HtmlBody);
        Assert.False(string.IsNullOrWhiteSpace(token));
        Assert.Contains("/reset-password?token=", _email.Sent[0].HtmlBody);
        Assert.Contains("Reset my password", _email.Sent[0].HtmlBody);
        Assert.Contains("expires", _email.Sent[0].HtmlBody);
        Assert.DoesNotContain(token, _email.Sent[0].Subject);
    }

    [Fact]
    public async Task Unknown_email_sends_no_email_and_returns_identical_result()
    {
        var result = await _reset.RequestResetAsync("nope@tricon.test", "1.2.3.4", CancellationToken.None);
        Assert.False(result.RateLimited);
        Assert.Empty(_email.Sent);
    }

    [Fact]
    public async Task Forgot_password_controller_returns_identical_response_for_existing_and_unknown_email()
    {
        var user = await SeedUserAsync("bob@tricon.test");
        var controller = BuildController();

        var existing = await controller.ForgotPassword(new ForgotPasswordRequest(user.Email!), CancellationToken.None);
        var unknown = await controller.ForgotPassword(new ForgotPasswordRequest("nope@tricon.test"), CancellationToken.None);

        var existingOk = Assert.IsType<OkObjectResult>(existing);
        var unknownOk = Assert.IsType<OkObjectResult>(unknown);
        Assert.Equal(GetMessage(unknownOk), GetMessage(existingOk));
        Assert.Single(_email.Sent); // only the existing email got a message
    }

    [Fact]
    public async Task Invalid_token_is_rejected()
    {
        var result = await _reset.ResetPasswordAsync("not-a-real-token", "NewPass1!", CancellationToken.None);
        Assert.False(result.Success);
        Assert.Equal(PasswordResetError.InvalidToken, result.Error);
    }

    [Fact]
    public async Task Expired_token_is_rejected()
    {
        var user = await SeedUserAsync("carol@tricon.test");
        await _reset.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        _time.Advance(TimeSpan.FromMinutes(31));

        var result = await _reset.ResetPasswordAsync(await ExtractSentToken(), "NewPass1!", CancellationToken.None);
        Assert.False(result.Success);
        Assert.Equal(PasswordResetError.Expired, result.Error);
    }

    [Fact]
    public async Task Previously_used_token_is_rejected()
    {
        var user = await SeedUserAsync("dave@tricon.test");
        await _reset.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        var token = await ExtractSentToken();

        var first = await _reset.ResetPasswordAsync(token, "NewPass1!", CancellationToken.None);
        Assert.True(first.Success, string.Join(",", first.Errors));

        var second = await _reset.ResetPasswordAsync(token, "AnotherPass1!", CancellationToken.None);
        Assert.False(second.Success);
        Assert.Equal(PasswordResetError.TokenUsed, second.Error);
    }

    [Fact]
    public async Task Successful_reset_changes_password_and_invalidates_token()
    {
        var user = await SeedUserAsync("erin@tricon.test");
        await _reset.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        var token = await ExtractSentToken();

        var result = await _reset.ResetPasswordAsync(token, "NewPass1!", CancellationToken.None);
        Assert.True(result.Success);

        Assert.True(await _users.CheckPasswordAsync(user, "NewPass1!"));
        Assert.False(await _users.CheckPasswordAsync(user, "OldPass1!"));

        var used = await _db.PasswordResetTokens.FirstOrDefaultAsync(t => t.UserId == user.Id);
        Assert.NotNull(used);
        Assert.NotNull(used.UsedAt);
        Assert.Empty(await _db.PasswordResetTokens.Where(t => t.UserId == user.Id && t.UsedAt == null).ToListAsync());

        var again = await _reset.ResetPasswordAsync(token, "YetAnotherPass1!", CancellationToken.None);
        Assert.False(again.Success);
        Assert.Equal(PasswordResetError.TokenUsed, again.Error);
    }

    [Fact]
    public async Task Weak_password_is_rejected_and_token_not_consumed()
    {
        var user = await SeedUserAsync("finn@tricon.test");
        await _reset.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        var token = await ExtractSentToken();

        var result = await _reset.ResetPasswordAsync(token, "short", CancellationToken.None);
        Assert.False(result.Success);
        Assert.Equal(PasswordResetError.WeakPassword, result.Error);
        Assert.False(await _users.CheckPasswordAsync(user, "short"));

        // The token is still usable with a strong password.
        var ok = await _reset.ResetPasswordAsync(token, "NewPass1!", CancellationToken.None);
        Assert.True(ok.Success);
    }

    [Fact]
    public async Task Rate_limiting_blocks_excessive_requests()
    {
        var user = await SeedUserAsync("grace@tricon.test");
        var config = new ConfigurationBuilder().Build();
        var svc = new PasswordResetService(
            _users, _db, _email,
            new InMemoryPasswordResetRateLimiter(_time),
            Options.Create(new EmailOptions
            {
                Provider = "Resend", ResendApiKey = "k", ResendFromEmail = "n@t.test",
                FrontendUrl = "http://localhost:5173", ResetTokenMinutes = 30,
                RateLimitEmailsPerHour = 2, RateLimitIpPerHour = 1000,
            }),
            config,
            _time,
            NullLogger<PasswordResetService>.Instance);

        var r1 = await svc.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        var r2 = await svc.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        Assert.False(r1.RateLimited);
        Assert.False(r2.RateLimited);
        Assert.Equal(2, _email.Sent.Count);

        var r3 = await svc.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        Assert.True(r3.RateLimited);
        Assert.True(r3.RetryAfterSeconds >= 1);
        Assert.Equal(2, _email.Sent.Count); // no additional email after the limit
    }

    [Fact]
    public async Task Email_provider_failure_still_returns_generic_success()
    {
        var user = await SeedUserAsync("heidi@tricon.test");
        _email.Fail = true;

        var result = await _reset.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        Assert.False(result.RateLimited);
        Assert.Empty(_email.Sent);

        var controller = BuildController();
        var response = await controller.ForgotPassword(new ForgotPasswordRequest(user.Email!), CancellationToken.None);
        Assert.IsType<OkObjectResult>(response);
        Assert.Empty(_email.Sent);
        Assert.Contains("If an account", GetMessage((OkObjectResult)response));
    }

    [Fact]
    public async Task New_request_invalidates_previous_unused_token()
    {
        var user = await SeedUserAsync("ivan@tricon.test");
        await _reset.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        var token1 = await ExtractSentToken();

        await _reset.RequestResetAsync(user.Email, "1.2.3.4", CancellationToken.None);
        var token2 = await ExtractSentToken();

        var old = await _reset.ResetPasswordAsync(token1, "NewPass1!", CancellationToken.None);
        Assert.False(old.Success);
        Assert.Equal(PasswordResetError.InvalidToken, old.Error);

        var current = await _reset.ResetPasswordAsync(token2, "NewPass1!", CancellationToken.None);
        Assert.True(current.Success);
    }

    public void Dispose()
    {
        _scope.Dispose();
        _sp.Dispose();
        _db.Dispose();
        _connection.Dispose();
        GC.SuppressFinalize(this);
    }
}

public class EmailServiceTests
{
    [Fact]
    public async Task Provider_success_returns_ok()
    {
        var svc = new EmailService(new[] { new OkProvider() }, Options.Create(new EmailOptions { Provider = "x" }), NullLogger<EmailService>.Instance);
        var r = await svc.SendAsync(new EmailMessage(["a@b.c"], "s", "<b>hi</b>", "hi"));
        Assert.True(r.Success);
    }

    [Fact]
    public async Task Provider_failure_is_mapped_without_throwing()
    {
        var svc = new EmailService(new[] { new FailProvider() }, Options.Create(new EmailOptions { Provider = "x" }), NullLogger<EmailService>.Instance);
        var r = await svc.SendAsync(new EmailMessage(["a@b.c"], "s", "<b>hi</b>", "hi"));
        Assert.False(r.Success);
        Assert.Equal(EmailErrorCode.ProviderError, r.ErrorCode);
    }

    [Fact]
    public async Task Slow_provider_times_out()
    {
        var svc = new EmailService(new[] { new SlowProvider(TimeSpan.FromSeconds(2)) },
            Options.Create(new EmailOptions { Provider = "x", TimeoutSeconds = 1 }), NullLogger<EmailService>.Instance);
        var r = await svc.SendAsync(new EmailMessage(["a@b.c"], "s", "<b>hi</b>", "hi"));
        Assert.False(r.Success);
        Assert.Equal(EmailErrorCode.Timeout, r.ErrorCode);
    }

    private sealed class OkProvider : IEmailProvider
    {
        public string Name => "Ok";
        public Task<EmailResult> SendAsync(EmailMessage message, CancellationToken ct = default) => Task.FromResult(EmailResult.Ok());
    }
}

public class EmailTemplateTests
{
    [Fact]
    public void Password_reset_template_is_branded_and_contains_link_and_expiry()
    {
        var url = "http://localhost:5173/reset-password?token=abc123";
        var expires = DateTime.UtcNow.AddMinutes(30);
        var t = EmailTemplates.PasswordReset(url, expires, "Alice <script>");

        Assert.Contains("Tricon", t.Html);
        Assert.Contains("Tricon", t.Text);
        Assert.Contains(url, t.Html);
        Assert.Contains(url, t.Text);
        Assert.Contains("Reset my password", t.Html);
        Assert.Contains("expires", t.Html);
        Assert.Contains("expires", t.Text);
        // User name must be HTML-encoded; never raw.
        Assert.Contains("&lt;script&gt;", t.Html);
        Assert.DoesNotContain("<script>", t.Html);
        Assert.False(t.Html.Contains("password", StringComparison.OrdinalIgnoreCase) && t.Html.Contains("OldPass"));
        Assert.Contains("abc123", t.Text);
    }

    [Fact]
    public void Welcome_template_is_branded_without_sensitive_data()
    {
        var t = EmailTemplates.Welcome("Bob", "http://localhost:5173");
        Assert.Contains("Tricon", t.Html);
        Assert.Contains("Tricon", t.Text);
        Assert.Contains("Start shopping", t.Html);
        Assert.Contains("http://localhost:5173/products", t.Html);
        Assert.DoesNotContain("@", t.Html);
        Assert.DoesNotContain("@", t.Text);
    }
}