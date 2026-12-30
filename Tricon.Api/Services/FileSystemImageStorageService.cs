using System.Security.Cryptography;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using Tricon.Api.Services;

namespace Tricon.Api.Services;

public sealed class FileSystemImageStorageService : IImageStorageService
{
    private readonly ImageStorageOptions _options;
    private readonly string _rootPath;
    private readonly ILogger<FileSystemImageStorageService> _logger;

    private static readonly byte[] JpegSignature = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    public FileSystemImageStorageService(
        IOptions<ImageStorageOptions> options,
        IWebHostEnvironment env,
        ILogger<FileSystemImageStorageService> logger)
    {
        _options = options.Value;
        _rootPath = Path.GetFullPath(Path.Combine(env.ContentRootPath, _options.StoragePath));
        _logger = logger;

        Directory.CreateDirectory(_rootPath);
    }

    public async Task<(string PublicUrl, string StoredFileName)> UploadAsync(IFormFile file, CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
            throw new ImageStorageException("No file provided.");

        if (file.Length > _options.MaxSizeBytes)
            throw new ImageStorageException($"File exceeds the {_options.MaxSizeBytes / 1024 / 1024} MB size limit.");

        var ext = Path.GetExtension(file.FileName ?? string.Empty).ToLowerInvariant();
        if (!string.IsNullOrEmpty(ext) && !_options.AllowedExtensions.Contains(ext))
            throw new ImageStorageException($"Unsupported file type '{ext}'. Allowed: {string.Join(", ", _options.AllowedExtensions)}.");

        // Validate MIME type declared by the client.
        var declaredType = (file.ContentType ?? string.Empty).ToLowerInvariant();
        var allowedMime = new[] { "image/jpeg", "image/png", "image/webp" };
        if (!string.IsNullOrEmpty(declaredType) && !allowedMime.Contains(declaredType))
            throw new ImageStorageException($"Unsupported MIME type '{declaredType}'.");

        // Validate actual file signature (magic bytes) — never trust the client-supplied name or type.
        using var stream = file.OpenReadStream();
        var header = new byte[16];
        var read = await stream.ReadAsync(header, ct);
        if (read < 4)
            throw new ImageStorageException("File is too small to be a valid image.");
        if (!IsValidSignature(header, read))
            throw new ImageStorageException("File content does not match a supported image format.");

        // Rewind so the file can be copied to disk.
        stream.Position = 0;

        // Random, unique filename — never trust or use the client-supplied name.
        var storedFileName = $"{Guid.NewGuid():N}{ext}";
        var storedPath = Path.Combine(_rootPath, storedFileName);

        // Prevent path traversal: the resolved path must stay inside the storage root.
        var resolved = Path.GetFullPath(storedPath);
        if (!resolved.StartsWith(_rootPath + Path.DirectorySeparatorChar) &&
            resolved != _rootPath)
            throw new ImageStorageException("Unsafe storage path detected.");

        using var fs = new FileStream(resolved, FileMode.Create, FileAccess.Write, FileShare.None);
        await stream.CopyToAsync(fs, ct);

        var publicUrl = $"{_options.BaseUrl.TrimEnd('/')}/{storedFileName}";
        _logger.LogInformation("Image stored: {StoredFileName} ({Size} bytes) -> {PublicUrl}", storedFileName, file.Length, publicUrl);

        return (publicUrl, storedFileName);
    }

    public Task<bool> DeleteAsync(string publicUrl, CancellationToken ct = default)
    {
        var path = ResolveFilePath(publicUrl);
        if (path is null) return Task.FromResult(false);

        try
        {
            if (File.Exists(path))
            {
                File.Delete(path);
                _logger.LogInformation("Image deleted: {Path}", path);
                return Task.FromResult(true);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to delete image file {Path}", path);
        }
        return Task.FromResult(false);
    }

    public string? ResolveFilePath(string publicUrl)
    {
        if (string.IsNullOrWhiteSpace(publicUrl)) return null;

        var baseUrl = _options.BaseUrl.TrimEnd('/');
        var fileName = publicUrl.StartsWith(baseUrl, StringComparison.OrdinalIgnoreCase)
            ? publicUrl[baseUrl.Length..].TrimStart('/')
            : Path.GetFileName(publicUrl);

        if (string.IsNullOrWhiteSpace(fileName) || fileName.Contains("/") || fileName.Contains("\\"))
            return null;

        var resolved = Path.GetFullPath(Path.Combine(_rootPath, fileName));
        if (!resolved.StartsWith(_rootPath + Path.DirectorySeparatorChar) &&
            resolved != _rootPath)
            return null;

        return File.Exists(resolved) ? resolved : null;
    }

    public string ContentTypeFor(string storedFileName)
    {
        var ext = Path.GetExtension(storedFileName ?? string.Empty).ToLowerInvariant();
        return ext switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            _ => "application/octet-stream",
        };
    }

    private static bool IsValidSignature(byte[] header, int read)
    {
        if (read >= JpegSignature.Length &&
            header[0] == JpegSignature[0] && header[1] == JpegSignature[1] && header[2] == JpegSignature[2])
            return true;

        if (read >= PngSignature.Length &&
            header[0] == PngSignature[0] && header[1] == PngSignature[1] && header[2] == PngSignature[2] && header[3] == PngSignature[3])
            return true;

        // WebP: RIFF at offset 0, WEBP at offset 8.
        if (read >= 12 &&
            header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
            header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
            return true;

        return false;
    }
}

public sealed class ImageStorageException : Exception
{
    public ImageStorageException(string message) : base(message) { }
}
