using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/wishlist")]
[Authorize]
public class WishlistController(AppDbContext db) : ControllerBase
{
    private string? UserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);

    // GET /api/wishlist
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var userId = UserId;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var items = await db.WishlistItems
            .Include(w => w.Product)
            .Where(w => w.UserId == userId)
            .OrderByDescending(w => w.CreatedAt)
            .ToListAsync();

        return Ok(items.Where(w => w.Product is not null).Select(w => new
        {
            w.Id,
            w.ProductId,
            w.CreatedAt,
            product = ProductMapper.ToDto(w.Product!)
        }));
    }

    // POST /api/wishlist/{productId}
    [HttpPost("{productId:int}")]
    public async Task<IActionResult> Add(int productId)
    {
        var userId = UserId;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var product = await db.Products.FindAsync(productId);
        if (product is null) return NotFound(new { message = "Product not found." });

        var exists = await db.WishlistItems.AnyAsync(w => w.UserId == userId && w.ProductId == productId);
        if (exists) return Conflict(new { message = "Already in wishlist." });

        var item = new WishlistItem { UserId = userId, ProductId = productId, CreatedAt = DateTime.UtcNow };
        db.WishlistItems.Add(item);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(Get), new { id = item.Id }, new { item.Id, item.ProductId, item.CreatedAt });
    }

    // DELETE /api/wishlist/{productId}
    [HttpDelete("{productId:int}")]
    public async Task<IActionResult> Remove(int productId)
    {
        var userId = UserId;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var item = await db.WishlistItems.FirstOrDefaultAsync(w => w.UserId == userId && w.ProductId == productId);
        if (item is null) return NotFound(new { message = "Not in wishlist." });

        db.WishlistItems.Remove(item);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // GET /api/wishlist/check/{productId}
    [HttpGet("check/{productId:int}")]
    public async Task<IActionResult> Check(int productId)
    {
        var userId = UserId;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var exists = await db.WishlistItems.AnyAsync(w => w.UserId == userId && w.ProductId == productId);
        return Ok(new { inWishlist = exists });
    }
}
