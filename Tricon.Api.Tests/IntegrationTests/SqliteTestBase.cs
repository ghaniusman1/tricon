using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Tricon.Api.Controllers;
using Tricon.Api.Data;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Tests.IntegrationTests;

public class SqliteTestBase : IDisposable
{
    protected readonly AppDbContext Db;

    private readonly SqliteConnection _connection;
    public SqliteTestBase()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(_connection)
            .Options;

        Db = new AppDbContext(options);
        Db.Database.EnsureCreated();
    }

    protected OrdersController CreateOrdersController(string? userId = null)
    {
        var audit = new AuditService(Db, new HttpContextAccessor());
        var email = new Mock<IEmailService>().Object;
        var config = new ConfigurationBuilder().Build();
        var controller = new OrdersController(Db, audit, email, config);
        var claims = new List<Claim>();
        if (!string.IsNullOrEmpty(userId))
        {
            claims.Add(new Claim(ClaimTypes.NameIdentifier, userId));
            claims.Add(new Claim(ClaimTypes.Name, "Test User"));
            claims.Add(new Claim(ClaimTypes.Role, "Customer"));
        }
        var identity = new ClaimsIdentity(claims, claims.Count > 0 ? "TestAuth" : null);
        var principal = new ClaimsPrincipal(identity);
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = principal }
        };
        return controller;
    }

    protected async Task<(AdminController Controller, AppUser Admin)> CreateAdminControllerAsync()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(Db);
        services.AddIdentity<AppUser, IdentityRole>(o =>
        {
            o.Password.RequiredLength = 6;
            o.User.RequireUniqueEmail = true;
        })
        .AddEntityFrameworkStores<AppDbContext>()
        .AddDefaultTokenProviders();

        var env = new Mock<IWebHostEnvironment>();
        env.SetupGet(e => e.ContentRootPath).Returns(Directory.GetCurrentDirectory());

        services.AddSingleton<IImageStorageService>(sp => new FileSystemImageStorageService(
            sp.GetRequiredService<IOptions<ImageStorageOptions>>(),
            env.Object,
            NullLogger<FileSystemImageStorageService>.Instance));

        var provider = services.BuildServiceProvider();
        var userManager = provider.GetRequiredService<UserManager<AppUser>>();
        var roleManager = provider.GetRequiredService<RoleManager<IdentityRole>>();

        if (!await roleManager.RoleExistsAsync("Admin"))
            Assert.True((await roleManager.CreateAsync(new IdentityRole("Admin"))).Succeeded);

        var admin = new AppUser
        {
            UserName = "admin@test",
            Email = "admin@test",
            FullName = "Admin",
            EmailConfirmed = true,
        };
        var create = await userManager.CreateAsync(admin, "Admin23!");
        Assert.True(create.Succeeded, string.Join("; ", create.Errors.Select(e => e.Description)));
        Assert.True((await userManager.AddToRoleAsync(admin, "Admin")).Succeeded);

        var audit = new AuditService(Db, new HttpContextAccessor());
        var email = new Mock<IEmailService>().Object;
        var config = new ConfigurationBuilder().Build();
        return (new AdminController(Db, userManager, roleManager, provider.GetRequiredService<IImageStorageService>(), email, config, audit), admin);
    }

    protected async Task<AppUser> SeedUserAsync(string id, string email)
    {
        var user = new AppUser
        {
            Id = id,
            UserName = email,
            Email = email,
            FullName = "Test User",
            EmailConfirmed = true,
        };
        Db.Users.Add(user);
        await Db.SaveChangesAsync();
        return user;
    }

    protected async Task<Product> SeedProductAsync(string title, string slug, decimal price, int stock)
    {
        var product = new Product
        {
            Title = title,
            Description = "Test product",
            Price = price,
            OldPrice = price * 2,
            Discount = 50,
            Stock = stock,
            Sold = 0,
            Rating = 0,
            Reviews = 0,
            FreeShipping = false,
            Image = "https://example.com/img.jpg",
            ColorsJson = "[]",
            SizesJson = "[]",
            CategorySlug = "test-category",
            CategoryName = "Test Category",
            Slug = slug,
        };
        Db.Products.Add(product);
        await Db.SaveChangesAsync();
        return product;
    }

    protected async Task<Coupon> SeedCouponAsync(string code, bool isActive = true, DateTime? expiresAt = null, int? usageLimit = null, int usageCount = 0, decimal minOrder = 0m, decimal discount = 10m, bool isPercentage = true)
    {
        var coupon = new Coupon
        {
            Code = code,
            Label = $"Test {code}",
            MinOrderAmount = minOrder,
            DiscountAmount = discount,
            IsPercentage = isPercentage,
            IsActive = isActive,
            ValidFrom = null,
            ExpiresAt = expiresAt,
            UsageLimit = usageLimit,
            UsageCount = usageCount,
        };
        Db.Coupons.Add(coupon);
        await Db.SaveChangesAsync();
        return coupon;
    }

    protected async Task<AppSetting> SeedSettingAsync(string key, string value)
    {
        var setting = new AppSetting { Key = key, Value = value, ValueType = "string", Description = "Test", UpdatedAt = DateTime.UtcNow };
        Db.AppSettings.Add(setting);
        await Db.SaveChangesAsync();
        return setting;
    }

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}
