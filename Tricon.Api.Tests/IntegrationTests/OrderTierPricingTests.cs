using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.DTOs;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class OrderTierPricingTests : SqliteTestBase
{
    [Fact]
    public async Task Order_total_and_line_use_tier_price()
    {
        var product = await SeedProductAsync("Tier Item", "tier-item", 24.50m, 100);
        product.PriceTiersJson = "[{\"MinQty\":3,\"Price\":22},{\"MinQty\":10,\"Price\":20}]";
        await Db.SaveChangesAsync();
        await SeedSettingAsync("shipping.free_threshold", "0");

        var user = await SeedUserAsync("user-1", "customer@test.com");
        var controller = CreateOrdersController(user.Id);

        var req = new PlaceOrderRequest(
            new CustomerInfo("Customer", null, "1 Test St", "Test City", "Pakistan", "customer@test.com"),
            new PaymentInfo("cod"),
            null,
            new List<OrderItemRequest> { new(product.Id, "", "", 10) });

        var result = await controller.PlaceOrder(req);
        Assert.IsType<OkObjectResult>(result);

        var order = await Db.Orders.Include(o => o.Items).OrderByDescending(o => o.Id).FirstAsync();
        Assert.Equal(200m, order.Total);
        Assert.Equal(20m, order.Items.Single().UnitPrice);
    }
}