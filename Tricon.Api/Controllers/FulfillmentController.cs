using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin,Editor")]
public class FulfillmentController(
    AppDbContext db,
    IEmailService emailService,
    IConfiguration config,
    AuditService audit) : ControllerBase
{
    // ── Fulfillment & Shipping Analytics ──────────────────────────────────

    [HttpGet("fulfillment")]
    public async Task<IActionResult> GetFulfillmentOverview(
        [FromQuery] string? status = null,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null)
    {
        var query = db.Orders
            .Include(o => o.Shipments)
            .Include(o => o.Items)
            .AsQueryable();

        if (from.HasValue) query = query.Where(o => o.CreatedAt >= from.Value);
        if (to.HasValue) query = query.Where(o => o.CreatedAt <= to.Value.AddDays(1));

        var allOrders = await query.OrderByDescending(o => o.CreatedAt).ToListAsync();
        var filtered = string.IsNullOrWhiteSpace(status) || status == "all"
            ? allOrders
            : allOrders.Where(o => string.Equals(o.FulfillmentStatus, status, StringComparison.OrdinalIgnoreCase)).ToList();

        var allShipments = allOrders.SelectMany(o => o.Shipments).ToList();
        var shippedList = allOrders.Where(o => o.ShippedAt.HasValue).ToList();
        var deliveredList = allOrders.Where(o => o.ShippedAt.HasValue && o.DeliveredAt.HasValue).ToList();

        double avgFulfillHours = shippedList.Count > 0
            ? Math.Round(shippedList.Average(o => Math.Max(0, (o.ShippedAt!.Value - o.CreatedAt).TotalHours)), 1)
            : 0;
        double avgDeliveryHours = deliveredList.Count > 0
            ? Math.Round(deliveredList.Average(o => Math.Max(0, (o.DeliveredAt!.Value - o.ShippedAt!.Value).TotalHours)), 1)
            : 0;

        var courierReport = allOrders
            .Where(o => !string.IsNullOrWhiteSpace(o.Carrier) || o.Shipments.Any(s => !string.IsNullOrWhiteSpace(s.Carrier)))
            .GroupBy(o =>
            {
                var c = !string.IsNullOrWhiteSpace(o.Carrier)
                    ? o.Carrier.Trim()
                    : (o.Shipments.Select(s => s.Carrier).FirstOrDefault(x => !string.IsNullOrWhiteSpace(x)) ?? "Unassigned").Trim();
                return c;
            }, StringComparer.OrdinalIgnoreCase)
            .Select(g =>
            {
                var ordList = g.ToList();
                var shipList = ordList.SelectMany(o => o.Shipments).ToList();
                var delivWithTime = ordList.Where(o => o.ShippedAt.HasValue && o.DeliveredAt.HasValue).ToList();
                var deliveredCount = ordList.Count(o => o.FulfillmentStatus == "Delivered" || o.Status == "Delivered");
                return new
                {
                    carrier = g.Key,
                    totalOrders = ordList.Count,
                    totalShipments = shipList.Count,
                    inTransit = ordList.Count(o => o.FulfillmentStatus == "Shipped" || o.FulfillmentStatus == "InTransit" || o.Status == "Shipped"),
                    delivered = deliveredCount,
                    exceptions = ordList.Count(o => o.FulfillmentStatus == "FailedDelivery" || o.FulfillmentStatus == "Returned"),
                    deliveryRate = ordList.Count > 0 ? Math.Round(deliveredCount * 100.0 / ordList.Count, 1) : 0,
                    avgDeliveryHours = delivWithTime.Count > 0
                        ? Math.Round(delivWithTime.Average(o => Math.Max(0, (o.DeliveredAt!.Value - o.ShippedAt!.Value).TotalHours)), 1)
                        : 0,
                    totalShippingCost = shipList.Count > 0 ? shipList.Sum(s => s.ShippingCost) : ordList.Sum(o => o.ShippingCost),
                    orderValue = ordList.Where(o => o.Status != "Cancelled").Sum(o => o.Total),
                };
            })
            .OrderByDescending(c => c.totalOrders)
            .ToList();

        return Ok(new
        {
            analytics = new
            {
                totalShipments = allShipments.Count,
                pendingShipments = allOrders.Count(o => o.Status != "Cancelled" && (o.FulfillmentStatus == "Unfulfilled" || o.FulfillmentStatus == "Processing" || o.FulfillmentStatus == "ReadyToShip")),
                shippedOrders = allOrders.Count(o => o.FulfillmentStatus == "Shipped" || o.FulfillmentStatus == "InTransit"),
                deliveredOrders = allOrders.Count(o => o.FulfillmentStatus == "Delivered"),
                failedDeliveries = allOrders.Count(o => o.FulfillmentStatus == "FailedDelivery" || o.FulfillmentStatus == "Returned"),
                avgFulfillmentHours = avgFulfillHours,
                avgDeliveryHours = avgDeliveryHours,
                shippingRevenue = allOrders.Where(o => o.Status != "Cancelled").Sum(o => o.ShippingCost),
                totalShippingCost = allShipments.Sum(s => s.ShippingCost),
            },
            courierReport,
            orders = filtered.Select(o => new
            {
                o.Id,
                o.CustomerName,
                o.CustomerEmail,
                o.ShippingAddress,
                o.CreatedAt,
                o.PaymentStatus,
                o.PaymentMethod,
                o.Status,
                o.FulfillmentStatus,
                o.Carrier,
                o.TrackingNumber,
                o.ShippedAt,
                o.DeliveredAt,
                o.ShippingCost,
                o.Total,
                ItemCount = o.Items.Sum(i => i.Qty),
                ShipmentCount = o.Shipments.Count,
            }),
        });
    }

    [HttpGet("fulfillment/orders/{orderId:int}/shipments")]
    public async Task<IActionResult> GetOrderShipments(int orderId)
    {
        var list = await db.Shipments
            .Where(s => s.OrderId == orderId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();
        return Ok(list);
    }

    [HttpPost("fulfillment/orders/{orderId:int}/shipments")]
    public async Task<IActionResult> CreateShipment(int orderId, [FromBody] CreateShipmentRequest req)
    {
        var order = await db.Orders.FindAsync(orderId);
        if (order is null) return NotFound(new { message = "Order not found." });
        if (string.IsNullOrWhiteSpace(req.Carrier))
            return BadRequest(new { message = "Carrier is required." });

        var (_, actorName, _, _, _) = audit.GetActor();
        var shipAt = req.ShippedAt ?? DateTime.UtcNow;

        var shipment = new Shipment
        {
            OrderId = orderId,
            Carrier = req.Carrier.Trim(),
            Service = string.IsNullOrWhiteSpace(req.Service) ? "Standard" : req.Service.Trim(),
            TrackingNumber = (req.TrackingNumber ?? string.Empty).Trim(),
            Status = string.IsNullOrWhiteSpace(req.Status) ? "Shipped" : req.Status.Trim(),
            PackageWeight = Math.Max(0, req.PackageWeight),
            PackageDimensions = (req.PackageDimensions ?? string.Empty).Trim(),
            ShippingCost = Math.Max(0, req.ShippingCost),
            ShippedAt = shipAt,
            EstimatedDeliveryAt = req.EstimatedDeliveryAt,
            Notes = (req.Notes ?? string.Empty).Trim(),
            CustomerNotified = false,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = actorName,
        };
        db.Shipments.Add(shipment);

        order.Carrier = shipment.Carrier;
        if (!string.IsNullOrWhiteSpace(shipment.TrackingNumber))
            order.TrackingNumber = shipment.TrackingNumber;
        order.ShippedAt ??= shipAt;
        order.FulfillmentStatus = shipment.Status == "Delivered" ? "Delivered" : "Shipped";
        if (order.Status is "Pending" or "Processing")
            order.Status = "Shipped";

        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = orderId,
            EventType = "ShipmentCreated",
            Description = $"Created shipment via {shipment.Carrier} ({shipment.Service})" +
                          (string.IsNullOrWhiteSpace(shipment.TrackingNumber) ? "." : $" — Tracking: {shipment.TrackingNumber}."),
            PerformedBy = actorName,
            IsInternal = false,
        });

        await db.SaveChangesAsync();

        if (req.NotifyCustomer && !string.IsNullOrWhiteSpace(order.CustomerEmail))
        {
            var trackUrl = $"{(config["Frontend:Url"] ?? "https://tricontraders.com").TrimEnd('/')}/track-order";
            var tpl = EmailTemplates.ShipmentCreated(order.Id, order.CustomerName, shipment.Carrier, shipment.TrackingNumber, shipment.Service, shipment.EstimatedDeliveryAt, trackUrl);
            var res = await emailService.SendAsync(new EmailMessage([order.CustomerEmail], tpl.Subject, tpl.Html, tpl.Text));
            if (res.Success)
            {
                shipment.CustomerNotified = true;
                await db.SaveChangesAsync();
            }
        }

        await audit.LogAsync("Created", "Shipment", shipment.Id.ToString(), "Fulfillment",
            $"Created shipment #{shipment.Id} for order #{orderId} via {shipment.Carrier}.");

        return Ok(shipment);
    }

    [HttpPut("fulfillment/shipments/{shipmentId:int}")]
    public async Task<IActionResult> UpdateShipment(int shipmentId, [FromBody] UpdateShipmentRequest req)
    {
        var shipment = await db.Shipments.Include(s => s.Order).FirstOrDefaultAsync(s => s.Id == shipmentId);
        if (shipment is null) return NotFound(new { message = "Shipment not found." });

        var prev = shipment.Status;
        if (!string.IsNullOrWhiteSpace(req.Status)) shipment.Status = req.Status.Trim();
        if (req.TrackingNumber is not null) shipment.TrackingNumber = req.TrackingNumber.Trim();
        if (req.EstimatedDeliveryAt.HasValue) shipment.EstimatedDeliveryAt = req.EstimatedDeliveryAt;
        if (shipment.Status == "Delivered" && !shipment.DeliveredAt.HasValue)
            shipment.DeliveredAt = DateTime.UtcNow;

        if (shipment.Order is not null)
        {
            if (!string.IsNullOrWhiteSpace(shipment.TrackingNumber))
                shipment.Order.TrackingNumber = shipment.TrackingNumber;

            shipment.Order.FulfillmentStatus = shipment.Status switch
            {
                "Delivered" => "Delivered",
                "InTransit" or "OutForDelivery" => "InTransit",
                "Exception" => "FailedDelivery",
                "Returned" => "Returned",
                _ => "Shipped",
            };
            if (shipment.Status == "Delivered")
            {
                shipment.Order.Status = "Delivered";
                shipment.Order.DeliveredAt ??= shipment.DeliveredAt;
            }
        }

        var (_, actorName, _, _, _) = audit.GetActor();
        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = shipment.OrderId,
            EventType = "ShipmentUpdated",
            Description = $"Shipment #{shipment.Id} status updated from '{prev}' to '{shipment.Status}'.",
            PreviousValue = prev,
            NewValue = shipment.Status,
            PerformedBy = actorName,
            IsInternal = false,
        });

        await db.SaveChangesAsync();
        await audit.LogAsync("Updated", "Shipment", shipment.Id.ToString(), "Fulfillment",
            $"Updated shipment #{shipment.Id} to '{shipment.Status}'.");
        return Ok(shipment);
    }

    [HttpPut("fulfillment/bulk-status")]
    public async Task<IActionResult> BulkUpdateFulfillment([FromBody] BulkFulfillmentRequest req)
    {
        if (req.OrderIds is null || req.OrderIds.Count == 0)
            return BadRequest(new { message = "No orders selected." });

        var orders = await db.Orders.Where(o => req.OrderIds.Contains(o.Id)).ToListAsync();
        foreach (var o in orders)
        {
            o.FulfillmentStatus = req.FulfillmentStatus;
            if (req.FulfillmentStatus == "Shipped" && o.Status is "Pending" or "Processing")
            {
                o.Status = "Shipped";
                o.ShippedAt ??= DateTime.UtcNow;
            }
            else if (req.FulfillmentStatus == "Delivered" && o.Status != "Cancelled")
            {
                o.Status = "Delivered";
                o.DeliveredAt ??= DateTime.UtcNow;
            }
        }
        await db.SaveChangesAsync();
        await audit.LogAsync("BulkUpdated", "Fulfillment", string.Join(",", req.OrderIds.Take(10)), "Fulfillment",
            $"Bulk updated fulfillment status of {orders.Count} order(s) to '{req.FulfillmentStatus}'.");
        return Ok(new { updated = orders.Count });
    }

    // ── Email Center (Logs, Templates, Test, Retry) ───────────────────────

    [HttpGet("emails/logs")]
    public async Task<IActionResult> GetEmailLogs([FromQuery] string? status = null, [FromQuery] int limit = 100)
    {
        var query = db.EmailLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && status != "all")
            query = query.Where(e => e.Status == status);

        var logs = await query
            .OrderByDescending(e => e.CreatedAt)
            .Take(Math.Clamp(limit, 1, 300))
            .Select(e => new
            {
                e.Id, e.OrderId, e.Recipient, e.Subject, e.TemplateName,
                e.Status, e.ErrorMessage, e.Provider, e.AttemptCount, e.LastAttemptAt, e.CreatedAt,
            })
            .ToListAsync();
        return Ok(logs);
    }

    [HttpGet("emails/templates")]
    public IActionResult GetEmailTemplatePreviews()
    {
        var trackUrl = $"{(config["Frontend:Url"] ?? "https://tricontraders.com").TrimEnd('/')}/track-order";
        var reset = EmailTemplates.PasswordReset("https://tricontraders.com/reset-password?token=demo", DateTime.UtcNow.AddHours(1), "Alex");
        var placed = EmailTemplates.OrderPlaced(1042, "Alex Johnson", 89.99m, 0m, 6.40m, 10m, "stripe", trackUrl);
        var shipped = EmailTemplates.ShipmentCreated(1042, "Alex Johnson", "UPS", "1Z999AA10123456784", "Ground", DateTime.UtcNow.AddDays(4), trackUrl);
        var status = EmailTemplates.OrderStatusChanged(1042, "Alex Johnson", "Processing", "Delivered", trackUrl);
        var refund = EmailTemplates.RefundConfirmed(1042, "Alex Johnson", 89.99m, "Customer returned item");

        return Ok(new[]
        {
            new { name = "Order Confirmation", key = "OrderPlaced", subject = placed.Subject, html = placed.Html },
            new { name = "Shipment & Tracking", key = "ShipmentCreated", subject = shipped.Subject, html = shipped.Html },
            new { name = "Order Status / Delivered", key = "OrderStatusChanged", subject = status.Subject, html = status.Html },
            new { name = "Refund Confirmation", key = "RefundConfirmed", subject = refund.Subject, html = refund.Html },
            new { name = "Password Reset", key = "PasswordReset", subject = reset.Subject, html = reset.Html },
        });
    }

    [HttpPost("emails/test")]
    public async Task<IActionResult> SendTestEmail([FromBody] TestEmailRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Recipient) || !req.Recipient.Contains('@'))
            return BadRequest(new { message = "A valid recipient email is required." });

        var tpl = EmailTemplates.OrderPlaced(999, "Test Recipient", 49.99m, 0m, 0m, 0m, "stripe");
        var res = await emailService.SendAsync(new EmailMessage([req.Recipient.Trim()], $"[Test] {tpl.Subject}", tpl.Html, tpl.Text));
        if (!res.Success)
            return BadRequest(new { message = res.ErrorMessage ?? "Test email failed. Check SMTP / Resend settings." });

        return Ok(new { message = $"Test email sent to {req.Recipient.Trim()}." });
    }

    [HttpPost("emails/logs/{id:int}/retry")]
    public async Task<IActionResult> RetryEmail(int id)
    {
        var log = await db.EmailLogs.FindAsync(id);
        if (log is null) return NotFound(new { message = "Email log not found." });

        var res = await emailService.SendAsync(new EmailMessage([log.Recipient], log.Subject, log.HtmlBody, log.TextBody));
        log.AttemptCount++;
        log.LastAttemptAt = DateTime.UtcNow;
        log.Status = res.Success ? "Sent" : "Failed";
        log.ErrorMessage = res.Success ? string.Empty : (res.ErrorMessage ?? "Retry failed");
        await db.SaveChangesAsync();

        if (!res.Success)
            return BadRequest(new { message = log.ErrorMessage });
        return Ok(new { message = $"Email retried successfully to {log.Recipient}." });
    }

    public record CreateShipmentRequest(
        string Carrier,
        string? Service,
        string? TrackingNumber,
        string? Status,
        decimal PackageWeight,
        string? PackageDimensions,
        decimal ShippingCost,
        DateTime? ShippedAt,
        DateTime? EstimatedDeliveryAt,
        string? Notes,
        bool NotifyCustomer = true);

    public record UpdateShipmentRequest(string? Status, string? TrackingNumber, DateTime? EstimatedDeliveryAt);
    public record BulkFulfillmentRequest(List<int> OrderIds, string FulfillmentStatus);
    public record TestEmailRequest(string Recipient);
}
