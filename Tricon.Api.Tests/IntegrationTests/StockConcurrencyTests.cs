using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Controllers;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class StockConcurrencyTests : SqliteTestBase
{
    [Fact]
    public async Task Two_concurrent_orders_for_last_item_cannot_oversell()
    {
        var product = await SeedProductAsync("Last Item", "last-item", 10m, 1);
        var productId = product.Id;

        var customer = new CustomerInfo("Customer 1", null, "1 Main St", null, null, "a@test.com");
        var payment = new PaymentInfo("cod");
        var items = new List<OrderItemRequest> { new(productId, "", "", 1) };

        var req1 = new PlaceOrderRequest(customer, payment, null, items);
        var req2 = new PlaceOrderRequest(customer, payment, null, items);

        var controller = CreateOrdersController();

        var task1 = controller.PlaceOrder(req1);
        var task2 = controller.PlaceOrder(req2);

        var results = await Task.WhenAll(task1, task2);

        var successCount = results.Count(r => r is OkObjectResult);
        var failureCount = results.Count(r => r is BadRequestObjectResult);

        Assert.Equal(1, successCount);
        Assert.Equal(1, failureCount);

        var updated = await Db.Products.FindAsync(productId);
        Assert.Equal(0, updated!.Stock);
    }

    [Fact]
    public async Task Order_for_more_than_stock_is_rejected()
    {
        var product = await SeedProductAsync("Scarce Item", "scarce-item", 10m, 1);

        var customer = new CustomerInfo("Customer", null, "1 Main St", null, null, "a@test.com");
        var payment = new PaymentInfo("cod");
        var items = new List<OrderItemRequest> { new(product.Id, "", "", 5) };

        var req = new PlaceOrderRequest(customer, payment, null, items);

        var controller = CreateOrdersController();

        var result = await controller.PlaceOrder(req);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        var message = Assert.IsType<string>(badRequest.Value!.GetType().GetProperty("message")!.GetValue(badRequest.Value));
        Assert.Contains("Only 1 units", message);
    }
}
