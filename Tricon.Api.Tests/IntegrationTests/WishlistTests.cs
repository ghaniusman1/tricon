using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Tricon.Api.Controllers;
using Tricon.Api.Data;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class WishlistTests : SqliteTestBase
{
    private WishlistController CreateController(string userId, string role = "Customer")
    {
        var controller = new WishlistController(Db);
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, userId),
            new Claim(ClaimTypes.Name, "Test User"),
            new Claim(ClaimTypes.Role, role),
        };
        var identity = new ClaimsIdentity(claims, "TestAuth");
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
        return controller;
    }

    private async Task<(AppUser user, Product product)> SeedAsync()
    {
        var user = new AppUser { Id = "u1", UserName = "alice@tricon.test", Email = "alice@tricon.test", FullName = "Alice", EmailConfirmed = true };
        var product = new Product
        {
            Title = "Widget",
            Slug = "widget", CategorySlug = "x", CategoryName = "X",
            Price = 10m, Stock = 5, Image = "img.jpg", ColorsJson = "[]", SizesJson = "[]"
        };
        Db.Users.Add(user);
        Db.Products.Add(product);
        await Db.SaveChangesAsync();
        return (user, product);
    }

    [Fact]
    public async Task Add_item_then_get_returns_product_details()
    {
        var (user, product) = await SeedAsync();
        var ctrl = CreateController(user.Id);

        var add = Assert.IsType<CreatedAtActionResult>(await ctrl.Add(product.Id));
        var ok = Assert.IsType<OkObjectResult>(await ctrl.Get());
        var list = Assert.IsAssignableFrom<IEnumerable<object>>(ok.Value);
        var item = Assert.Single(list);
        var d = item.GetType().GetProperty("product")!.GetValue(item)!;
        Assert.Equal(product.Id, d.GetType().GetProperty("Id")!.GetValue(d));
    }

    [Fact]
    public async Task Duplicate_add_is_rejected_with_conflict()
    {
        var (user, product) = await SeedAsync();
        var ctrl = CreateController(user.Id);
        Assert.True(await ctrl.Add(product.Id) is CreatedAtActionResult);
        var dup = await ctrl.Add(product.Id);
        var co = Assert.IsType<ConflictObjectResult>(dup);
        Assert.Equal(409, co.StatusCode);
    }

    [Fact]
    public async Task Remove_item_then_check_shows_not_saved()
    {
        var (user, product) = await SeedAsync();
        var ctrl = CreateController(user.Id);
        await ctrl.Add(product.Id);
        var removed = Assert.IsType<NoContentResult>(await ctrl.Remove(product.Id));
        var check = Assert.IsType<OkObjectResult>(await ctrl.Check(product.Id));
        var v = check.Value.GetType().GetProperty("inWishlist")!.GetValue(check.Value);
        Assert.False((bool)v!);
    }

    [Fact]
    public async Task Remove_unknown_product_returns_not_found()
    {
        var (user, product) = await SeedAsync();
        var ctrl = CreateController(user.Id);
        var r = await ctrl.Remove(product.Id);
        var nfo = Assert.IsType<NotFoundObjectResult>(r);
        Assert.Equal(404, nfo.StatusCode);
    }

    [Fact]
    public async Task Invalid_product_add_returns_not_found()
    {
        var (user, _) = await SeedAsync();
        var ctrl = CreateController(user.Id);
        var r = await ctrl.Add(999999);
        var nfo = Assert.IsType<NotFoundObjectResult>(r);
        Assert.Equal(404, nfo.StatusCode);
    }

    [Fact]
    public async Task Unauthorized_when_no_user_claim()
    {
        var (_, product) = await SeedAsync();
        var ctrl = new WishlistController(Db);
        ctrl.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity()) } };
        var r = Assert.IsType<UnauthorizedResult>(await ctrl.Add(product.Id));
    }

    [Fact]
    public async Task Customer_isolation_does_not_see_other_users_items()
    {
        var (userA, product) = await SeedAsync();
        var userB = new AppUser { Id = "u2", UserName = "bob@tricon.test", Email = "bob@tricon.test", FullName = "Bob", EmailConfirmed = true };
        Db.Users.Add(userB);
        await Db.SaveChangesAsync();

        var ctrlA = CreateController(userA.Id);
        await ctrlA.Add(product.Id);

        var ctrlB = CreateController(userB.Id);
        var ok = Assert.IsType<OkObjectResult>(await ctrlB.Get());
        var list = Assert.IsAssignableFrom<IEnumerable<object>>(ok.Value);
        Assert.Empty(list);
    }

    [Fact]
    public async Task Check_endpoint_reports_saved_state()
    {
        var (user, product) = await SeedAsync();
        var ctrl = CreateController(user.Id);

        var before = Assert.IsType<OkObjectResult>(await ctrl.Check(product.Id));
        Assert.False((bool)before.Value.GetType().GetProperty("inWishlist")!.GetValue(before.Value)!);

        await ctrl.Add(product.Id);

        var after = Assert.IsType<OkObjectResult>(await ctrl.Check(product.Id));
        Assert.True((bool)after.Value.GetType().GetProperty("inWishlist")!.GetValue(after.Value)!);
    }

    [Fact]
    public async Task Admin_user_still_limited_to_own_wishlist()
    {
        var (user, product) = await SeedAsync();
        var ctrl = CreateController(user.Id, "Admin");
        await ctrl.Add(product.Id);
        var ok = Assert.IsType<OkObjectResult>(await ctrl.Get());
        var list = Assert.IsAssignableFrom<IEnumerable<object>>(ok.Value);
        Assert.Single(list);
    }
}
