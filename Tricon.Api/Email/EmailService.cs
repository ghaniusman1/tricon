using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Tricon.Api.Email;

public sealed class EmailService(
    IEnumerable<IEmailProvider> providers,
    IOptions<EmailOptions> options,
    ILogger<EmailService> logger) : IEmailService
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
            }
            else
            {
                logger.LogWarning("Email send failed via {Provider}: {Code}", provider.Name, result.ErrorCode);
            }
            return result;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Email send timed out via {Provider} after {Seconds}s", provider.Name, opts.TimeoutSeconds);
            return EmailResult.Fail(EmailErrorCode.Timeout, "Email provider timed out.");
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Unexpected error while sending email via {Provider}: {Type}", provider.Name, ex.GetType().Name);
            return EmailResult.Fail(EmailErrorCode.Unknown, "Email provider error.");
        }
    }
}