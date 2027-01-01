using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Models;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/pages")]
public class PagesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll() =>
        Ok(await db.CmsPages.Where(p => p.IsPublished).OrderBy(p => p.Title).ToListAsync());

    [HttpGet("{slug}")]
    public async Task<IActionResult> GetBySlug(string slug)
    {
        var normalized = Slugify(slug);
        var p = await db.CmsPages.FirstOrDefaultAsync(x => x.Slug == normalized || x.Slug == slug);
        if (p is null || !p.IsPublished) return NotFound(new { message = "Page not found." });
        return Ok(p);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpGet("admin/all")]
    public async Task<IActionResult> GetAllAdmin() =>
        Ok(await db.CmsPages.OrderByDescending(p => p.UpdatedAt).ThenBy(p => p.Title).ToListAsync());

    [Authorize(Roles = "Admin,Editor")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CmsPage p)
    {
        if (string.IsNullOrWhiteSpace(p.Title))
            return BadRequest(new { message = "Page title is required." });

        p.Title = p.Title.Trim();
        p.Slug = Slugify(string.IsNullOrWhiteSpace(p.Slug) ? p.Title : p.Slug);
        if (string.IsNullOrWhiteSpace(p.Slug))
            return BadRequest(new { message = "A valid URL slug is required." });

        if (await db.CmsPages.AnyAsync(x => x.Slug == p.Slug))
            return BadRequest(new { message = $"A page with slug '{p.Slug}' already exists." });

        p.MetaDescription = (p.MetaDescription ?? string.Empty).Trim();
        p.ContentJson = string.IsNullOrWhiteSpace(p.ContentJson) ? "[]" : p.ContentJson;
        p.CreatedAt = p.UpdatedAt = DateTime.UtcNow;
        db.CmsPages.Add(p);
        await db.SaveChangesAsync();
        return Created($"/api/pages/{p.Slug}", p);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] CmsPage p)
    {
        var existing = await db.CmsPages.FindAsync(id);
        if (existing is null) return NotFound(new { message = "Page not found." });

        if (string.IsNullOrWhiteSpace(p.Title))
            return BadRequest(new { message = "Page title is required." });

        var newSlug = Slugify(string.IsNullOrWhiteSpace(p.Slug) ? p.Title : p.Slug);
        if (string.IsNullOrWhiteSpace(newSlug))
            return BadRequest(new { message = "A valid URL slug is required." });

        if (await db.CmsPages.AnyAsync(x => x.Slug == newSlug && x.Id != id))
            return BadRequest(new { message = $"A page with slug '{newSlug}' already exists." });

        existing.Slug = newSlug;
        existing.Title = p.Title.Trim();
        existing.MetaDescription = (p.MetaDescription ?? string.Empty).Trim();
        existing.ContentJson = string.IsNullOrWhiteSpace(p.ContentJson) ? "[]" : p.ContentJson;
        existing.IsPublished = p.IsPublished;
        existing.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(existing);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var p = await db.CmsPages.FindAsync(id);
        if (p is null) return NotFound(new { message = "Page not found." });
        db.CmsPages.Remove(p);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static string Slugify(string input)
    {
        var slug = (input ?? string.Empty).Trim().ToLowerInvariant()
            .Replace("'", "").Replace("’", "")
            .Replace("&", "and");
        slug = Regex.Replace(slug, @"[^a-z0-9]+", "-");
        return slug.Trim('-');
    }
}
