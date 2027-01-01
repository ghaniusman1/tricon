using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.DTOs;

public record OrderItemRequest(
    int    ProductId,
    string Size,
    string Color,
    int    Qty
);

public record PlaceOrderRequest(
    [Required] CustomerInfo   Customer,
    [Required] PaymentInfo    Payment,
    string?                   CouponCode,
    [Required] List<OrderItemRequest> Items
);

public record CustomerInfo(
    [Required] string Name,
    string? Phone,
    [Required] string Address,
    string? City,
    string? Country,
    string? Email,
    string? State = null,
    string? Zip = null
);

public record PaymentInfo(
    [Required] string Method  // "card" | "paypal" | "cod"
);

public record OrderItemResponse(
    int     ProductId,
    string? Title,
    string  Size,
    string  Color,
    int     Qty,
    decimal UnitPrice,
    decimal Subtotal
);

public record OrderResponse(
    int     Id,
    decimal Total,
    decimal ShippingCost,
    decimal Subtotal,
    decimal Discount,
    List<OrderItemResponse> Items
);

public record OrderDetailItemResponse(
    int     ProductId,
    string? Title,
    string? ImageUrl,
    string  Size,
    string  Color,
    int     Qty,
    decimal UnitPrice,
    decimal Subtotal
);

public record OrderShipmentSummary(
    int Id,
    string Carrier,
    string Service,
    string TrackingNumber,
    string Status,
    DateTime? ShippedAt,
    DateTime? EstimatedDeliveryAt,
    DateTime? DeliveredAt
);

public record OrderDetailResponse(
    int     Id,
    string  Status,
    string  PaymentStatus,
    string  PaymentMethod,
    DateTime? PaidAt,
    DateTime CreatedAt,
    string  CustomerName,
    string  CustomerEmail,
    string  ShippingAddress,
    string? CouponCode,
    decimal Subtotal,
    decimal Discount,
    decimal ShippingCost,
    decimal Total,
    List<OrderDetailItemResponse> Items,
    string? FulfillmentStatus = null,
    string? Carrier = null,
    string? TrackingNumber = null,
    DateTime? ShippedAt = null,
    DateTime? DeliveredAt = null,
    List<OrderShipmentSummary>? Shipments = null
);

public record CouponDto(
    string Code,
    string Label,
    decimal Min,
    bool FreeShipping = false
);

public record CouponItemInput(
    int ProductId,
    int Qty,
    decimal UnitPrice = 0
);

public record ApplyCouponRequest(
    [Required] string Code,
    decimal Subtotal,
    List<CouponItemInput>? Items = null
);

public record ApplyCouponResponse(
    CouponDto Coupon,
    decimal   Discount,
    bool      FreeShipping = false
);
