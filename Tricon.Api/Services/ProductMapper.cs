using System.Text.Json;
using Tricon.Api.DTOs;
using Tricon.Api.Models;

namespace Tricon.Api.Services;

public static class ProductMapper
{
    private static readonly JsonSerializerOptions _opts =
        new() { PropertyNameCaseInsensitive = true };

    public static ProductDto ToDto(Product p) => ToDto(p, []);

    public static ProductDto ToDto(Product p, IEnumerable<Category> allCategories)
    {
        var slugSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (!string.IsNullOrWhiteSpace(p.CategorySlug)) slugSet.Add(p.CategorySlug);
        if (p.ProductCategories is { Count: > 0 })
        {
            foreach (var pc in p.ProductCategories)
            {
                if (pc.Category is not null && !string.IsNullOrWhiteSpace(pc.Category.Slug))
                    slugSet.Add(pc.Category.Slug);
            }
        }

        var matchedCats = allCategories
            .Where(c => slugSet.Contains(c.Slug))
            .ToList();

        var catDiscountPct = PriceCalculationService.GetBestCategoryDiscount(matchedCats);
        var effectivePrice = PriceCalculationService.GetEffectiveUnitPrice(p, 1, catDiscountPct);
        var originalRef = p.OldPrice > p.Price ? p.OldPrice : p.Price;
        var effectiveDiscount = originalRef > 0 && effectivePrice < originalRef
            ? (int)Math.Round((1m - effectivePrice / originalRef) * 100m)
            : p.Discount;

        var activeBrand = p.Brand is not null && !p.Brand.IsDeleted ? p.Brand : null;
        return new ProductDto(
            p.Id,
            p.Title,
            p.Description,
            p.Price,
            p.OldPrice,
            p.Discount,
            p.Stock,
            p.Sold,
            p.Rating,
            p.Reviews,
            p.FreeShipping,
            p.Image,
            ParseJson<string>(p.ImagesJson),
            ParseJson<ColorDto>(p.ColorsJson),
            ParseJson<string>(p.SizesJson),
            ParseJson<SpecDto>(p.SpecsJson),
            p.CategorySlug,
            p.CategoryName,
            p.Slug,
            ParseJson<PriceTierDto>(p.PriceTiersJson),
            slugSet.ToList(),
            catDiscountPct,
            effectivePrice,
            effectiveDiscount,
            p.VideoUrl,
            ParseJson<VariantPriceDto>(p.VariantPricesJson),
            activeBrand?.Id,
            activeBrand?.Name,
            activeBrand?.Slug,
            activeBrand?.LogoUrl,
            activeBrand?.IsActive ?? true,
            p.Sku,
            p.IsHot,
            p.IsFeatured,
            p.IsNew
        );
    }

    public static CategoryDto CategoryToDto(Category c) => new(
        c.Slug,
        c.Name,
        c.Icon,
        ParseJson<string>(c.SizesJson),
        c.DiscountPercent,
        c.DiscountActive,
        c.Id,
        c.ParentId,
        c.Description,
        c.DisplayOrder,
        c.ImageUrl
    );

    private static List<T> ParseJson<T>(string? json) where T : class
    {
        if (string.IsNullOrWhiteSpace(json)) return [];

        try
        {
            return JsonSerializer.Deserialize<List<T>>(json, _opts) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }
}
