using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class EmailLog
{
    public int Id { get; set; }

    public int? OrderId { get; set; }

    [Required, MaxLength(250)]
    public string Recipient { get; set; } = string.Empty;

    [Required, MaxLength(250)]
    public string Subject { get; set; } = string.Empty;

    [MaxLength(80)]
    public string TemplateName { get; set; } = "General";

    public string HtmlBody { get; set; } = string.Empty;
    public string TextBody { get; set; } = string.Empty;

    /// <summary>Sent | Failed</summary>
    [Required, MaxLength(30)]
    public string Status { get; set; } = "Sent";

    [MaxLength(500)]
    public string ErrorMessage { get; set; } = string.Empty;

    [MaxLength(60)]
    public string Provider { get; set; } = string.Empty;

    public int AttemptCount { get; set; } = 1;
    public DateTime LastAttemptAt { get; set; } = DateTime.UtcNow;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
