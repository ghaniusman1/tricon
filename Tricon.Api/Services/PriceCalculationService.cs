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
    public static decimal GetEffectiveUnitPrice(Product product, int qty, decimal categoryDiscountPercent)
    {
        var tierPrice = GetUnitPrice(product, qty);
        if (categoryDiscountPercent <= 0) return tierPrice;
        var clamped = Math.Min(100m, Math.Max(0m, categoryDiscountPercent));
        return Math.Round(tierPrice * (1m - clamped / 100m), 2);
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
