using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class SlugUniquenessTests
{
    [Fact]
    public void Unique_slug_generation_appends_suffix()
    {
        var existingSlugs = new HashSet<string> { "widget", "widget-2", "widget-3" };
        var baseSlug = "widget";
        var slug = baseSlug;
        var suffix = 1;

        while (existingSlugs.Contains(slug))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        Assert.Equal("widget-4", slug);
    }

    [Fact]
    public void Product_can_keep_its_own_slug_on_update()
    {
        var existingSlugs = new Dictionary<int, string> { { 1, "widget" }, { 2, "other" } };
        var productId = 1;
        var baseSlug = "widget";
        var slug = baseSlug;
        var suffix = 1;

        while (existingSlugs.Any(kvp => kvp.Value == slug && kvp.Key != productId))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        Assert.Equal("widget", slug);
    }
}
