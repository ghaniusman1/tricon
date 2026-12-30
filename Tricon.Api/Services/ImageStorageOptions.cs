namespace Tricon.Api.Services;

public class ImageStorageOptions
{
    /// <summary>Directory (relative to content root) where uploaded images are stored.</summary>
    public string StoragePath { get; set; } = "storage/images";

    /// <summary>Maximum upload size in bytes (default 5 MB).</summary>
    public long MaxSizeBytes { get; set; } = 5L * 1024 * 1024;

    /// <summary>Allowed file extensions (lowercase, with leading dot).</summary>
    public HashSet<string> AllowedExtensions { get; set; } = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp",
    };

    /// <summary>Base URL path used to build public image URLs (e.g. "/api/images").</summary>
    public string BaseUrl { get; set; } = "/api/images";
}
