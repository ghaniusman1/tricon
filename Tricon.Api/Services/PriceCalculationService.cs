using System.Text.Json;
using Tricon.Api.DTOs;
using Tricon.Api.Models;

namespace Tricon.Api.Services;

public static class PriceCalculationService
{
    private static readonly JsonSerializerOptions _opts =
        new() { PropertyNameCaseInsensitive = true };

    /// <summary>
    /// Returns the unit price for a given quantity, applying the best matching tier.
    /// Tiers are sorted by MinQty ascending. Falls back to base Price when no tier matches.
    /// </summary>
    public static decimal GetUnitPrice(Product product, int qty)
    {
        if (qty <= 0) return product.Price;

        var tiers = ParseTiers(product.PriceTiersJson);
        if (tiers.Count == 0) return product.Price;

        // Find the highest tier whose MinQty <= qty
        decimal bestPrice = product.Price;
        foreach (var tier in tiers.OrderBy(t => t.MinQty))
        {
            if (qty >= tier.MinQty)
                bestPrice = tier.Price;
            else
                break;
        }
        return bestPrice;
    }

    /// <summary>
    /// Returns the effective unit price for a given quantity, applying the best matching tier
    /// and any active category percentage discount.
    /// </summary>
    public static decimal GetEffectiveUnitPrice(Product product, int qty, decimal categoryDiscountPercent) =>
        GetEffectiveUnitPrice(product, qty, categoryDiscountPercent, null, null);

    public static decimal GetEffectiveUnitPrice(Product product, int qty, decimal categoryDiscountPercent, string? size, string? color)
    {
        var baseUnit = ResolveVariantBasePrice(product, size, color);
        var tiers = ParseTiers(product.PriceTiersJson);
        decimal unitPrice = baseUnit;
        if (qty > 0 && tiers.Count > 0)
        {
            foreach (var tier in tiers.OrderBy(t => t.MinQty))
            {
                if (qty >= tier.MinQty)
                    unitPrice = tier.Price;
                else
                    break;
            }
        }
        if (categoryDiscountPercent <= 0) return unitPrice;
        var clamped = Math.Min(100m, Math.Max(0m, categoryDiscountPercent));
        return Math.Round(unitPrice * (1m - clamped / 100m), 2);
    }

    /// <summary>
    /// Returns the highest active category discount percentage (0-100) for a product.
    /// </summary>
    public static decimal GetBestCategoryDiscount(IEnumerable<Category> categories)
    {
        return categories
            .Where(c => c.DiscountActive && c.DiscountPercent > 0)
            .Select(c => Math.Min(100m, c.DiscountPercent))
            .DefaultIfEmpty(0m)
            .Max();
    }

    /// <summary>
    /// Returns the total line price for a given quantity, applying tiered pricing.
    /// </summary>
    public static decimal GetLineTotal(Product product, int qty) =>
        GetUnitPrice(product, qty) * qty;

    /// <summary>
    /// Resolves the base price for a specific size/color variation, falling back to Product.Price.
    /// Priority: exact (size + color) -> size only -> color only -> base Product.Price.
    /// </summary>
    public static decimal ResolveVariantBasePrice(Product product, string? size, string? color)
    {
        var variants = ParseVariants(product.VariantPricesJson);
        if (variants.Count == 0) return product.Price;

        var s = (size ?? string.Empty).Trim();
        var c = (color ?? string.Empty).Trim();

        if (!string.IsNullOrEmpty(s) && !string.IsNullOrEmpty(c))
        {
            var exact = variants.FirstOrDefault(v =>
                string.Equals(v.Size.Trim(), s, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(v.Color.Trim(), c, StringComparison.OrdinalIgnoreCase) &&
                v.Price > 0);
            if (exact is not null) return exact.Price;
        }

        if (!string.IsNullOrEmpty(s))
        {
            var bySize = variants.FirstOrDefault(v =>
                string.Equals(v.Size.Trim(), s, StringComparison.OrdinalIgnoreCase) &&
                string.IsNullOrWhiteSpace(v.Color) &&
                v.Price > 0);
            if (bySize is not null) return bySize.Price;
        }

        if (!string.IsNullOrEmpty(c))
        {
            var byColor = variants.FirstOrDefault(v =>
                string.IsNullOrWhiteSpace(v.Size) &&
                string.Equals(v.Color.Trim(), c, StringComparison.OrdinalIgnoreCase) &&
                v.Price > 0);
            if (byColor is not null) return byColor.Price;
        }

        return product.Price;
    }

    private static List<VariantPriceDto> ParseVariants(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            return JsonSerializer.Deserialize<List<VariantPriceDto>>(json, _opts) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private static List<PriceTierDto> ParseTiers(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];

        try
        {
            return JsonSerializer.Deserialize<List<PriceTierDto>>(json, _opts) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }
}
