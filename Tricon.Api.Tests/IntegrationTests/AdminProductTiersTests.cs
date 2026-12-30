using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Controllers;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class AdminProductTiersTests : SqliteTestBase
{
    private static ProductWriteRequest Request(string? tiersJson) => new(
        Title: "Tier Product",
        Description: "Test",
        Price: 24.50m,
        OldPrice: 39.90m,
        Discount: 39,
        Stock: 10,
        FreeShipping: false,
        Image: "https://example.com/img.jpg",
        ColorsJson: "[{\"Name\":\"Black\",\"Hex\":\"#000000\"}]",
        SizesJson: "[\"M\"]",
        CategorySlug: "test-category",
        PriceTiersJson: tiersJson
    );

    private Product SeedProduct(string tiersJson)
    {
        var product = new Product
        {
            Title = "Tier Product",
            Description = "Test",
            Price = 24.50m,
            OldPrice = 39.90m,
            Discount = 39,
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
            Slug = "tier-product",
            PriceTiersJson = tiersJson,
        };
        Db.Products.Add(product);
        return product;
    }

    private static List<(int MinQty, decimal Price)> ParseTiers(string json)
    {
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        var tiers = JsonSerializer.Deserialize<List<PriceTierDto>>(json, options) ?? [];
        return tiers.Select(t => (t.MinQty, t.Price)).ToList();
    }

    [Fact]
    public async Task Create_with_null_tiers_stores_empty_array()
    {
        var (controller, _) = await CreateAdminControllerAsync();

        await controller.CreateProduct(Request(null));

        var product = await Db.Products.OrderByDescending(p => p.Id).FirstAsync();
        Assert.Empty(ParseTiers(product.PriceTiersJson));
    }

    [Fact]
    public async Task Create_with_tiers_stores_them()
    {
        var (controller, _) = await CreateAdminControllerAsync();

        await controller.CreateProduct(Request("[{\"MinQty\":3,\"Price\":22},{\"MinQty\":10,\"Price\":20}]"));

        var product = await Db.Products.OrderByDescending(p => p.Id).FirstAsync();
        Assert.Equal(
            new[] { (3, 22m), (10, 20m) },
            ParseTiers(product.PriceTiersJson));
    }

    [Fact]
    public async Task Update_with_null_tiers_preserves_existing_tiers()
    {
        var (controller, _) = await CreateAdminControllerAsync();
        var product = SeedProduct("[{\"MinQty\":3,\"Price\":22}]");
        await Db.SaveChangesAsync();

        var result = await controller.UpdateProduct(product.Id, Request(null));

        Assert.IsType<NoContentResult>(result);
        var updated = await Db.Products.FindAsync(product.Id);
        Assert.Equal(new[] { (3, 22m) }, ParseTiers(updated!.PriceTiersJson));
    }

    [Fact]
    public async Task Update_with_empty_array_clears_tiers()
    {
        var (controller, _) = await CreateAdminControllerAsync();
        var product = SeedProduct("[{\"MinQty\":3,\"Price\":22}]");
        await Db.SaveChangesAsync();

        var result = await controller.UpdateProduct(product.Id, Request("[]"));

        Assert.IsType<NoContentResult>(result);
        var updated = await Db.Products.FindAsync(product.Id);
        Assert.Empty(ParseTiers(updated!.PriceTiersJson));
    }

    [Fact]
    public async Task Update_with_tiers_replaces_existing_tiers()
    {
        var (controller, _) = await CreateAdminControllerAsync();
        var product = SeedProduct("[{\"MinQty\":2,\"Price\":23}]");
        await Db.SaveChangesAsync();

        var result = await controller.UpdateProduct(
            product.Id,
            Request("[{\"MinQty\":5,\"Price\":21},{\"MinQty\":10,\"Price\":20}]"));

        Assert.IsType<NoContentResult>(result);
        var updated = await Db.Products.FindAsync(product.Id);
        Assert.Equal(
            new[] { (5, 21m), (10, 20m) },
            ParseTiers(updated!.PriceTiersJson));
    }
}