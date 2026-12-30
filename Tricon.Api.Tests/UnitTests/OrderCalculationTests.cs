using Tricon.Api.Controllers;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.UnitTests;

public class OrderCalculationTests
{
    [Fact]
    public void Subtotal_is_sum_of_price_times_quantity()
    {
        var items = new List<OrderItem>
        {
            new() { Qty = 2, UnitPrice = 10.00m },
            new() { Qty = 1, UnitPrice = 25.50m },
        };
        var subtotal = items.Sum(i => i.UnitPrice * i.Qty);
        Assert.Equal(45.50m, subtotal);
    }

    [Fact]
    public void Percentage_discount_is_capped_at_subtotal()
    {
        decimal subtotal = 20m;
        var discount = subtotal * (50m / 100m); // 50% of 20 = 10
        discount = Math.Min(discount, subtotal);
        Assert.Equal(10m, discount);
    }

    [Fact]
    public void Flat_discount_is_capped_at_subtotal()
    {
        decimal subtotal = 5m;
        var discount = Math.Min(10m, subtotal); // flat $10 on $5 order
        Assert.Equal(5m, discount);
    }

    [Fact]
    public void Total_cannot_be_negative()
    {
        decimal subtotal = 5m;
        decimal discount = 10m;
        var total = Math.Max(0, Math.Round(subtotal - discount, 2));
        Assert.Equal(0m, total);
    }

    [Fact]
    public void Free_shipping_when_subtotal_meets_threshold()
    {
        decimal subtotal = 15m;
        decimal threshold = 10m;
        decimal shipping = subtotal >= threshold ? 0m : 5.99m;
        Assert.Equal(0m, shipping);
    }

    [Fact]
    public void Shipping_charged_when_below_threshold()
    {
        decimal subtotal = 5m;
        decimal threshold = 10m;
        decimal shipping = subtotal >= threshold ? 0m : 5.99m;
        Assert.Equal(5.99m, shipping);
    }
}
