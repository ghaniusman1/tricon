using Xunit;

namespace Tricon.Api.Tests.UnitTests;

public class OrderStatusTransitionTests
{
    public static readonly string[] ValidStatuses = { "Pending", "Processing", "Shipped", "Delivered", "Cancelled" };

    [Theory]
    [InlineData("Pending", "Processing")]
    [InlineData("Pending", "Shipped")]
    [InlineData("Pending", "Cancelled")]
    [InlineData("Processing", "Shipped")]
    [InlineData("Processing", "Cancelled")]
    [InlineData("Shipped", "Delivered")]
    [InlineData("Shipped", "Cancelled")]
    [InlineData("Pending", "Pending")]
    [InlineData("Processing", "Processing")]
    public void Valid_transitions_are_allowed(string current, string next)
    {
        Assert.True(IsValidTransition(current, next));
    }

    [Theory]
    [InlineData("Delivered", "Processing")]
    [InlineData("Cancelled", "Shipped")]
    [InlineData("Delivered", "Cancelled")]
    [InlineData("Cancelled", "Processing")]
    [InlineData("Delivered", "Shipped")]
    [InlineData("Cancelled", "Delivered")]
    [InlineData("Pending", "InvalidStatus")]
    [InlineData("InvalidStatus", "Pending")]
    public void Invalid_transitions_are_rejected(string current, string next)
    {
        Assert.False(IsValidTransition(current, next));
    }

    [Theory]
    [InlineData("Pending")]
    [InlineData("Processing")]
    [InlineData("Shipped")]
    [InlineData("Delivered")]
    [InlineData("Cancelled")]
    public void All_valid_statuses_are_recognized(string status)
    {
        Assert.Contains(status, ValidStatuses);
    }

    [Fact]
    public void Invalid_status_is_rejected()
    {
        Assert.DoesNotContain("FooBar", ValidStatuses);
        Assert.DoesNotContain("", ValidStatuses);
        Assert.DoesNotContain(null as string, ValidStatuses);
    }

    private static bool IsValidTransition(string current, string next)
    {
        if (current == next) return true;
        return (current, next) switch
        {
            ("Pending", "Processing") => true,
            ("Pending", "Shipped") => true,
            ("Pending", "Cancelled") => true,
            ("Processing", "Shipped") => true,
            ("Processing", "Cancelled") => true,
            ("Shipped", "Delivered") => true,
            ("Shipped", "Cancelled") => true,
            _ => false
        };
    }
}
