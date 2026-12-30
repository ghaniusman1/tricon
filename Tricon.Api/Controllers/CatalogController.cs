using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api")]
public class CatalogController(AppDbContext db) : ControllerBase
{
    // GET /api/banners
    [HttpGet("banners")]
    public async Task<IActionResult> GetBanners()
    {
        var slides = await db.BannerSlides
            .Where(b => b.IsActive)
            .OrderBy(b => b.SortOrder)
            .Select(b => new BannerSlideDto(
                b.Id, b.Background, b.Title, b.Subtitle, b.CtaLabel, b.CtaUrl))
            .ToListAsync();

        return Ok(slides);
    }

    // GET /api/categories
    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories()
    {
        var cats = await db.Categories.ToListAsync();
        return Ok(cats.Select(ProductMapper.CategoryToDto));
    }

    // GET /api/products?q=&category=&sort=&deal=&free=&page=&pageSize=
    [HttpGet("products")]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string? q,
        [FromQuery] string? category,
        [FromQuery] string? sort,
        [FromQuery] bool    deal  = false,
        [FromQuery] bool    free  = false,
        [FromQuery] int     page  = 1,
        [FromQuery] int     pageSize = 20)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 1;
        if (pageSize > 100) pageSize = 100;

        var query = db.Products
            .Include(p => p.ProductCategories).ThenInclude(pc => pc.Category)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(p =>
                p.CategorySlug == category ||
                p.ProductCategories.Any(pc => pc.Category.Slug == category));

        if (!string.IsNullOrWhiteSpace(q))
            query = query.Where(p => p.Title.Contains(q));

        if (deal)
            query = query.Where(p => p.Discount >= 50);

        if (free)
            query = query.Where(p => p.FreeShipping);

        query = sort switch
        {
            "low"      => query.OrderBy(p => p.Price),
            "high"     => query.OrderByDescending(p => p.Price),
            "sold"     => query.OrderByDescending(p => p.Sold),
            "discount" => query.OrderByDescending(p => p.Discount),
            "new"      => query.OrderByDescending(p => p.Id),
            _          => query.OrderBy(p => p.Id)
        };

        var total = await query.CountAsync();
        var totalPages = total > 0 ? (int)Math.Ceiling((double)total / pageSize) : 0;

        query = query.Skip((page - 1) * pageSize).Take(pageSize);

        var items = await query.ToListAsync();
        var allCats = await db.Categories.ToListAsync();

        return Ok(new ProductListResponse(
            items.Select(p => ProductMapper.ToDto(p, allCats)).ToList(),
            total,
            page,
            pageSize,
            totalPages));
    }

    // GET /api/products/{id}
    [HttpGet("products/{id:int}")]
    public async Task<IActionResult> GetProduct(int id)
    {
        var p = await db.Products
            .Include(x => x.ProductCategories).ThenInclude(pc => pc.Category)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (p is null) return NotFound(new { message = "Product not found." });

        // Prefer the dedicated image table when images have been uploaded; fall back to the
        // legacy Image/ImagesJson fields for backward compatibility with URL-based images.
        var images = await db.ProductImages
            .Where(i => i.ProductId == id)
            .OrderByDescending(i => i.IsPrimary)
            .ThenBy(i => i.SortOrder)
            .ThenBy(i => i.CreatedAt)
            .Select(i => i.Url)
            .ToListAsync();

        if (images.Count > 0)
        {
            p.Image = images.First();
            p.ImagesJson = JsonSerializer.Serialize(images);
        }

        var allCats = await db.Categories.ToListAsync();
        return Ok(ProductMapper.ToDto(p, allCats));
    }

    // GET /api/products/slug/{slug}  — SEO-friendly URL
    [HttpGet("products/slug/{slug}")]
    public async Task<IActionResult> GetProductBySlug(string slug)
    {
        var p = await db.Products
            .Include(x => x.ProductCategories).ThenInclude(pc => pc.Category)
            .FirstOrDefaultAsync(p => p.Slug == slug);
        if (p is null) return NotFound(new { message = "Product not found." });

        var images = await db.ProductImages
            .Where(i => i.ProductId == p.Id)
            .OrderByDescending(i => i.IsPrimary)
            .ThenBy(i => i.SortOrder)
            .ThenBy(i => i.CreatedAt)
            .Select(i => i.Url)
            .ToListAsync();

        if (images.Count > 0)
        {
            p.Image = images.First();
            p.ImagesJson = JsonSerializer.Serialize(images);
        }

        var allCats = await db.Categories.ToListAsync();
        return Ok(ProductMapper.ToDto(p, allCats));
    }

    // GET /api/products/{id}/related?limit=5
    [HttpGet("products/{id:int}/related")]
    public async Task<IActionResult> GetRelated(int id, [FromQuery] int limit = 5)
    {
        var p = await db.Products.FindAsync(id);
        if (p is null) return Ok(Array.Empty<ProductDto>());

        var same = await db.Products
            .Where(x => x.CategorySlug == p.CategorySlug && x.Id != id)
            .Take(limit)
            .ToListAsync();

        var needed = limit - same.Count;
        List<Models.Product> other = [];

        if (needed > 0)
        {
            other = await db.Products
                .Where(x => x.CategorySlug != p.CategorySlug)
                .Take(needed)
                .ToListAsync();
        }

        return Ok(same.Concat(other).Select(ProductMapper.ToDto));
    }

    // GET /api/products/{id}/reviews
    [HttpGet("products/{id:int}/reviews")]
    public async Task<IActionResult> GetReviews(int id)
    {
        var reviews = await db.ProductReviews
            .Where(r => r.ProductId == id)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new ReviewDto(
                r.Id,
                r.DisplayName ?? string.Empty,
                r.Rating,
                r.Body ?? string.Empty,
                r.CreatedAt))
            .ToListAsync();

        return Ok(reviews);
    }

    // POST /api/products/{id}/reviews  — submit a product review (authenticated customers only)
    [HttpPost("products/{id:int}/reviews")]
    [Authorize]
    public async Task<IActionResult> AddReview(int id, [FromBody] AddReviewRequest req)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);

        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound(new { message = "Product not found." });

        if (req.Rating < 1 || req.Rating > 5)
            return BadRequest(new { message = "Rating must be between 1 and 5." });

        if (string.IsNullOrWhiteSpace(req.DisplayName))
            return BadRequest(new { message = "Display name is required." });

        if (string.IsNullOrWhiteSpace(req.Body))
            return BadRequest(new { message = "Review body is required." });

        // Prevent duplicate reviews from the same customer for the same product.
        var existing = await db.ProductReviews
            .FirstOrDefaultAsync(r => r.ProductId == id && r.UserId == userId);
        if (existing is not null)
            return BadRequest(new { message = "You have already reviewed this product." });

        var review = new ProductReview
        {
            ProductId   = id,
            UserId      = userId,
            DisplayName = req.DisplayName.Trim(),
            Rating      = req.Rating,
            Body        = req.Body.Trim(),
            CreatedAt   = DateTime.UtcNow,
        };
        db.ProductReviews.Add(review);
        await db.SaveChangesAsync();

        // Recompute the aggregate rating/review count including the newly saved review.
        var stats = await db.ProductReviews
            .Where(r => r.ProductId == id)
            .GroupBy(r => r.ProductId)
            .Select(g => new { Rating = g.Average(r => r.Rating), Count = g.Count() })
            .FirstOrDefaultAsync();

        product.Rating = Math.Round(stats?.Rating ?? 0, 2);
        product.Reviews = stats?.Count ?? 0;

        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetReviews), new { id }, new ReviewDto(review.Id, review.DisplayName, review.Rating, review.Body, review.CreatedAt));
    }
}

public record AddReviewRequest(string DisplayName, int Rating, string Body);
