using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

/// <summary>
/// Immutable inventory movement ledger recording every stock change.
/// </summary>
public class StockMovement
{
    public int Id { get; set; }

    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public int PreviousQty { get; set; }

    public int QtyChange { get; set; }

    public int NewQty { get; set; }

    /// <summary>Opening | Received | Sold | CancelledRestore | ManualAdjustment | Returned | Damaged</summary>
    [Required, MaxLength(50)]
    public string MovementType { get; set; } = "ManualAdjustment";

    public int? ReferenceOrderId { get; set; }

    [MaxLength(150)]
    public string PerformedBy { get; set; } = "System";

    [MaxLength(500)]
    public string? Reason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
