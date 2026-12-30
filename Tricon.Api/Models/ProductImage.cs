using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Tricon.Api.Models;

public class ProductImage
{
    public int Id { get; set; }

    [Required]
    public int ProductId { get; set; }

    [ForeignKey(nameof(ProductId))]
    public Product? Product { get; set; }

    /// <summary>Public URL used to fetch the image (e.g. /api/images/{file}).</summary>
    [Required, MaxLength(500)]
    public string Url { get; set; } = string.Empty;

    /// <summary>Stored file name on disk (random GUID).</summary>
    [Required, MaxLength(200)]
    public string StoredFileName { get; set; } = string.Empty;

    public bool IsPrimary { get; set; }

    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
