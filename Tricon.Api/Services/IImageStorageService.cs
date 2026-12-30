using Microsoft.AspNetCore.Http;

namespace Tricon.Api.Services;

public interface IImageStorageService
{
    /// <summary>Validates and stores an uploaded file. Returns (publicUrl, storedFileName).</summary>
    Task<(string PublicUrl, string StoredFileName)> UploadAsync(IFormFile file, CancellationToken ct = default);

    /// <summary>Deletes the stored file behind a public image URL. Returns true if a file was removed.</summary>
    Task<bool> DeleteAsync(string publicUrl, CancellationToken ct = default);

    /// <summary>Returns the local file path for a public image URL (or null if not found).</summary>
    string? ResolveFilePath(string publicUrl);

    /// <summary>MIME content type for a stored file name.</summary>
    string ContentTypeFor(string storedFileName);
}
