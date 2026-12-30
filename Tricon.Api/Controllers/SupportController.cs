using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api")]
public class SupportController(AppDbContext db, AuditService audit, IEmailService emailService) : ControllerBase
{
    private static readonly string[] AllowedTypes = ["dispute", "contact", "seller_application"];
    private static readonly string[] AllowedStatuses = ["Open", "InReview", "Resolved", "Closed"];

    // POST /api/support/submit — public endpoint for Dispute, Contact, and Seller Application forms
    [HttpPost("support/submit")]
    [AllowAnonymous]
    public async Task<IActionResult> Submit([FromBody] SupportSubmitRequest req)
    {
        var type = (req.Type ?? "").Trim().ToLowerInvariant();
        if (!AllowedTypes.Contains(type))
            return BadRequest(new { message = "Invalid submission type." });

        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@'))
            return BadRequest(new { message = "A valid email address is required." });

        if (string.IsNullOrWhiteSpace(req.Message))
            return BadRequest(new { message = "Details / message are required." });

        var sub = new SupportSubmission
        {
            Type = type,
            Name = (req.Name ?? string.Empty).Trim(),
            Email = req.Email.Trim(),
            OrderRef = req.OrderRef?.Trim(),
            Reason = req.Reason?.Trim(),
            Message = req.Message.Trim(),
            Status = "Open",
            CreatedAt = DateTime.UtcNow,
        };
        db.SupportSubmissions.Add(sub);
        await db.SaveChangesAsync();

        await audit.LogAsync("Created", "SupportSubmission", sub.Id.ToString(), "Support",
            $"New {sub.Type} submission #{sub.Id} from {sub.Email}.");

        var tpl = EmailTemplates.SupportReceived(sub.Id, sub.Type, sub.Name, sub.OrderRef, sub.Reason);
        var to = sub.Email;
        _ = Task.Run(async () => { try { await emailService.SendAsync(new EmailMessage([to], tpl.Subject, tpl.Html, tpl.Text)); } catch { } });

        return Ok(new { id = sub.Id, reference = $"#{sub.Id}", message = "Submitted successfully." });
    }

    // GET /api/admin/support
    [HttpGet("admin/support")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAll([FromQuery] string? type, [FromQuery] string? status)
    {
        var query = db.SupportSubmissions.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(type))
            query = query.Where(s => s.Type == type);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(s => s.Status == status);

        var items = await query.OrderByDescending(s => s.CreatedAt).ToListAsync();
        return Ok(items);
    }

    // PUT /api/admin/support/{id}
    [HttpPut("admin/support/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Update(int id, [FromBody] SupportUpdateRequest req)
    {
        var sub = await db.SupportSubmissions.FindAsync(id);
        if (sub is null) return NotFound(new { message = "Submission not found." });

        var newStatus = (req.Status ?? sub.Status).Trim();
        if (!AllowedStatuses.Contains(newStatus))
            return BadRequest(new { message = $"Invalid status. Allowed: {string.Join(", ", AllowedStatuses)}" });

        var prev = sub.Status;
        sub.Status = newStatus;
        if (req.AdminNotes is not null) sub.AdminNotes = req.AdminNotes.Trim();
        sub.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        await audit.LogAsync("StatusChanged", "SupportSubmission", sub.Id.ToString(), "Support",
            $"Updated {sub.Type} #{sub.Id} status from {prev} to {newStatus}.");

        return Ok(sub);
    }

    // DELETE /api/admin/support/{id}
    [HttpDelete("admin/support/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var sub = await db.SupportSubmissions.FindAsync(id);
        if (sub is null) return NotFound(new { message = "Submission not found." });
        db.SupportSubmissions.Remove(sub);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public record SupportSubmitRequest(string Type, string? Name, string Email, string? OrderRef, string? Reason, string Message);
public record SupportUpdateRequest(string? Status, string? AdminNotes);
