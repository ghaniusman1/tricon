using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.UnitTests;

public class CouponValidationTests
{
    [Fact]
    public void Active_coupon_without_expiry_is_valid()
    {
        var coupon = new Coupon { Code = "SAVE10", IsActive = true, ExpiresAt = null, UsageLimit = null, UsageCount = 0 };
        var now = DateTime.UtcNow;

        var isExpired = coupon.ExpiresAt.HasValue && now > coupon.ExpiresAt.Value;
        var isLimitReached = coupon.UsageLimit.HasValue && coupon.UsageCount >= coupon.UsageLimit.Value;

        Assert.True(coupon.IsActive);
        Assert.False(isExpired);
        Assert.False(isLimitReached);
    }

    [Fact]
    public void Expired_coupon_is_invalid()
    {
        var coupon = new Coupon { Code = "EXPIRED", IsActive = true, ExpiresAt = DateTime.UtcNow.AddDays(-1), UsageLimit = null, UsageCount = 0 };
        var now = DateTime.UtcNow;

        var isExpired = coupon.ExpiresAt.HasValue && now > coupon.ExpiresAt.Value;
        Assert.True(isExpired);
    }

    [Fact]
    public void Not_yet_active_coupon_is_invalid()
    {
        var coupon = new Coupon { Code = "FUTURE", IsActive = true, ValidFrom = DateTime.UtcNow.AddDays(1), ExpiresAt = null, UsageLimit = null, UsageCount = 0 };
        var now = DateTime.UtcNow;

        var isNotYetActive = coupon.ValidFrom.HasValue && now < coupon.ValidFrom.Value;
        Assert.True(isNotYetActive);
    }

    [Fact]
    public void Usage_limit_exhausted_is_invalid()
    {
        var coupon = new Coupon { Code = "LIMITED", IsActive = true, ExpiresAt = null, UsageLimit = 5, UsageCount = 5 };
        var isLimitReached = coupon.UsageLimit.HasValue && coupon.UsageCount >= coupon.UsageLimit.Value;
        Assert.True(isLimitReached);
    }

    [Fact]
    public void Usage_count_below_limit_is_valid()
    {
        var coupon = new Coupon { Code = "LIMITED", IsActive = true, ExpiresAt = null, UsageLimit = 5, UsageCount = 3 };
        var isLimitReached = coupon.UsageLimit.HasValue && coupon.UsageCount >= coupon.UsageLimit.Value;
        Assert.False(isLimitReached);
    }

    [Fact]
    public void Percentage_discount_calculation()
    {
        decimal subtotal = 100m;
        var coupon = new Coupon { IsPercentage = true, DiscountAmount = 20 };
        var discount = coupon.IsPercentage ? subtotal * (coupon.DiscountAmount / 100m) : coupon.DiscountAmount;
        discount = Math.Min(discount, subtotal);
        Assert.Equal(20m, discount);
    }

    [Fact]
    public void Flat_discount_calculation()
    {
        decimal subtotal = 100m;
        var coupon = new Coupon { IsPercentage = false, DiscountAmount = 15 };
        var discount = coupon.IsPercentage ? subtotal * (coupon.DiscountAmount / 100m) : coupon.DiscountAmount;
        discount = Math.Min(discount, subtotal);
        Assert.Equal(15m, discount);
    }
}
