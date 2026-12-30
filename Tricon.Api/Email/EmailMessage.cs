namespace Tricon.Api.Email;

public sealed record EmailMessage(
    IReadOnlyList<string> To,
    string Subject,
    string HtmlBody,
    string TextBody,
    string? FromEmail = null,
    string? FromName = null,
    string? ReplyTo = null);