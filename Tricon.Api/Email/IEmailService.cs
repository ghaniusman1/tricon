namespace Tricon.Api.Email;

public interface IEmailService
{
    Task<EmailResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}