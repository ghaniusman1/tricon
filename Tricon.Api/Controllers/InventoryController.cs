using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/admin/inventory")]
[Authorize(Roles = "Admin")]
public class InventoryController(AppDbContext db, AuditService audit) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetOverview([FromQuery] string? q, [FromQuery] bool lowOnly = false)
    {
        var query = db.Products.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(q))
            query = query.Where(p => p.Title.Contains(q) || p.CategorySlug.Contains(q));
        if (lowOnly)
            query = query.Where(p => p.Stock <= 5);

        var items = await query
            .OrderBy(p => p.Stock)
            .ThenBy(p => p.Title)
            .Select(p => new
            {
                p.Id,
                p.Title,
                p.Image,
                p.CategorySlug,
                p.CategoryName,
                p.Stock,
                p.Sold,
                p.Price,
                Status = p.Stock == 0 ? "OutOfStock" : p.Stock <= 5 ? "LowStock" : "InStock",
            })
            .ToListAsync();

        return Ok(new
        {
            items,
            summary = new
            {
                totalProducts = items.Count,
                outOfStock = items.Count(i => i.Stock == 0),
                lowStock = items.Count(i => i.Stock > 0 && i.Stock <= 5),
                totalUnits = items.Sum(i => i.Stock),
            },
        });
    }

    [HttpGet("movements")]
    public async Task<IActionResult> GetMovements([FromQuery] int? productId, [FromQuery] int limit = 100)
    {
        if (limit < 1 || limit > 500) limit = 100;
        var query = db.StockMovements
            .Include(m => m.Product)
            .AsNoTracking()
            .AsQueryable();

        if (productId.HasValue)
            query = query.Where(m => m.ProductId == productId.Value);

        var rows = await query
            .OrderByDescending(m => m.CreatedAt)
            .Take(limit)
            .Select(m => new
            {
                m.Id,
                m.ProductId,
                ProductTitle = m.Product != null ? m.Product.Title : $"Product #{m.ProductId}",
                m.PreviousQty,
                m.QtyChange,
                m.NewQty,
                m.MovementType,
                m.ReferenceOrderId,
                m.PerformedBy,
                m.Reason,
                m.CreatedAt,
            })
            .ToListAsync();

        return Ok(rows);
    }

    [HttpPost("adjust")]
    public async Task<IActionResult> AdjustStock([FromBody] AdjustStockRequest req)
    {
        var product = await db.Products.FindAsync(req.ProductId);
        if (product is null) return NotFound(new { message = "Product not found." });

        if (req.NewQty < 0)
            return BadRequest(new { message = "Stock quantity cannot be negative." });

        var prevQty = product.Stock;
        product.Stock = req.NewQty;
        await db.SaveChangesAsync();

        var movementType = string.IsNullOrWhiteSpace(req.MovementType) ? "ManualAdjustment" : req.MovementType.Trim();
        await audit.LogStockMovementAsync(product.Id, prevQty, req.NewQty, movementType, req.Reason);
        await audit.LogAsync(
            "StockAdjusted",
            "Product",
            product.Id.ToString(),
            "Inventory",
            $"Adjusted stock for '{product.Title}' from {prevQty} to {req.NewQty}.",
            new { stock = prevQty },
            new { stock = req.NewQty, reason = req.Reason },
            ["Stock"]
        );

        return Ok(new { productId = product.Id, previousQty = prevQty, newQty = req.NewQty });
    }
}

public record AdjustStockRequest(int ProductId, int NewQty, string? MovementType = "ManualAdjustment", string? Reason = null);
