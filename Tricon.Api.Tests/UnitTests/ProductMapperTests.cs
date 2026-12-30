using Tricon.Api.Models;
using Tricon.Api.Services;
using Xunit;

namespace Tricon.Api.Tests.UnitTests;

public class ProductMapperTests
{
    private static Product ProductWithJson(
        string? images, string? colors, string? sizes, string? specs, string? tiers) => new()
    {
        Id = 1,
        Title = "Test Product",
        Description = "Test",
        Price = 10m,
        OldPrice = 20m,
        Discount = 50,
        Stock = 5,
        Sold = 0,
        Rating = 0,
        Reviews = 0,
        FreeShipping = false,
        Image = "https://example.com/img.jpg",
        ImagesJson = images!,
        ColorsJson = colors!,
        SizesJson = sizes!,
        SpecsJson = specs!,
        CategorySlug = "test-category",
        CategoryName = "Test Category",
        Slug = "test-product",
        PriceTiersJson = tiers!,
    };

    [Theory]
    [InlineData("", "[]", "[]", "[]", "[]")]
    [InlineData("", "", "", "", "")]
    [InlineData("not json", "not json", "not json", "not json", "not json")]
    [InlineData("null", "null", "null", "null", "null")]
    public void Empty_or_invalid_json_maps_to_empty_lists(
        string images, string colors, string sizes, string specs, string tiers)
    {
        var dto = ProductMapper.ToDto(ProductWithJson(images, colors, sizes, specs, tiers));

        Assert.Empty(dto.Images);
        Assert.Empty(dto.Colors);
        Assert.Empty(dto.Sizes);
        Assert.Empty(dto.Specs);
        Assert.Empty(dto.PriceTiers);
    }

    [Fact]
    public void Valid_json_is_parsed()
    {
        var dto = ProductMapper.ToDto(ProductWithJson(
            "[\"https://example.com/2.jpg\"]",
            "[{\"Name\":\"Red\",\"Hex\":\"#ff0000\"}]",
            "[\"M\",\"L\"]",
            "[{\"Key\":\"Brand\",\"Value\":\"Tricon\"}]",
            "[{\"MinQty\":3,\"Price\":8}]"));

        Assert.Single(dto.Images);
        Assert.Equal("Red", dto.Colors[0].Name);
        Assert.Equal("#ff0000", dto.Colors[0].Hex);
        Assert.Equal(new[] { "M", "L" }, dto.Sizes);
        Assert.Equal("Tricon", dto.Specs[0].Value);
        Assert.Equal(8m, dto.PriceTiers[0].Price);
    }

    [Fact]
    public void Category_to_dto_handles_empty_sizes()
    {
        var dto = ProductMapper.CategoryToDto(new Category
        {
            Slug = "test-category",
            Name = "Test Category",
            Icon = "",
            SizesJson = "",
        });

        Assert.Empty(dto.Sizes);
    }
}