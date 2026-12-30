namespace Tricon.Api.Email;

public enum EmailErrorCode
{
    None = 0,
    NotConfigured = 1,
    InvalidRequest = 2,
    ProviderError = 3,
    Timeout = 4,
    Cancelled = 5,
    Unknown = 6,
}

public sealed record EmailResult(bool Success, EmailErrorCode ErrorCode = EmailErrorCode.None, string? ErrorMessage = null)
{
    public static EmailResult Ok() => new(true);
    public static EmailResult Fail(EmailErrorCode code, string message) => new(false, code, message);
}