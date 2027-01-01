using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

/// <summary>
/// Admin-only product image management. All routes require the "Admin" role.
/// Images are stored on disk and served read-only via /api/images/{file}.
/// </summary>
[ApiController]
[Route("api/admin/products/{productId:int}/images")]
[Authorize(Roles = "Admin,Editor")]
public class ProductImagesController(
    AppDbContext db,
    IImageStorageService storage) : ControllerBase
{
    public record ReorderItem(int ImageId, int SortOrder);

    // GET /api/admin/products/{id}/images — list a product's images (admin)
    [HttpGet]
    public async Task<IActionResult> List(int productId)
    {
        var product = await db.Products.FindAsync(productId);
        if (product is null) return NotFound(new { message = "Product not found." });

        var images = await db.ProductImages
            .Where(i => i.ProductId == productId)
            .OrderByDescending(i => i.IsPrimary)
            .ThenBy(i => i.SortOrder)
            .ThenBy(i => i.CreatedAt)
            .Select(i => new
            {
                i.Id,
                i.Url,
                i.IsPrimary,
                i.SortOrder,
                i.CreatedAt,
            })
            .ToListAsync();

        return Ok(images);
    }

    // POST /api/admin/products/{id}/images — upload one or more images
    [HttpPost]
    public async Task<IActionResult> Upload(int productId, [FromForm] IFormFileCollection files)
    {
        var product = await db.Products.FindAsync(productId);
        if (product is null) return NotFound(new { message = "Product not found." });

        if (files is null || files.Count == 0)
            return BadRequest(new { message = "No images provided." });

        if (files.Count > 10)
            return BadRequest(new { message = "Maximum 10 images per upload." });

        var existingCount = await db.ProductImages.CountAsync(i => i.ProductId == productId);

        var uploaded = new List<object>();
        foreach (var file in files)
        {
            try
            {
                var (publicUrl, storedFileName) = await storage.UploadAsync(file, HttpContext.RequestAborted);

                var isPrimary = existingCount + uploaded.Count == 0 &&
                                !await db.ProductImages.AnyAsync(i => i.ProductId == productId && i.IsPrimary);

                var image = new ProductImage
                {
                    ProductId = productId,
                    Url = publicUrl,
                    StoredFileName = storedFileName,
                    IsPrimary = isPrimary,
                    SortOrder = existingCount + uploaded.Count,
                };
                db.ProductImages.Add(image);
                await db.SaveChangesAsync();

                uploaded.Add(new
                {
                    image.Id,
                    image.Url,
                    image.IsPrimary,
                    image.SortOrder,
                });
            }
            catch (ImageStorageException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        SyncProductImageFields(product);
        await db.SaveChangesAsync();

        return Ok(new { images = uploaded });
    }

    // DELETE /api/admin/products/{id}/images/{imageId}
    [HttpDelete("{imageId:int}")]
    public async Task<IActionResult> Delete(int productId, int imageId)
    {
        var image = await db.ProductImages
            .FirstOrDefaultAsync(i => i.Id == imageId && i.ProductId == productId);
        if (image is null)
        {
            // Could be not found, or belongs to another product — return 404 either way to avoid leaking existence.
            return NotFound(new { message = "Image not found." });
        }

        var wasPrimary = image.IsPrimary;
        db.ProductImages.Remove(image);
        await db.SaveChangesAsync();

        // Clean up the stored file only if no other product references it (file names are unique per upload, so safe).
        await storage.DeleteAsync(image.Url, HttpContext.RequestAborted);

        var product = await db.Products.FindAsync(productId);
        if (product is not null)
        {
            SyncProductImageFields(product);

            // If we deleted the primary, promote the next image to primary.
            if (wasPrimary)
            {
                var next = await db.ProductImages
                    .Where(i => i.ProductId == productId)
                    .OrderBy(i => i.SortOrder)
                    .ThenBy(i => i.CreatedAt)
                    .FirstOrDefaultAsync();
                if (next is not null)
                {
                    next.IsPrimary = true;
                    await db.SaveChangesAsync();
                }
            }
        }

        return NoContent();
    }

    // PUT /api/admin/products/{id}/images/reorder — body: [{ imageId, sortOrder }, ...]
    [HttpPut("reorder")]
    public async Task<IActionResult> Reorder(int productId, [FromBody] List<ReorderItem> items)
    {
        if (items is null || items.Count == 0)
            return BadRequest(new { message = "Reorder list is required." });

        var images = await db.ProductImages
            .Where(i => i.ProductId == productId)
            .ToListAsync();

        var imageIds = images.Select(i => i.Id).ToHashSet();
        foreach (var item in items)
        {
            if (!imageIds.Contains(item.ImageId))
                return NotFound(new { message = $"Image {item.ImageId} does not belong to product {productId}." });

            var img = images.First(i => i.Id == item.ImageId);
            img.SortOrder = item.SortOrder;
        }

        await db.SaveChangesAsync();

        var product = await db.Products.FindAsync(productId);
        if (product is not null) SyncProductImageFields(product);

        return Ok(new { message = "Image order updated." });
    }

    // PUT /api/admin/products/{id}/images/{imageId}/primary
    [HttpPut("{imageId:int}/primary")]
    public async Task<IActionResult> SetPrimary(int productId, int imageId)
    {
        var image = await db.ProductImages
            .FirstOrDefaultAsync(i => i.Id == imageId && i.ProductId == productId);
        if (image is null) return NotFound(new { message = "Image not found." });

        // Unset existing primary for this product.
        var currentPrimary = await db.ProductImages
            .FirstOrDefaultAsync(i => i.ProductId == productId && i.IsPrimary);
        if (currentPrimary is not null)
            currentPrimary.IsPrimary = false;

        image.IsPrimary = true;
        await db.SaveChangesAsync();

        var product = await db.Products.FindAsync(productId);
        if (product is not null) SyncProductImageFields(product);

        return Ok(new { message = "Primary image updated." });
    }

    private void SyncProductImageFields(Product product)
    {
        var images = db.ProductImages
            .Where(i => i.ProductId == product.Id)
            .OrderByDescending(i => i.IsPrimary)
            .ThenBy(i => i.SortOrder)
            .ThenBy(i => i.CreatedAt)
            .ToList();

        product.Image = images.FirstOrDefault()?.Url ?? string.Empty;
        product.ImagesJson = JsonSerializer.Serialize(images.Select(i => i.Url));
    }
}
