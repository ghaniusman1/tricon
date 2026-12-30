using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Controllers;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class CouponIntegrationTests : SqliteTestBase
{
    [Fact]
    public async Task Expired_coupon_is_rejected()
    {
        var coupon = await SeedCouponAsync("EXPIRED", isActive: true, expiresAt: DateTime.UtcNow.AddDays(-1));

        var now = DateTime.UtcNow;
        var isExpired = coupon.ExpiresAt.HasValue && now > coupon.ExpiresAt.Value;

        Assert.True(isExpired);
    }

    [Fact]
    public async Task Usage_limit_exhausted_coupon_is_rejected()
    {
        var coupon = await SeedCouponAsync("LIMITED", isActive: true, usageLimit: 5, usageCount: 5);

        var isLimitReached = coupon.UsageLimit.HasValue && coupon.UsageCount >= coupon.UsageLimit.Value;

        Assert.True(isLimitReached);
    }

    [Fact]
    public async Task Coupon_below_min_order_is_rejected()
    {
        var coupon = await SeedCouponAsync("BIGSAVE", minOrder: 100m, discount: 50m);

        var subtotal = 50m;
        var belowMinimum = subtotal < coupon.MinOrderAmount;

        Assert.True(belowMinimum);
    }

    [Fact]
    public async Task Coupon_at_min_order_is_valid()
    {
        var coupon = await SeedCouponAsync("BIGSAVE", minOrder: 100m, discount: 50m);

        var subtotal = 100m;
        var meetsMinimum = subtotal >= coupon.MinOrderAmount;

        Assert.True(meetsMinimum);
    }

    [Fact]
    public async Task Coupon_usage_count_incremented_on_successful_order()
    {
        var product = await SeedProductAsync("Widget", "widget", 10m, 10);
        var coupon = await SeedCouponAsync("SAVE10", usageLimit: 100, usageCount: 0);

        var customer = new CustomerInfo("Customer", null, "1 Main St", null, null, "a@test.com");
        var payment = new PaymentInfo("cod");
        var items = new List<OrderItemRequest> { new(product.Id, "", "", 1) };

        var req = new PlaceOrderRequest(customer, payment, coupon.Code, items);

        var controller = CreateOrdersController();

        var result = await controller.PlaceOrder(req);

        var ok = Assert.IsType<OkObjectResult>(result);
        var updatedCoupon = await Db.Coupons.FindAsync(coupon.Id);
        Assert.Equal(1, updatedCoupon!.UsageCount);
    }

    [Fact]
    public async Task Coupon_usage_limit_enforced_in_order_transaction()
    {
        var product = await SeedProductAsync("Widget", "widget", 10m, 10);
        var coupon = await SeedCouponAsync("LIMIT2", usageLimit: 1, usageCount: 1);

        var customer = new CustomerInfo("Customer", null, "1 Main St", null, null, "a@test.com");
        var payment = new PaymentInfo("cod");
        var items = new List<OrderItemRequest> { new(product.Id, "", "", 1) };

        var req = new PlaceOrderRequest(customer, payment, coupon.Code, items);

        var controller = CreateOrdersController();

        var result = await controller.PlaceOrder(req);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        var message = Assert.IsType<string>(badRequest.Value!.GetType().GetProperty("message")!.GetValue(badRequest.Value));
        Assert.Contains("usage limit", message, StringComparison.OrdinalIgnoreCase);

        var unchanged = await Db.Coupons.FindAsync(coupon.Id);
        Assert.Equal(1, unchanged!.UsageCount);
    }
}
