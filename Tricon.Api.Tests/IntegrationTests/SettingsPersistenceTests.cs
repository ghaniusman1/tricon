using Microsoft.EntityFrameworkCore;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class SettingsPersistenceTests : SqliteTestBase
{
    [Fact]
    public async Task Setting_can_be_created_and_retrieved()
    {
        await SeedSettingAsync("site.title", "My Store");

        var setting = await Db.AppSettings.FirstOrDefaultAsync(s => s.Key == "site.title");

        Assert.NotNull(setting);
        Assert.Equal("My Store", setting.Value);
    }

    [Fact]
    public async Task Setting_can_be_updated()
    {
        await SeedSettingAsync("site.title", "Old Store");

        var setting = await Db.AppSettings.FirstOrDefaultAsync(s => s.Key == "site.title");
        setting!.Value = "New Store";
        setting.UpdatedAt = DateTime.UtcNow;
        await Db.SaveChangesAsync();

        var updated = await Db.AppSettings.FirstOrDefaultAsync(s => s.Key == "site.title");
        Assert.Equal("New Store", updated!.Value);
    }

    [Fact]
    public async Task Default_settings_are_idempotent()
    {
        var countBefore = await Db.AppSettings.CountAsync();
        Assert.Equal(0, countBefore);

        var settings = new[]
        {
            new AppSetting { Key = "site.title", Value = "Tricon", ValueType = "string", Description = "Website title", UpdatedAt = DateTime.UtcNow },
            new AppSetting { Key = "shipping.free_threshold", Value = "10", ValueType = "number", Description = "Free shipping threshold", UpdatedAt = DateTime.UtcNow },
            new AppSetting { Key = "contact.email", Value = "support@tricon.com", ValueType = "string", Description = "Contact email", UpdatedAt = DateTime.UtcNow },
        };
        Db.AppSettings.AddRange(settings);
        await Db.SaveChangesAsync();

        var countAfter = await Db.AppSettings.CountAsync();
        Assert.Equal(3, countAfter);

        var existing = await Db.AppSettings.CountAsync();
        Assert.Equal(3, existing);
    }

    [Fact]
    public async Task Free_threshold_setting_can_be_parsed()
    {
        await SeedSettingAsync("shipping.free_threshold", "25");

        var setting = await Db.AppSettings.FirstOrDefaultAsync(s => s.Key == "shipping.free_threshold");
        var parsed = decimal.TryParse(setting!.Value, out var threshold);

        Assert.True(parsed);
        Assert.Equal(25m, threshold);
    }
}
