namespace Tricon.Api.Email;

public interface IEmailProvider
{
    string Name { get; }
    Task<EmailResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}