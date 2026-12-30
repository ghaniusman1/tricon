using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

/// <summary>
/// Immutable centralized audit log / activity history record.
/// Sensitive fields (passwords, tokens, card numbers) must never be logged.
/// </summary>
public class AuditLog
{
    public long Id { get; set; }

    [MaxLength(100)]
    public string? UserId { get; set; }

    [MaxLength(150)]
    public string ActorName { get; set; } = "System";

    [MaxLength(50)]
    public string ActorRole { get; set; } = "System";

    [Required, MaxLength(60)]
    public string ActionType { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string EntityType { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? EntityId { get; set; }

    [MaxLength(80)]
    public string Module { get; set; } = "General";

    [MaxLength(500)]
    public string Description { get; set; } = string.Empty;

    public string? PreviousValuesJson { get; set; }

    public string? NewValuesJson { get; set; }

    public string? ChangedFieldsJson { get; set; }

    [MaxLength(40)]
    public string Source { get; set; } = "Admin";

    [MaxLength(100)]
    public string? RequestId { get; set; }

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
