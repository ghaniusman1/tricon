using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class Category
{
    public int Id { get; set; }

    [Required, MaxLength(100)]
    public string Slug { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public string Icon { get; set; } = string.Empty;

    // JSON array stored as a string e.g. ["XS","S","M","L","XL"]
    public string SizesJson { get; set; } = "[]";

    /// <summary>Percentage discount (0-100) applied to all products in this category when DiscountActive is true.</summary>
    [Range(0, 100)]
    public decimal DiscountPercent { get; set; }

    public bool DiscountActive { get; set; }

    /// <summary>Optional parent category ID for subcategories.</summary>
    public int? ParentId { get; set; }

    [MaxLength(500)]
    public string Description { get; set; } = string.Empty;

    public int DisplayOrder { get; set; }

    [MaxLength(500)]
    public string ImageUrl { get; set; } = string.Empty;

    public ICollection<Product> Products { get; set; } = [];
    public ICollection<ProductCategory> ProductCategories { get; set; } = [];
}
