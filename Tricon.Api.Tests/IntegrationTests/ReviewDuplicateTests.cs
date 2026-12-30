using Microsoft.EntityFrameworkCore;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class ReviewDuplicateTests : SqliteTestBase
{
    [Fact]
    public async Task Duplicate_review_from_same_user_for_same_product_can_be_detected()
    {
        var product = await SeedProductAsync("Widget", "widget", 10m, 10);
        var userId = "user-123";

        var existingReview = new ProductReview
        {
            ProductId = product.Id,
            UserId = userId,
            DisplayName = "Tester",
            Rating = 5,
            Body = "Great product!",
            CreatedAt = DateTime.UtcNow,
        };
        Db.ProductReviews.Add(existingReview);
        await Db.SaveChangesAsync();

        var duplicate = await Db.ProductReviews
            .FirstOrDefaultAsync(r => r.ProductId == product.Id && r.UserId == userId);

        Assert.NotNull(duplicate);
    }

    [Fact]
    public async Task Different_users_can_review_same_product()
    {
        var product = await SeedProductAsync("Widget", "widget", 10m, 10);

        var review1 = new ProductReview
        {
            ProductId = product.Id,
            UserId = "user-1",
            DisplayName = "Alice",
            Rating = 5,
            Body = "Great!",
            CreatedAt = DateTime.UtcNow,
        };
        var review2 = new ProductReview
        {
            ProductId = product.Id,
            UserId = "user-2",
            DisplayName = "Bob",
            Rating = 4,
            Body = "Good.",
            CreatedAt = DateTime.UtcNow,
        };

        Db.ProductReviews.AddRange(review1, review2);
        await Db.SaveChangesAsync();

        var count = await Db.ProductReviews.CountAsync(r => r.ProductId == product.Id);
        Assert.Equal(2, count);
    }

    [Fact]
    public async Task Same_user_can_review_different_products()
    {
        var product1 = await SeedProductAsync("Widget A", "widget-a", 10m, 10);
        var product2 = await SeedProductAsync("Widget B", "widget-b", 20m, 10);
        var userId = "user-1";

        var review1 = new ProductReview
        {
            ProductId = product1.Id,
            UserId = userId,
            DisplayName = "Alice",
            Rating = 5,
            Body = "Great A!",
            CreatedAt = DateTime.UtcNow,
        };
        var review2 = new ProductReview
        {
            ProductId = product2.Id,
            UserId = userId,
            DisplayName = "Alice",
            Rating = 4,
            Body = "Good B.",
            CreatedAt = DateTime.UtcNow,
        };

        Db.ProductReviews.AddRange(review1, review2);
        await Db.SaveChangesAsync();

        var count = await Db.ProductReviews.CountAsync(r => r.UserId == userId);
        Assert.Equal(2, count);
    }
}
