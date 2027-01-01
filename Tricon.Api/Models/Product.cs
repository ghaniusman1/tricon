using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class Product
{
    public int Id { get; set; }

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public decimal Price { get; set; }

    /// <summary>Original / crossed-out price shown next to the sale price.</summary>
    public decimal OldPrice { get; set; }

    /// <summary>Discount percentage 0-100 (derived: round((1-Price/OldPrice)*100)).</summary>
    public int Discount { get; set; }

    [Range(0, int.MaxValue)]
    public int Stock { get; set; }

    /// <summary>Number sold (for best-seller ranking).</summary>
    public int Sold { get; set; }

    public double Rating { get; set; }

    public int Reviews { get; set; }

    public bool FreeShipping { get; set; }

    public bool IsHot { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsNew { get; set; }

    /// <summary>Primary thumbnail shown in listing cards.</summary>
    public string Image { get; set; } = string.Empty;

    /// <summary>JSON array of up to 5 full-size image URLs for the PDP gallery.</summary>
    public string ImagesJson { get; set; } = "[]";

    /// <summary>JSON array of [key, value] spec pairs e.g. [["Brand","Tricon"],["Warranty","12 months"]].</summary>
    public string SpecsJson { get; set; } = "[]";

    /// <summary>JSON array of {name, hex} color objects.</summary>
    public string ColorsJson { get; set; } = "[]";

    /// <summary>JSON array of size strings — empty when no size applies.</summary>
    public string SizesJson { get; set; } = "[]";

    /// <summary>Denormalised category name so the PDP breadcrumb never needs a join.</summary>
    [MaxLength(100)]
    public string CategoryName { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string CategorySlug { get; set; } = string.Empty;

    /// <summary>JSON array of {minQty, price} quantity-based discount tiers, sorted by minQty ascending.</summary>
    public string PriceTiersJson { get; set; } = "[]";

    /// <summary>JSON array of {size, color, price} variation-based price overrides.</summary>
    public string VariantPricesJson { get; set; } = "[]";

    /// <summary>SEO-friendly slug, e.g. "wireless-bluetooth-earbuds". Used for pretty product URLs.</summary>
    [Required, MaxLength(200)]
    public string Slug { get; set; } = string.Empty;

    /// <summary>Optional Stock Keeping Unit (SKU) for inventory & catalog tracking.</summary>
    [MaxLength(64)]
    public string? Sku { get; set; }

    /// <summary>Optional YouTube video URL for product demo.</summary>
    [MaxLength(500)]
    public string? VideoUrl { get; set; }

    /// <summary>Optional assigned Brand ID (nullable for products without a brand).</summary>
    public int? BrandId { get; set; }
    public Brand? Brand { get; set; }

    public ICollection<ProductCategory> ProductCategories { get; set; } = [];
}
