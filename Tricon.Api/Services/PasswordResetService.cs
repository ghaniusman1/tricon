using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Tricon.Api.Data;
using Tricon.Api.Email;
using Tricon.Api.Models;

namespace Tricon.Api.Services;

public enum PasswordResetError
{
    Success = 0,
    InvalidToken = 1,
    Expired = 2,
    TokenUsed = 3,
    WeakPassword = 4,
}

public sealed record ForgotPasswordResult(bool RateLimited, int RetryAfterSeconds);
public sealed record ResetPasswordResult(bool Success, PasswordResetError Error, IReadOnlyList<string> Errors);

public interface IPasswordResetService
{
    Task<ForgotPasswordResult> RequestResetAsync(string email, string? clientIp, CancellationToken cancellationToken = default);
    Task<ResetPasswordResult> ResetPasswordAsync(string token, string newPassword, CancellationToken cancellationToken = default);
}

public sealed class PasswordResetService(
    UserManager<AppUser> userManager,
    AppDbContext dbContext,
    IEmailService emailService,
    IPasswordResetRateLimiter rateLimiter,
    IOptions<EmailOptions> options,
    IConfiguration configuration,
    TimeProvider timeProvider,
    ILogger<PasswordResetService> logger) : IPasswordResetService
{
    public async Task<ForgotPasswordResult> RequestResetAsync(string email, string? clientIp, CancellationToken cancellationToken = default)
    {
        email = (email ?? string.Empty).Trim();
        var normalizedEmail = email.ToLowerInvariant();
        var emailKey = "reset:email:" + Hash(normalizedEmail);
        var ipKey = "reset:ip:" + Hash(clientIp ?? "unknown");
        int emailRetry = 0, ipRetry = 0;

        if (!rateLimiter.TryAcquire(emailKey, options.Value.RateLimitEmailsPerHour, 60, out emailRetry) ||
            !rateLimiter.TryAcquire(ipKey, options.Value.RateLimitIpPerHour, 60, out ipRetry))
        {
            var retry = Math.Max(emailRetry, ipRetry);
            return new ForgotPasswordResult(true, Math.Max(1, retry));
        }

        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            return new ForgotPasswordResult(false, 0);
        }

        await dbContext.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.UsedAt == null)
            .ExecuteDeleteAsync(cancellationToken);

        var rawToken = await userManager.GeneratePasswordResetTokenAsync(user);
        var tokenHash = Hash(rawToken);
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var expiresAt = now.AddMinutes(Math.Max(5, options.Value.ResetTokenMinutes));

        dbContext.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = tokenHash,
            CreatedAt = now,
            ExpiresAt = expiresAt,
        });
        await dbContext.SaveChangesAsync(cancellationToken);

        var frontend = string.IsNullOrWhiteSpace(options.Value.FrontendUrl)
            ? (configuration["Frontend:Url"] ?? "http://localhost:5173")
            : options.Value.FrontendUrl;
        var resetUrl = $"{frontend.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(rawToken)}";

        var template = EmailTemplates.PasswordReset(resetUrl, expiresAt, user.FullName);
        var emailResult = await emailService.SendAsync(
            new EmailMessage([user.Email!], template.Subject, template.Html, template.Text), cancellationToken);

        if (!emailResult.Success)
        {
            logger.LogWarning("Password reset email delivery failed. Code={Code} UserHash={UserHash}", emailResult.ErrorCode, Hash(user.Id)[..12]);
        }

        return new ForgotPasswordResult(false, 0);
    }

    public async Task<ResetPasswordResult> ResetPasswordAsync(string token, string newPassword, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return new ResetPasswordResult(false, PasswordResetError.InvalidToken, new[] { "Invalid reset link." });
        }

        var hash = Hash(token.Trim());
        var record = await dbContext.PasswordResetTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);
        if (record is null)
        {
            return new ResetPasswordResult(false, PasswordResetError.InvalidToken, new[] { "This reset link is invalid or has expired." });
        }
        if (record.UsedAt is not null)
        {
            return new ResetPasswordResult(false, PasswordResetError.TokenUsed, new[] { "This reset link has already been used." });
        }
        if (record.ExpiresAt <= timeProvider.GetUtcNow().UtcDateTime)
        {
            return new ResetPasswordResult(false, PasswordResetError.Expired, new[] { "This reset link has expired. Please request a new one." });
        }

        var user = await userManager.FindByIdAsync(record.UserId);
        if (user is null)
        {
            return new ResetPasswordResult(false, PasswordResetError.InvalidToken, new[] { "This reset link is invalid or has expired." });
        }

        var passwordErrors = new List<IdentityError>();
foreach (var validator in userManager.PasswordValidators)
{
    var validation = await validator.ValidateAsync(userManager, user, newPassword);
    if (!validation.Succeeded)
    {
        passwordErrors.AddRange(validation.Errors);
    }
}

if (passwordErrors.Count > 0)
{
    return new ResetPasswordResult(false, PasswordResetError.WeakPassword, passwordErrors.Select(e => e.Description).ToList());
}

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var consumed = await dbContext.PasswordResetTokens
            .Where(t => t.Id == record.Id && t.UsedAt == null && t.ExpiresAt > now)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsedAt, now), cancellationToken);

        if (consumed == 0)
        {
            return new ResetPasswordResult(false, PasswordResetError.TokenUsed, new[] { "This reset link has already been used." });
        }

        var identityResult = await userManager.ResetPasswordAsync(user, token.Trim(), newPassword);
        if (!identityResult.Succeeded)
        {
            logger.LogWarning("Identity password reset failed for UserHash={UserHash} Codes={Codes}", Hash(user.Id)[..12], string.Join(",", identityResult.Errors.Select(e => e.Code)));
            return new ResetPasswordResult(false, PasswordResetError.InvalidToken, identityResult.Errors.Select(e => e.Description).ToList());
        }

        await dbContext.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.Id != record.Id)
            .ExecuteDeleteAsync(cancellationToken);

        logger.LogInformation("Password reset completed for UserHash={UserHash}", Hash(user.Id)[..12]);
        return new ResetPasswordResult(true, PasswordResetError.Success, Array.Empty<string>());
    }

    private static string Hash(string value)
    {
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value ?? string.Empty))).ToLowerInvariant();
    }
}