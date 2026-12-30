using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.DTOs;
using Tricon.Api.Models;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/coupons")]
public class CouponsController(AppDbContext db) : ControllerBase
{
    // GET /api/coupons
    [HttpGet]
    public async Task<IActionResult> GetCoupons()
    {
        var coupons = await db.Coupons
            .Where(c => c.IsActive)
            .Select(c => new CouponDto(c.Code, c.Label, c.MinOrderAmount, c.FreeShipping))
            .ToListAsync();

        return Ok(coupons);
    }

    // POST /api/coupons/apply
    [HttpPost("apply")]
    public async Task<IActionResult> Apply(ApplyCouponRequest req)
    {
        var coupon = await db.Coupons
            .FirstOrDefaultAsync(c =>
                c.Code.ToUpper() == req.Code.ToUpper() && c.IsActive);

        if (coupon is null)
            return BadRequest(new { message = "Coupon code not found." });

        var now = DateTime.UtcNow;

        if (coupon.ValidFrom.HasValue && now < coupon.ValidFrom.Value)
            return BadRequest(new { message = "This coupon is not yet active." });

        if (coupon.ExpiresAt.HasValue && now > coupon.ExpiresAt.Value)
            return BadRequest(new { message = "This coupon has expired." });

        if (coupon.UsageLimit.HasValue && coupon.UsageCount >= coupon.UsageLimit.Value)
            return BadRequest(new { message = "This coupon usage limit has been reached." });

        if (req.Subtotal < coupon.MinOrderAmount)
            return BadRequest(new
            {
                message = $"Minimum order of ${coupon.MinOrderAmount:F2} required for this coupon."
            });

        if (coupon.MaxSpend.HasValue && req.Subtotal > coupon.MaxSpend.Value)
            return BadRequest(new
            {
                message = $"Maximum order of ${coupon.MaxSpend.Value:F2} exceeded for this coupon."
            });

        var (eligibleSubtotal, eligibleQty, err) = await ComputeEligibleAsync(db, coupon, req.Items, req.Subtotal);
        if (err is not null)
            return BadRequest(new { message = err });

        var discount = ComputeDiscount(coupon, eligibleSubtotal, eligibleQty);

        return Ok(new ApplyCouponResponse(
            new CouponDto(coupon.Code, coupon.Label, coupon.MinOrderAmount, coupon.FreeShipping),
            Math.Round(discount, 2),
            coupon.FreeShipping));
    }

    public static async Task<(decimal EligibleSubtotal, int EligibleQty, string? Error)> ComputeEligibleAsync(
        AppDbContext db,
        Coupon coupon,
        List<CouponItemInput>? items,
        decimal fallbackSubtotal)
    {
        var appCats = ParseList<string>(coupon.ApplicableCategorySlugsJson);
        var appProds = ParseList<int>(coupon.ApplicableProductIdsJson);
        var exclProds = ParseList<int>(coupon.ExcludedProductIdsJson).ToHashSet();

        if (items is null || items.Count == 0)
        {
            if (appCats.Count > 0 || appProds.Count > 0)
                return (fallbackSubtotal, 1, null);
            return (fallbackSubtotal, 1, null);
        }

        var prodIds = items.Select(i => i.ProductId).Distinct().ToList();
        var products = await db.Products
            .Include(p => p.ProductCategories).ThenInclude(pc => pc.Category)
            .Where(p => prodIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id);

        decimal eligibleSub = 0m;
        int eligibleQty = 0;

        foreach (var line in items)
        {
            if (exclProds.Contains(line.ProductId)) continue;
            if (!products.TryGetValue(line.ProductId, out var p)) continue;

            if (appProds.Count > 0 && !appProds.Contains(line.ProductId)) continue;

            if (appCats.Count > 0)
            {
                var pCats = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                if (!string.IsNullOrWhiteSpace(p.CategorySlug)) pCats.Add(p.CategorySlug);
                foreach (var pc in p.ProductCategories)
                    if (pc.Category is not null) pCats.Add(pc.Category.Slug);

                if (!appCats.Any(c => pCats.Contains(c))) continue;
            }

            var unitPrice = line.UnitPrice > 0 ? line.UnitPrice : p.Price;
            eligibleSub += unitPrice * line.Qty;
            eligibleQty += line.Qty;
        }

        if (eligibleQty == 0)
            return (0m, 0, "This coupon is not valid for the selected products or categories.");

        return (eligibleSub, eligibleQty, null);
    }

    public static decimal ComputeDiscount(Coupon coupon, decimal eligibleSubtotal, int eligibleQty)
    {
        var type = (coupon.DiscountType ?? (coupon.IsPercentage ? "percentage" : "fixed_cart")).ToLowerInvariant();
        decimal discount = type switch
        {
            "percentage" => eligibleSubtotal * (coupon.DiscountAmount / 100m),
            "fixed_product" => coupon.DiscountAmount * Math.Max(1, eligibleQty),
            _ => coupon.DiscountAmount,
        };

        if (coupon.MaxDiscountAmount.HasValue && coupon.MaxDiscountAmount.Value > 0)
            discount = Math.Min(discount, coupon.MaxDiscountAmount.Value);

        return Math.Min(discount, eligibleSubtotal);
    }

    private static List<T> ParseList<T>(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<T>>(json) ?? []; }
        catch { return []; }
    }
}
