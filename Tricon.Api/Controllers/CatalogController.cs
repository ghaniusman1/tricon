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
public class CatalogController(AppDbContext db, IImageStorageService storage) : ControllerBase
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

    // GET /api/products?q=&category=&sort=&deal=&free=&minPrice=&maxPrice=&inStock=&minRating=&page=&pageSize=
    [HttpGet("products")]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string?  q         = null,
        [FromQuery] string?  category  = null,
        [FromQuery] string?  sort      = null,
        [FromQuery] bool     deal      = false,
        [FromQuery] bool     free      = false,
        [FromQuery] decimal? minPrice  = null,
        [FromQuery] decimal? maxPrice  = null,
        [FromQuery] bool     inStock   = false,
        [FromQuery] double?  minRating = null,
        [FromQuery] int      page      = 1,
        [FromQuery] int      pageSize  = 20,
        [FromQuery] string?  brand     = null,
        [FromQuery] bool     hot       = false,
        [FromQuery] bool     featured  = false,
        [FromQuery] bool     isNew     = false)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 1;
        if (pageSize > 100) pageSize = 100;

        var query = db.Products
            .Include(p => p.Brand)
            .Include(p => p.ProductCategories).ThenInclude(pc => pc.Category)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(brand))
        {
            var b = brand.Trim();
            query = query.Where(p =>
                p.Brand != null && !p.Brand.IsDeleted && p.Brand.IsActive &&
                (p.Brand.Slug == b || p.BrandId.ToString() == b));
        }

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(p =>
                p.CategorySlug == category ||
                p.ProductCategories.Any(pc => pc.Category.Slug == category));

        if (!string.IsNullOrWhiteSpace(q))
            query = query.Where(p =>
                p.Title.Contains(q) ||
                p.Description.Contains(q) ||
                (p.Sku != null && p.Sku.Contains(q)));

        if (deal)
            query = query.Where(p => p.Discount >= 50);

        if (free)
            query = query.Where(p => p.FreeShipping);

        if (hot)
            query = query.Where(p => p.IsHot);

        if (featured)
            query = query.Where(p => p.IsFeatured);

        if (isNew)
            query = query.Where(p => p.IsNew);

        if (minPrice.HasValue)
            query = query.Where(p => p.Price >= minPrice.Value);

        if (maxPrice.HasValue)
            query = query.Where(p => p.Price <= maxPrice.Value);

        if (inStock)
            query = query.Where(p => p.Stock > 0);

        if (minRating.HasValue)
            query = query.Where(p => p.Rating >= minRating.Value);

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
            .Include(x => x.Brand)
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
            .Include(x => x.Brand)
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
            .Include(x => x.Brand)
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

    // GET /api/products/{id}/reviews (only approved reviews)
    [HttpGet("products/{id:int}/reviews")]
    public async Task<IActionResult> GetReviews(int id)
    {
        var reviews = await db.ProductReviews
            .Where(r => r.ProductId == id && r.IsApproved)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new ReviewDto(
                r.Id,
                r.DisplayName ?? string.Empty,
                r.Rating,
                r.Body ?? string.Empty,
                r.CreatedAt,
                r.ImageUrl ?? string.Empty))
            .ToListAsync();

        return Ok(reviews);
    }

    // POST /api/products/{id}/reviews/image — optional review photo upload (guest or logged-in)
    [HttpPost("products/{id:int}/reviews/image")]
    [AllowAnonymous]
    public async Task<IActionResult> UploadReviewImage(int id, [FromForm] IFormFile file)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound(new { message = "Product not found." });
        if (file is null || file.Length == 0) return BadRequest(new { message = "No image provided." });
        try
        {
            var (publicUrl, _) = await storage.UploadAsync(file, HttpContext.RequestAborted);
            return Ok(new { imageUrl = publicUrl });
        }
        catch (ImageStorageException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // POST /api/products/{id}/reviews — submit a product review (guest or logged-in; requires admin approval)
    [HttpPost("products/{id:int}/reviews")]
    [AllowAnonymous]
    public async Task<IActionResult> AddReview(int id, [FromBody] AddReviewRequest req)
    {
        var userId = User.Identity?.IsAuthenticated == true
            ? (User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub))
            : null;

        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound(new { message = "Product not found." });

        if (req.Rating < 1 || req.Rating > 5)
            return BadRequest(new { message = "Rating must be between 1 and 5." });

        if (string.IsNullOrWhiteSpace(req.DisplayName))
            return BadRequest(new { message = "Display name is required." });

        if (string.IsNullOrWhiteSpace(req.Body))
            return BadRequest(new { message = "Review body is required." });

        if (!string.IsNullOrEmpty(userId))
        {
            var existing = await db.ProductReviews
                .FirstOrDefaultAsync(r => r.ProductId == id && r.UserId == userId);
            if (existing is not null)
                return BadRequest(new { message = "You have already reviewed this product." });
        }

        var isAdmin = User.IsInRole("Admin");
        var review = new ProductReview
        {
            ProductId   = id,
            UserId      = userId,
            DisplayName = req.DisplayName.Trim(),
            Rating      = req.Rating,
            Body        = req.Body.Trim(),
            ImageUrl    = (req.ImageUrl ?? string.Empty).Trim(),
            IsApproved  = isAdmin,
            CreatedAt   = DateTime.UtcNow,
        };
        db.ProductReviews.Add(review);
        await db.SaveChangesAsync();

        if (review.IsApproved)
        {
            var stats = await db.ProductReviews
                .Where(r => r.ProductId == id && r.IsApproved)
                .GroupBy(r => r.ProductId)
                .Select(g => new { Rating = g.Average(r => r.Rating), Count = g.Count() })
                .FirstOrDefaultAsync();
            product.Rating = Math.Round(stats?.Rating ?? 0, 2);
            product.Reviews = stats?.Count ?? 0;
            await db.SaveChangesAsync();
        }

        return CreatedAtAction(nameof(GetReviews), new { id }, new
        {
            review.Id,
            review.DisplayName,
            review.Rating,
            review.Body,
            review.CreatedAt,
            review.ImageUrl,
            review.IsApproved,
            pendingApproval = !review.IsApproved,
        });
    }

    // GET /api/shipping/calculate?state=CA&subtotal=25
    [HttpGet("shipping/calculate")]
    public async Task<IActionResult> CalculateShipping([FromQuery] string? state, [FromQuery] decimal subtotal = 0)
    {
        var settingRows = await db.AppSettings
            .Where(s => s.Key == "shipping.free_threshold" || s.Key == "shipping.flat_rate" || s.Key == "shipping.zones_json")
            .ToDictionaryAsync(s => s.Key, s => s.Value);

        decimal freeThreshold = settingRows.TryGetValue("shipping.free_threshold", out var ftVal) && decimal.TryParse(ftVal, out var ft) ? ft : 10m;
        decimal flatRate = settingRows.TryGetValue("shipping.flat_rate", out var frVal) && decimal.TryParse(frVal, out var fr) ? fr : 5.99m;
        settingRows.TryGetValue("shipping.zones_json", out var zonesJson);

        var (cost, zoneName, isFreeZone) = OrdersController.ResolveShipping(state, subtotal, flatRate, freeThreshold, zonesJson);
        return Ok(new { shippingCost = cost, zoneName, isFreeZone, freeThreshold, flatRate });
    }

    // GET /sitemap.xml
    [HttpGet("/sitemap.xml")]
    [Produces("application/xml")]
    public async Task<IActionResult> Sitemap()
    {
        var baseUrl = $"{Request.Scheme}://{Request.Host}";
        var urls = new List<string>
        {
            "/", "/products", "/categories", "/about", "/contact", "/help", "/track-order", "/returns", "/privacy", "/terms"
        };
        var cats = await db.Categories.Select(c => c.Slug).ToListAsync();
        urls.AddRange(cats.Select(s => $"/products?cat={Uri.EscapeDataString(s)}"));
        var brands = await db.Brands.Where(b => !b.IsDeleted && b.IsActive).Select(b => b.Slug).ToListAsync();
        urls.AddRange(brands.Select(s => $"/brand/{Uri.EscapeDataString(s)}"));
        var prods = await db.Products.Select(p => new { p.Id, p.Slug }).ToListAsync();
        urls.AddRange(prods.Select(p => $"/p/{Uri.EscapeDataString(string.IsNullOrWhiteSpace(p.Slug) ? p.Id.ToString() : p.Slug)}"));
        var pages = await db.CmsPages.Where(pg => pg.IsPublished).Select(pg => pg.Slug).ToListAsync();
        urls.AddRange(pages.Select(s => $"/page/{Uri.EscapeDataString(s)}"));

        var sb = new System.Text.StringBuilder();
        sb.AppendLine(@"<?xml version=""1.0"" encoding=""UTF-8""?>");
        sb.AppendLine(@"<urlset xmlns=""http://www.sitemaps.org/schemas/sitemap/0.9"">");
        foreach (var u in urls.Distinct())
            sb.AppendLine($"  <url><loc>{System.Security.SecurityElement.Escape(baseUrl + u)}</loc></url>");
        sb.AppendLine("</urlset>");
        return Content(sb.ToString(), "application/xml");
    }
}

public record AddReviewRequest(string DisplayName, int Rating, string Body, string? ImageUrl = null);
