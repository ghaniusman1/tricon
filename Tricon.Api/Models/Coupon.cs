using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class Coupon
{
    public int Id { get; set; }

    [Required, MaxLength(50)]
    public string Code { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string Label { get; set; } = string.Empty;

    public decimal MinOrderAmount { get; set; }

    public decimal DiscountAmount { get; set; }

    /// <summary>When true, DiscountAmount is a percentage (0-100); when false it is a flat dollar value.</summary>
    public bool IsPercentage { get; set; }

    public bool IsActive { get; set; } = true;

    /// <summary>Optional UTC date/time when the coupon becomes valid.</summary>
    public DateTime? ValidFrom { get; set; }

    /// <summary>Optional UTC date/time when the coupon expires.</summary>
    public DateTime? ExpiresAt { get; set; }

    /// <summary>Maximum total number of times this coupon can be redeemed (null = unlimited).</summary>
    public int? UsageLimit { get; set; }

    /// <summary>Number of times this coupon has been successfully redeemed.</summary>
    public int UsageCount { get; set; }

    /// <summary>percentage | fixed_cart | fixed_product</summary>
    [MaxLength(30)]
    public string DiscountType { get; set; } = "percentage";

    public decimal? MaxDiscountAmount { get; set; }
    public decimal? MaxSpend { get; set; }
    public int? UsageLimitPerUser { get; set; }
    public bool FreeShipping { get; set; }

    public string ApplicableCategorySlugsJson { get; set; } = "[]";
    public string ApplicableProductIdsJson { get; set; } = "[]";
    public string ExcludedProductIdsJson { get; set; } = "[]";
}
