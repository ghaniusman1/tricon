using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class Order
{
    public int Id { get; set; }

    public string? UserId { get; set; }
    public AppUser? User { get; set; }

    // Guest checkout fields
    [MaxLength(200)] public string CustomerName  { get; set; } = string.Empty;
    [MaxLength(200)] public string CustomerEmail { get; set; } = string.Empty;
    [MaxLength(300)] public string ShippingAddress { get; set; } = string.Empty;

    public string? CouponCode { get; set; }

    /// <summary>Payment method: "card" | "paypal" | "cod" | "stripe".</summary>
    public string? PaymentMethod { get; set; } = "cod";

    /// <summary>Payment status: "Pending" | "Paid" | "Failed" | "Refunded".</summary>
    public string PaymentStatus { get; set; } = "Pending";

    /// <summary>Stripe Checkout Session ID.</summary>
    public string? StripeSessionId { get; set; }

    /// <summary>Stripe PaymentIntent ID.</summary>
    public string? StripePaymentIntentId { get; set; }

    /// <summary>Timestamp when payment was confirmed.</summary>
    public DateTime? PaidAt { get; set; }

    /// <summary>Shipping cost applied to this order.</summary>
    public decimal ShippingCost { get; set; }

    /// <summary>Tax amount applied to this order.</summary>
    public decimal TaxAmount { get; set; }

    /// <summary>Discount applied to this order (from coupon).</summary>
    public decimal Discount { get; set; }

    public decimal Total { get; set; }

    public string Status { get; set; } = "Pending"; // Pending | Processing | Shipped | Delivered | Cancelled

    [MaxLength(40)]
    public string FulfillmentStatus { get; set; } = "Unfulfilled"; // Unfulfilled | Processing | ReadyToShip | Shipped | InTransit | Delivered | FailedDelivery | Returned

    [MaxLength(120)]
    public string? TrackingNumber { get; set; }

    [MaxLength(100)]
    public string? Carrier { get; set; }

    public DateTime? ShippedAt { get; set; }
    public DateTime? DeliveredAt { get; set; }

    [MaxLength(1000)]
    public string? CustomerNotes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<OrderItem> Items { get; set; } = [];
    public ICollection<OrderTimelineEvent> Timeline { get; set; } = [];
    public ICollection<Shipment> Shipments { get; set; } = [];
}
