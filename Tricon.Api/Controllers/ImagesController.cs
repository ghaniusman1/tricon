using Microsoft.AspNetCore.Mvc;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

/// <summary>
/// Public read-only access to uploaded product images.
/// Files are stored outside the web root and served here with nosniff so they
/// are never treated as executable application code.
/// </summary>
[ApiController]
[Route("api/images")]
public class ImagesController(IImageStorageService storage) : ControllerBase
{
    // GET /api/images/{fileName}
    [HttpGet("{fileName}")]
    public IActionResult Get(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName) ||
            fileName.Contains("/") || fileName.Contains("\\") ||
            fileName.StartsWith("."))
            return NotFound();

        var path = storage.ResolveFilePath($"/api/images/{fileName}");
        if (path is null) return NotFound();

        var contentType = storage.ContentTypeFor(fileName);

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers["Cache-Control"] = "public, max-age=86400, immutable";

        var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        return File(stream, contentType, enableRangeProcessing: true);
    }
}
