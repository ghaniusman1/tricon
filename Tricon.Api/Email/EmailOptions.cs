namespace Tricon.Api.Email;

public sealed class EmailOptions
{
    public string Provider { get; set; } = "Resend";
    public string ResendApiKey { get; set; } = string.Empty;
    public string ResendFromEmail { get; set; } = string.Empty;
    public string ResendFromName { get; set; } = "Tricon";
    public string SmtpHost { get; set; } = string.Empty;
    public int SmtpPort { get; set; } = 587;
    public string? SmtpUserName { get; set; }
    public string? SmtpPassword { get; set; }
    public bool SmtpUseStartTls { get; set; } = true;
    public bool SmtpUseSsl { get; set; }
    public int TimeoutSeconds { get; set; } = 15;
    public string FrontendUrl { get; set; } = string.Empty;
    public int ResetTokenMinutes { get; set; } = 30;
    public int RateLimitEmailsPerHour { get; set; } = 5;
    public int RateLimitIpPerHour { get; set; } = 20;
}