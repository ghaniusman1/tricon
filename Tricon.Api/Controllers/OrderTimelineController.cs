using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Email;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/admin/orders/{orderId:int}")]
[Authorize(Roles = "Admin")]
public class OrderTimelineController(AppDbContext db, AuditService audit, IEmailService emailService, IConfiguration config) : ControllerBase
{
    [HttpGet("timeline")]
    public async Task<IActionResult> GetTimeline(int orderId)
    {
        var order = await db.Orders.FindAsync(orderId);
        if (order is null) return NotFound(new { message = "Order not found." });

        var events = await db.OrderTimelineEvents
            .Where(e => e.OrderId == orderId)
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => new
            {
                e.Id,
                e.EventType,
                e.PreviousValue,
                e.NewValue,
                e.Description,
                e.PerformedBy,
                e.IsInternal,
                e.CreatedAt,
            })
            .ToListAsync();

        return Ok(events);
    }

    [HttpPost("notes")]
    public async Task<IActionResult> AddNote(int orderId, [FromBody] AddOrderNoteRequest req)
    {
        var order = await db.Orders.FindAsync(orderId);
        if (order is null) return NotFound(new { message = "Order not found." });
        if (string.IsNullOrWhiteSpace(req.Note))
            return BadRequest(new { message = "Note text is required." });

        await audit.LogOrderTimelineAsync(
            orderId,
            req.IsInternal ? "InternalNote" : "CustomerNote",
            req.Note.Trim(),
            null,
            null,
            req.IsInternal
        );

        await audit.LogAsync("NoteAdded", "Order", orderId.ToString(), "Orders",
            $"Added {(req.IsInternal ? "internal" : "customer-visible")} note to order #{orderId}.");

        return Ok(new { message = "Note added." });
    }

    [HttpPut("tracking")]
    public async Task<IActionResult> UpdateTracking(int orderId, [FromBody] UpdateTrackingRequest req)
    {
        var order = await db.Orders.FindAsync(orderId);
        if (order is null) return NotFound(new { message = "Order not found." });

        var prevTracking = order.TrackingNumber;
        var prevCarrier = order.Carrier;

        order.TrackingNumber = req.TrackingNumber?.Trim();
        order.Carrier = req.Carrier?.Trim();
        if (!string.IsNullOrWhiteSpace(order.TrackingNumber) && !order.ShippedAt.HasValue)
            order.ShippedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        await audit.LogOrderTimelineAsync(
            orderId,
            "TrackingUpdated",
            $"Tracking updated: {order.Carrier ?? "Carrier"} #{order.TrackingNumber ?? "—"}",
            prevTracking,
            order.TrackingNumber,
            false
        );

        await audit.LogAsync("TrackingUpdated", "Order", orderId.ToString(), "Orders",
            $"Updated tracking for order #{orderId}.",
            new { trackingNumber = prevTracking, carrier = prevCarrier },
            new { trackingNumber = order.TrackingNumber, carrier = order.Carrier },
            ["TrackingNumber", "Carrier"]
        );

        if (!string.IsNullOrWhiteSpace(order.TrackingNumber) && !string.IsNullOrWhiteSpace(order.CustomerEmail))
        {
            var trackUrl = $"{(config["Frontend:Url"] ?? "http://localhost:5173").TrimEnd('/')}/track-order";
            var tpl = EmailTemplates.OrderStatusChanged(order.Id, order.CustomerName, "Shipped", order.TrackingNumber, order.Carrier, trackUrl);
            var to = order.CustomerEmail;
            _ = Task.Run(async () => { try { await emailService.SendAsync(new EmailMessage([to], tpl.Subject, tpl.Html, tpl.Text)); } catch { } });
        }

        return Ok(new { order.Id, order.TrackingNumber, order.Carrier, order.ShippedAt });
    }
}

public record AddOrderNoteRequest(string Note, bool IsInternal = true);
public record UpdateTrackingRequest(string? TrackingNumber, string? Carrier);
