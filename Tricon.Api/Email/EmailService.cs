using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Tricon.Api.Data;
using Tricon.Api.Models;

namespace Tricon.Api.Email;

public sealed class EmailService(
    IEnumerable<IEmailProvider> providers,
    IOptions<EmailOptions> options,
    ILogger<EmailService> logger,
    IServiceScopeFactory? scopeFactory = null) : IEmailService
{
    public async Task<EmailResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        var opts = options.Value;

        if (message is null || message.To is null || message.To.Count == 0 ||
            string.IsNullOrWhiteSpace(message.Subject) || string.IsNullOrWhiteSpace(message.HtmlBody))
        {
            return EmailResult.Fail(EmailErrorCode.InvalidRequest, "Email message is missing required fields.");
        }

        var provider = providers.FirstOrDefault(p => p.Name.Equals(opts.Provider, StringComparison.OrdinalIgnoreCase))
                      ?? providers.FirstOrDefault();
        if (provider is null)
        {
            logger.LogWarning("No email provider is registered.");
            await LogAsync(message, "None", false, "Email provider is not configured.");
            return EmailResult.Fail(EmailErrorCode.NotConfigured, "Email provider is not configured.");
        }

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(TimeSpan.FromSeconds(Math.Max(1, opts.TimeoutSeconds)));

        try
        {
            var result = await provider.SendAsync(message, cts.Token).ConfigureAwait(false);
            if (result.Success)
            {
                logger.LogInformation("Email sent via {Provider} to {Count} recipient(s)", provider.Name, message.To.Count);
                await LogAsync(message, provider.Name, true, string.Empty);
            }
            else
            {
                logger.LogWarning("Email send failed via {Provider}: {Code}", provider.Name, result.ErrorCode);
                await LogAsync(message, provider.Name, false, result.ErrorMessage ?? result.ErrorCode.ToString());
            }
            return result;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Email send timed out via {Provider} after {Seconds}s", provider.Name, opts.TimeoutSeconds);
            await LogAsync(message, provider.Name, false, "Email provider timed out.");
            return EmailResult.Fail(EmailErrorCode.Timeout, "Email provider timed out.");
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Unexpected error while sending email via {Provider}: {Type}", provider.Name, ex.GetType().Name);
            await LogAsync(message, provider.Name, false, ex.Message);
            return EmailResult.Fail(EmailErrorCode.Unknown, "Email provider error.");
        }
    }

    private async Task LogAsync(EmailMessage message, string providerName, bool success, string error)
    {
        if (scopeFactory is null) return;
        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetService<AppDbContext>();
            if (db is null) return;
            db.EmailLogs.Add(new EmailLog
            {
                Recipient = string.Join(", ", message.To),
                Subject = message.Subject.Length > 250 ? message.Subject[..250] : message.Subject,
                TemplateName = message.Subject.Contains("Shipped", StringComparison.OrdinalIgnoreCase) ? "ShipmentCreated"
                    : message.Subject.Contains("Confirmed", StringComparison.OrdinalIgnoreCase) ? "OrderPlaced"
                    : message.Subject.Contains("Refund", StringComparison.OrdinalIgnoreCase) ? "RefundConfirmed"
                    : message.Subject.Contains("Reset", StringComparison.OrdinalIgnoreCase) ? "PasswordReset"
                    : "Notification",
                HtmlBody = message.HtmlBody,
                TextBody = message.TextBody ?? string.Empty,
                Status = success ? "Sent" : "Failed",
                ErrorMessage = error.Length > 500 ? error[..500] : error,
                Provider = providerName,
                AttemptCount = 1,
                LastAttemptAt = DateTime.UtcNow,
                CreatedAt = DateTime.UtcNow,
            });
            await db.SaveChangesAsync();
        }
        catch { /* never fail email pipeline on logging */ }
    }
}
