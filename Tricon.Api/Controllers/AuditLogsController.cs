using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;

namespace Tricon.Api.Controllers;

/// <summary>
/// Read-only, immutable audit log dashboard endpoints (Admin only).
/// </summary>
[ApiController]
[Route("api/admin/audit-logs")]
[Authorize(Roles = "Admin")]
public class AuditLogsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetLogs(
        [FromQuery] string? module,
        [FromQuery] string? actionType,
        [FromQuery] string? entityType,
        [FromQuery] string? entityId,
        [FromQuery] string? q,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 1;
        if (pageSize > 100) pageSize = 100;

        var query = db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(module))
            query = query.Where(a => a.Module == module);
        if (!string.IsNullOrWhiteSpace(actionType))
            query = query.Where(a => a.ActionType == actionType);
        if (!string.IsNullOrWhiteSpace(entityType))
            query = query.Where(a => a.EntityType == entityType);
        if (!string.IsNullOrWhiteSpace(entityId))
            query = query.Where(a => a.EntityId == entityId);
        if (!string.IsNullOrWhiteSpace(q))
            query = query.Where(a =>
                a.Description.Contains(q) ||
                a.ActorName.Contains(q) ||
                a.EntityType.Contains(q));

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(a => a.Timestamp)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return Ok(new
        {
            items,
            total,
            page,
            pageSize,
            totalPages = total > 0 ? (int)Math.Ceiling((double)total / pageSize) : 0,
        });
    }

    [HttpGet("export")]
    public async Task<IActionResult> ExportCsv([FromQuery] string? module, [FromQuery] int limit = 1000)
    {
        if (limit < 1 || limit > 5000) limit = 1000;
        var query = db.AuditLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(module))
            query = query.Where(a => a.Module == module);

        var rows = await query
            .OrderByDescending(a => a.Timestamp)
            .Take(limit)
            .ToListAsync();

        var sb = new StringBuilder();
        sb.AppendLine("Id,Timestamp,ActorName,ActorRole,Source,Module,ActionType,EntityType,EntityId,Description");
        foreach (var r in rows)
        {
            sb.AppendLine($"{r.Id},{r.Timestamp:O},{Csv(r.ActorName)},{Csv(r.ActorRole)},{Csv(r.Source)},{Csv(r.Module)},{Csv(r.ActionType)},{Csv(r.EntityType)},{Csv(r.EntityId)},{Csv(r.Description)}");
        }
        return File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", "tricon-audit-logs.csv");
    }

    private static string Csv(string? value)
    {
        if (string.IsNullOrEmpty(value)) return "";
        var escaped = value.Replace("\"", "\"\"");
        return $"\"{escaped}\"";
    }
}
