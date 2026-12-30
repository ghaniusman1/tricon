using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

/// <summary>
/// Centralized base entity providing backend-controlled audit metadata,
/// soft deletion, and optimistic version tracking.
/// </summary>
public abstract class BaseEntity
{
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [MaxLength(150)]
    public string? CreatedBy { get; set; }

    public DateTime? UpdatedAt { get; set; }

    [MaxLength(150)]
    public string? UpdatedBy { get; set; }

    public DateTime? DeletedAt { get; set; }

    [MaxLength(150)]
    public string? DeletedBy { get; set; }

    public bool IsDeleted { get; set; }

    [MaxLength(500)]
    public string? DeletionReason { get; set; }

    public int Version { get; set; } = 1;
}
