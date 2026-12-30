using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace Tricon.Api.Email;

public sealed class ResendEmailProvider(
    IHttpClientFactory httpClientFactory,
    IOptions<EmailOptions> options,
    ILogger<ResendEmailProvider> logger) : IEmailProvider
{
    public string Name => "Resend";

    public async Task<EmailResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        var opts = options.Value;
        if (string.IsNullOrWhiteSpace(opts.ResendApiKey) || string.IsNullOrWhiteSpace(opts.ResendFromEmail))
        {
            logger.LogWarning("Resend provider is not configured (missing API key or from email).");
            return EmailResult.Fail(EmailErrorCode.NotConfigured, "Email provider is not configured.");
        }

        if (message.To is null || message.To.Count == 0 || string.IsNullOrWhiteSpace(message.Subject) ||
            string.IsNullOrWhiteSpace(message.HtmlBody))
        {
            return EmailResult.Fail(EmailErrorCode.InvalidRequest, "Email message is missing required fields.");
        }

        var fromName = message.FromName ?? opts.ResendFromName;
        var fromEmail = message.FromEmail ?? opts.ResendFromEmail;
        var from = string.IsNullOrWhiteSpace(fromName) ? fromEmail : $"{fromName} <{fromEmail}>";

        var payload = new Dictionary<string, object>
        {
            ["from"] = from,
            ["to"] = message.To,
            ["subject"] = message.Subject,
            ["html"] = message.HtmlBody,
            ["text"] = message.TextBody ?? string.Empty,
        };
        if (!string.IsNullOrWhiteSpace(message.ReplyTo))
        {
            payload["reply_to"] = message.ReplyTo;
        }

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(TimeSpan.FromSeconds(Math.Max(1, opts.TimeoutSeconds)));

        try
        {
            var client = httpClientFactory.CreateClient("resend");
            client.BaseAddress = new Uri("https://api.resend.com/");
            client.Timeout = TimeSpan.FromSeconds(Math.Max(1, opts.TimeoutSeconds));

            using var request = new HttpRequestMessage(HttpMethod.Post, "emails");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", opts.ResendApiKey);
            request.Content = JsonContent.Create(payload);

            using var response = await client.SendAsync(request, cts.Token).ConfigureAwait(false);
            if (response.IsSuccessStatusCode)
            {
                return EmailResult.Ok();
            }

            var body = await response.Content.ReadAsStringAsync(cts.Token).ConfigureAwait(false);
            var code = ExtractErrorCode(body);
            logger.LogWarning("Resend send failed. Status={Status} Code={Code}", (int)response.StatusCode, code);
            return EmailResult.Fail(EmailErrorCode.ProviderError, "Email provider rejected the request.");
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Resend send timed out after {Seconds}s", opts.TimeoutSeconds);
            return EmailResult.Fail(EmailErrorCode.Timeout, "Email provider timed out.");
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Resend send threw {Type}", ex.GetType().Name);
            return EmailResult.Fail(EmailErrorCode.Unknown, "Email provider error.");
        }
    }

    private static string ExtractErrorCode(string body)
    {
        if (string.IsNullOrWhiteSpace(body)) return "none";
        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("name", out var name)) return name.GetString() ?? "none";
            if (doc.RootElement.TryGetProperty("message", out var msg)) return msg.GetString() ?? "none";
        }
        catch
        {
            // ignore parse errors
        }
        return body.Length > 80 ? body[..80] : body;
    }
}