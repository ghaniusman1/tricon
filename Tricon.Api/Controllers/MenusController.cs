using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Models;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/menus")]
public class MenusController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll() =>
        Ok(await db.Menus.OrderBy(m => m.Location).ThenBy(m => m.Name).ToListAsync());

    [HttpGet("{location}")]
    public async Task<IActionResult> GetByLocation(string location)
    {
        var m = await db.Menus.FirstOrDefaultAsync(x => x.Location == location && x.IsActive);
        if (m is null) return NotFound(new { message = $"Menu '{location}' not found." });
        return Ok(m);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Menu m)
    {
        if (string.IsNullOrWhiteSpace(m.Name))
            return BadRequest(new { message = "Menu name is required." });
        if (string.IsNullOrWhiteSpace(m.Location))
            return BadRequest(new { message = "Menu location is required." });

        m.Name = m.Name.Trim();
        m.Location = m.Location.Trim().ToLowerInvariant();
        m.ItemsJson = string.IsNullOrWhiteSpace(m.ItemsJson) ? "[]" : m.ItemsJson;
        m.UpdatedAt = DateTime.UtcNow;
        db.Menus.Add(m);
        await db.SaveChangesAsync();
        return Created($"/api/menus/{m.Location}", m);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] Menu m)
    {
        var existing = await db.Menus.FindAsync(id);
        if (existing is null) return NotFound(new { message = "Menu not found." });

        if (string.IsNullOrWhiteSpace(m.Name))
            return BadRequest(new { message = "Menu name is required." });
        if (string.IsNullOrWhiteSpace(m.Location))
            return BadRequest(new { message = "Menu location is required." });

        existing.Name = m.Name.Trim();
        existing.Location = m.Location.Trim().ToLowerInvariant();
        existing.ItemsJson = string.IsNullOrWhiteSpace(m.ItemsJson) ? "[]" : m.ItemsJson;
        existing.IsActive = m.IsActive;
        existing.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(existing);
    }

    [Authorize(Roles = "Admin,Editor")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var m = await db.Menus.FindAsync(id);
        if (m is null) return NotFound(new { message = "Menu not found." });
        db.Menus.Remove(m);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
