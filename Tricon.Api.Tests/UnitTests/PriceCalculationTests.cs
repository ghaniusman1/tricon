using System.Globalization;
using Tricon.Api.Models;
using Tricon.Api.Services;
using Xunit;

namespace Tricon.Api.Tests.UnitTests;

public class PriceCalculationTests
{
    private static Product Product(string? priceTiersJson, decimal price = 10m) => new()
    {
        Price = price,
        PriceTiersJson = priceTiersJson!,
    };

    [Theory]
    [InlineData("")]
    [InlineData("[]")]
    [InlineData("not json")]
    [InlineData("{}")]
    public void Missing_or_invalid_tiers_fall_back_to_base_price(string? tiersJson)
    {
        var product = Product(tiersJson);

        Assert.Equal(10m, PriceCalculationService.GetUnitPrice(product, 1));
        Assert.Equal(10m, PriceCalculationService.GetUnitPrice(product, 50));
    }

    [Fact]
    public void Null_tiers_json_falls_back_to_base_price()
    {
        var product = Product(null);

        Assert.Equal(10m, PriceCalculationService.GetUnitPrice(product, 1));
    }

    [Theory]
    [InlineData(2, "10")]
    [InlineData(3, "8")]
    [InlineData(9, "8")]
    [InlineData(10, "7")]
    [InlineData(100, "7")]
    public void Applies_highest_matching_tier(int qty, string expectedUnitPrice)
    {
        var product = Product("[{\"MinQty\":3,\"Price\":8},{\"MinQty\":10,\"Price\":7}]");

        Assert.Equal(decimal.Parse(expectedUnitPrice, CultureInfo.InvariantCulture), PriceCalculationService.GetUnitPrice(product, qty));
    }

    [Theory]
    [InlineData(2, "20")]
    [InlineData(3, "24")]
    [InlineData(10, "70")]
    public void Line_total_uses_tier_price(int qty, string expectedTotal)
    {
        var product = Product("[{\"MinQty\":3,\"Price\":8},{\"MinQty\":10,\"Price\":7}]");

        Assert.Equal(decimal.Parse(expectedTotal, CultureInfo.InvariantCulture), PriceCalculationService.GetLineTotal(product, qty));
    }

    [Fact]
    public void Non_positive_quantity_uses_base_price()
    {
        var product = Product("[{\"MinQty\":3,\"Price\":8}]");

        Assert.Equal(10m, PriceCalculationService.GetUnitPrice(product, 0));
        Assert.Equal(10m, PriceCalculationService.GetUnitPrice(product, -1));
    }
}