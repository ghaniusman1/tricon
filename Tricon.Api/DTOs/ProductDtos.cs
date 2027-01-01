namespace Tricon.Api.DTOs;

public record CategoryDto(
    string Slug,
    string Name,
    string Icon,
    List<string> Sizes,
    decimal DiscountPercent = 0,
    bool DiscountActive = false,
    int Id = 0,
    int? ParentId = null,
    string Description = "",
    int DisplayOrder = 0,
    string ImageUrl = ""
);

public class ColorDto
{
    public string Name { get; set; } = string.Empty;
    public string Hex { get; set; } = string.Empty;
}

public record ProductDto(
    int           Id,
    string        Title,
    string        Description,
    decimal       Price,
    decimal       OldPrice,
    int           Discount,
    int           Stock,
    int           Sold,
    double        Rating,
    int           Reviews,
    bool          FreeShipping,
    string        Image,
    List<string>  Images,
    List<ColorDto> Colors,
    List<string>  Sizes,
    List<SpecDto> Specs,
    string        CategorySlug,
    string        CategoryName,
    string        Slug,
    List<PriceTierDto> PriceTiers,
    List<string>? CategorySlugs = null,
    decimal       CategoryDiscountPercent = 0,
    decimal       EffectivePrice = 0,
    int           EffectiveDiscount = 0,
    string?       VideoUrl = null,
    List<VariantPriceDto>? VariantPrices = null,
    int?          BrandId = null,
    string?       BrandName = null,
    string?       BrandSlug = null,
    string?       BrandLogoUrl = null,
    bool          BrandIsActive = true,
    string?       Sku = null,
    bool          IsHot = false,
    bool          IsFeatured = false,
    bool          IsNew = false
);

public record VariantPriceDto(
    string  Size,
    string  Color,
    decimal Price
);

public record PriceTierDto(
    int    MinQty,
    decimal Price
);

public record SpecDto
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
}

public record ProductListResponse(
    List<ProductDto> Items,
    int Total,
    int Page,
    int PageSize,
    int TotalPages
);

public record BannerSlideDto(
    int    Id,
    string Background,
    string Title,
    string Subtitle,
    string CtaLabel,
    string CtaUrl
);

public record ReviewDto(
    int      Id,
    string   DisplayName,
    int      Rating,
    string   Body,
    DateTime CreatedAt,
    string   ImageUrl = ""
);
