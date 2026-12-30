using Microsoft.AspNetCore.Mvc;
using Tricon.Api.Controllers;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class AdminOrderStatusTests : SqliteTestBase
{
    private async Task<Order> SeedPendingOrderAsync(AppUser admin)
    {
        var product = new Product
        {
            Title = "Transition Product",
            Description = "Test",
            Price = 10m,
            OldPrice = 20m,
            Discount = 50,
            Stock = 10,
            Sold = 0,
            Rating = 0,
            Reviews = 0,
            FreeShipping = false,
            Image = "https://example.com/img.jpg",
            ColorsJson = "[]",
            SizesJson = "[]",
            CategorySlug = "test-category",
            CategoryName = "Test Category",
            Slug = "transition-product",
            PriceTiersJson = "",
        };
        Db.Products.Add(product);
        await Db.SaveChangesAsync();

        var order = new Order
        {
            UserId = admin.Id,
            CustomerName = "Admin",
            CustomerEmail = "admin@test",
            ShippingAddress = "1 Test St",
            PaymentMethod = "cod",
            PaymentStatus = "Pending",
            Status = "Pending",
            Total = 10m,
            Items = new List<OrderItem>
            {
                new() { ProductId = product.Id, Qty = 1, UnitPrice = 10m },
            },
        };
        Db.Orders.Add(order);
        await Db.SaveChangesAsync();
        return order;
    }

    [Fact]
    public async Task Pending_order_can_transition_to_Shipped()
    {
        var (controller, admin) = await CreateAdminControllerAsync();
        var order = await SeedPendingOrderAsync(admin);

        var result = await controller.SetOrderStatus(order.Id, new SetStatusRequest("Shipped"));

        Assert.IsType<OkObjectResult>(result);
        var updated = await Db.Orders.FindAsync(order.Id);
        Assert.Equal("Shipped", updated!.Status);
    }

    [Fact]
    public async Task Shipped_order_cannot_transition_back_to_Pending()
    {
        var (controller, admin) = await CreateAdminControllerAsync();
        var order = await SeedPendingOrderAsync(admin);
        await controller.SetOrderStatus(order.Id, new SetStatusRequest("Shipped"));

        var result = await controller.SetOrderStatus(order.Id, new SetStatusRequest("Pending"));

        Assert.IsType<BadRequestObjectResult>(result);
        var updated = await Db.Orders.FindAsync(order.Id);
        Assert.Equal("Shipped", updated!.Status);
    }
}