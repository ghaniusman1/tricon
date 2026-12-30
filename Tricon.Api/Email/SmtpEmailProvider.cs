using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Options;

namespace Tricon.Api.Email;

public sealed class SmtpEmailProvider(
    IOptions<EmailOptions> options,
    ILogger<SmtpEmailProvider> logger) : IEmailProvider
{
    public string Name => "Smtp";

    public async Task<EmailResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        var opts = options.Value;
        if (string.IsNullOrWhiteSpace(opts.SmtpHost) || string.IsNullOrWhiteSpace(opts.ResendFromEmail))
        {
            // Smtp from email reuses the ResendFromEmail setting as the configured sender.
            if (string.IsNullOrWhiteSpace(opts.SmtpHost))
            {
                logger.LogWarning("SMTP provider is not configured (missing host).");
                return EmailResult.Fail(EmailErrorCode.NotConfigured, "Email provider is not configured.");
            }
        }

        if (string.IsNullOrWhiteSpace(opts.ResendFromEmail))
        {
            logger.LogWarning("SMTP provider is missing a configured sender (ResendFromEmail).");
            return EmailResult.Fail(EmailErrorCode.NotConfigured, "Email provider is not configured.");
        }

        if (message.To is null || message.To.Count == 0 || string.IsNullOrWhiteSpace(message.Subject) ||
            string.IsNullOrWhiteSpace(message.HtmlBody))
        {
            return EmailResult.Fail(EmailErrorCode.InvalidRequest, "Email message is missing required fields.");
        }

        var fromName = message.FromName ?? opts.ResendFromName;
        var fromEmail = message.FromEmail ?? opts.ResendFromEmail;

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(TimeSpan.FromSeconds(Math.Max(1, opts.TimeoutSeconds)));

        try
        {
            using var mail = new MailMessage
            {
                From = new MailAddress(fromEmail, fromName),
                Subject = message.Subject,
                Body = message.TextBody ?? string.Empty,
                IsBodyHtml = false,
            };

            foreach (var to in message.To)
            {
                mail.To.Add(new MailAddress(to));
            }

            var alternateView = AlternateView.CreateAlternateViewFromString(
                message.HtmlBody, null, "text/html");
            mail.AlternateViews.Add(alternateView);

            if (!string.IsNullOrWhiteSpace(message.ReplyTo))
            {
                mail.ReplyToList.Add(message.ReplyTo);
            }

            using var client = new SmtpClient(opts.SmtpHost, opts.SmtpPort)
            {
                EnableSsl = opts.SmtpUseSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false,
                Credentials = string.IsNullOrWhiteSpace(opts.SmtpUserName)
                    ? CredentialCache.DefaultNetworkCredentials
                    : new NetworkCredential(opts.SmtpUserName, opts.SmtpPassword),
                Timeout = Math.Max(1000, opts.TimeoutSeconds * 1000),
            };

            if (opts.SmtpUseStartTls && !opts.SmtpUseSsl)
            {
                client.EnableSsl = false;
                // System.Net.Mail does not support explicit STARTTLS toggling reliably; prefer SmtpUseSsl=true or a MailKit-backed provider for STARTTLS.
            }

            await client.SendMailAsync(mail, cts.Token).ConfigureAwait(false);
            return EmailResult.Ok();
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("SMTP send timed out after {Seconds}s", opts.TimeoutSeconds);
            return EmailResult.Fail(EmailErrorCode.Timeout, "Email provider timed out.");
        }
        catch (Exception ex)
        {
            logger.LogWarning("SMTP send failed: {Type}", ex.GetType().Name);
            return EmailResult.Fail(EmailErrorCode.ProviderError, "Email provider rejected the request.");
        }
    }
}