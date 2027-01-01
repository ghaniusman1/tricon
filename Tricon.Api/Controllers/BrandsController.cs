using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/brands")]
public class BrandsController(AppDbContext db, AuditService audit) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetPublic()
    {
        var brands = await db.Brands
            .Where(b => !b.IsDeleted && b.IsActive)
            .OrderBy(b => b.Name)
            .Select(b => new { b.Id, b.Name, b.Slug, b.LogoUrl, b.Description })
            .ToListAsync();
        return Ok(brands);
    }

    [HttpGet("{slug}")]
    public async Task<IActionResult> GetPublicBySlug(string slug)
    {
        var brand = await db.Brands
            .Where(b => !b.IsDeleted && b.IsActive && b.Slug == slug)
            .Select(b => new { b.Id, b.Name, b.Slug, b.LogoUrl, b.Description })
            .FirstOrDefaultAsync();
        if (brand is null) return NotFound(new { message = "Brand not found." });
        return Ok(brand);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpGet("admin")]
    public async Task<IActionResult> GetAdmin([FromQuery] bool includeDeleted = false)
    {
        var query = db.Brands.AsQueryable();
        if (!includeDeleted) query = query.Where(b => !b.IsDeleted);
        var brands = await query
            .OrderBy(b => b.Name)
            .Select(b => new
            {
                b.Id,
                b.Name,
                b.Slug,
                b.LogoUrl,
                b.Description,
                b.IsActive,
                b.IsDeleted,
                b.CreatedAt,
                b.UpdatedAt,
                b.UpdatedBy,
                ProductCount = db.Products.Count(p => p.BrandId == b.Id),
            })
            .ToListAsync();
        return Ok(brands);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] BrandWriteRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Brand name is required." });

        var slug = Slugify(string.IsNullOrWhiteSpace(req.Slug) ? req.Name : req.Slug);
        if (await db.Brands.AnyAsync(b => b.Slug == slug))
            return BadRequest(new { message = $"Brand slug '{slug}' already exists." });

        var (_, actorName, _, _, _) = audit.GetActor();
        var brand = new Brand
        {
            Name = req.Name.Trim(),
            Slug = slug,
            LogoUrl = (req.LogoUrl ?? string.Empty).Trim(),
            Description = (req.Description ?? string.Empty).Trim(),
            IsActive = req.IsActive,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = actorName,
        };
        db.Brands.Add(brand);
        await db.SaveChangesAsync();

        await audit.LogAsync("Created", "Brand", brand.Id.ToString(), "Brands",
            $"Created brand '{brand.Name}'.", null, new { brand.Name, brand.Slug, brand.IsActive });

        return Ok(brand);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] BrandWriteRequest req)
    {
        var brand = await db.Brands.FindAsync(id);
        if (brand is null) return NotFound(new { message = "Brand not found." });
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Brand name is required." });

        var slug = Slugify(string.IsNullOrWhiteSpace(req.Slug) ? req.Name : req.Slug);
        if (await db.Brands.AnyAsync(b => b.Slug == slug && b.Id != id))
            return BadRequest(new { message = $"Brand slug '{slug}' already exists." });

        var prev = new { brand.Name, brand.Slug, brand.LogoUrl, brand.IsActive };
        var (_, actorName, _, _, _) = audit.GetActor();

        brand.Name = req.Name.Trim();
        brand.Slug = slug;
        brand.LogoUrl = (req.LogoUrl ?? string.Empty).Trim();
        brand.Description = (req.Description ?? string.Empty).Trim();
        brand.IsActive = req.IsActive;
        brand.UpdatedAt = DateTime.UtcNow;
        brand.UpdatedBy = actorName;
        brand.Version++;

        await db.SaveChangesAsync();
        await audit.LogAsync("Updated", "Brand", brand.Id.ToString(), "Brands",
            $"Updated brand '{brand.Name}'.", prev, new { brand.Name, brand.Slug, brand.LogoUrl, brand.IsActive });

        return Ok(brand);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> SoftDelete(int id, [FromQuery] string? reason = null, [FromQuery] bool detachProducts = false)
    {
        var brand = await db.Brands.FindAsync(id);
        if (brand is null) return NotFound(new { message = "Brand not found." });

        var assignedProducts = await db.Products.Where(p => p.BrandId == id).ToListAsync();
        if (assignedProducts.Count > 0 && !detachProducts)
        {
            return Conflict(new
            {
                message = $"Brand '{brand.Name}' is assigned to {assignedProducts.Count} product(s). Detach products before deleting.",
                productCount = assignedProducts.Count,
            });
        }

        if (assignedProducts.Count > 0)
        {
            foreach (var prod in assignedProducts) prod.BrandId = null;
        }

        var (_, actorName, _, _, _) = audit.GetActor();
        brand.IsDeleted = true;
        brand.IsActive = false;
        brand.DeletedAt = DateTime.UtcNow;
        brand.DeletedBy = actorName;
        brand.DeletionReason = reason;
        brand.Version++;

        await db.SaveChangesAsync();
        await audit.LogAsync("Deleted", "Brand", brand.Id.ToString(), "Brands",
            $"Soft-deleted brand '{brand.Name}'.", new { isDeleted = false }, new { isDeleted = true, reason });

        return NoContent();
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpPost("{id:int}/restore")]
    public async Task<IActionResult> Restore(int id)
    {
        var brand = await db.Brands.FindAsync(id);
        if (brand is null) return NotFound(new { message = "Brand not found." });

        var (_, actorName, _, _, _) = audit.GetActor();
        brand.IsDeleted = false;
        brand.IsActive = true;
        brand.DeletedAt = null;
        brand.DeletedBy = null;
        brand.DeletionReason = null;
        brand.UpdatedAt = DateTime.UtcNow;
        brand.UpdatedBy = actorName;
        brand.Version++;

        await db.SaveChangesAsync();
        await audit.LogAsync("Restored", "Brand", brand.Id.ToString(), "Brands",
            $"Restored brand '{brand.Name}'.", new { isDeleted = true }, new { isDeleted = false });

        return Ok(brand);
    }

    private static string Slugify(string input)
    {
        var slug = (input ?? "").Trim().ToLowerInvariant()
            .Replace("'", "").Replace("’", "").Replace("&", "and");
        slug = Regex.Replace(slug, @"[^a-z0-9]+", "-");
        return slug.Trim('-');
    }
}

public record BrandWriteRequest(string Name, string? Slug, string? LogoUrl, string? Description, bool IsActive = true);
