using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

/// <summary>
/// Chronological order lifecycle history & notes (internal or customer-visible).
/// </summary>
public class OrderTimelineEvent
{
    public int Id { get; set; }

    public int OrderId { get; set; }
    public Order Order { get; set; } = null!;

    [Required, MaxLength(60)]
    public string EventType { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? PreviousValue { get; set; }

    [MaxLength(200)]
    public string? NewValue { get; set; }

    [MaxLength(1000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(150)]
    public string PerformedBy { get; set; } = "System";

    /// <summary>When true, visible only to admins/staff (hidden from customers).</summary>
    public bool IsInternal { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
