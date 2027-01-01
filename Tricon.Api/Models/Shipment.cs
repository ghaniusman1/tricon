using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class Shipment
{
    public int Id { get; set; }

    public int OrderId { get; set; }
    public Order? Order { get; set; }

    [Required, MaxLength(100)]
    public string Carrier { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Service { get; set; } = "Standard";

    [MaxLength(120)]
    public string TrackingNumber { get; set; } = string.Empty;

    /// <summary>LabelCreated | ReadyToShip | Shipped | InTransit | OutForDelivery | Delivered | Exception | Returned</summary>
    [Required, MaxLength(40)]
    public string Status { get; set; } = "Shipped";

    public decimal PackageWeight { get; set; }

    [MaxLength(80)]
    public string PackageDimensions { get; set; } = string.Empty;

    public decimal ShippingCost { get; set; }

    public DateTime? ShippedAt { get; set; }
    public DateTime? EstimatedDeliveryAt { get; set; }
    public DateTime? DeliveredAt { get; set; }

    [MaxLength(500)]
    public string Notes { get; set; } = string.Empty;

    public bool CustomerNotified { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [MaxLength(120)]
    public string CreatedBy { get; set; } = "System";
}
