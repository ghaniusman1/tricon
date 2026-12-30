using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Tricon.Api.Controllers;
using Tricon.Api.Data;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class OrderConfirmationTests : SqliteTestBase
{
    private const string WebhookSecret = "whsec_dummy";

    private string GenerateSignature(string payload, string secret, long? timestamp = null)
    {
        timestamp ??= DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var signedPayload = $"{timestamp}.{payload}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(signedPayload));
        return $"t={timestamp},v1={Convert.ToHexString(hash).ToLowerInvariant()}";
    }

    private IConfiguration CreateConfig()
    {
        var settings = new Dictionary<string, string?>
        {
            ["Stripe:SecretKey"] = "sk_test_dummy",
            ["Stripe:WebhookSecret"] = WebhookSecret,
            ["Frontend:Url"] = "http://localhost:5173",
        };
        return new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
    }

    private PaymentsController CreateWebhookController(string rawBody)
    {
        var signature = GenerateSignature(rawBody, WebhookSecret);
        var controller = new PaymentsController(Db, CreateConfig());
        var httpContext = new DefaultHttpContext();
        httpContext.Request.Body = new MemoryStream(Encoding.UTF8.GetBytes(rawBody));
        httpContext.Request.ContentLength = rawBody.Length;
        httpContext.Request.Headers["Stripe-Signature"] = signature;
        controller.ControllerContext = new ControllerContext { HttpContext = httpContext };
        return controller;
    }

    private string CreateWebhookBody(string eventId, string type, string sessionId, string paymentStatus, string? paymentIntentId = null, int orderId = 1)
    {
        var isCheckout = type.StartsWith("checkout.session.");
        var sessionObj = new
        {
            id = sessionId,
            @object = isCheckout ? "checkout.session" : "payment.intent",
            payment_status = paymentStatus,
            payment_intent = paymentIntentId,
            metadata = new { order_id = orderId.ToString() },
        };
        var evt = new
        {
            id = eventId,
            type = type,
            api_version = "2025-01-27.acacia",
            created = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
            livemode = false,
            pending_webhooks = "1",
            request = new { id = "req_test", idempotency_key = (string?)null },
            data = new { @object = sessionObj },
        };
        return JsonSerializer.Serialize(evt);
    }

    private async Task<Order> CreateOrderAsync(string userId, Product product, string paymentMethod, string? couponCode = null, int qty = 1, string size = "M", string color = "Red")
    {
        if (!await Db.Users.AnyAsync(u => u.Id == userId))
            await SeedUserAsync(userId, $"{userId}@test.com");

        var customer = new CustomerInfo("Order Customer", null, "1 Test St", "Test City", "Pakistan", "customer@test.com");
        var items = new List<OrderItemRequest> { new(product.Id, size, color, qty) };
        var controller = CreateOrdersController(userId);
        var result = await controller.PlaceOrder(new PlaceOrderRequest(customer, new PaymentInfo(paymentMethod), couponCode, items));
        var ok = Assert.IsType<OkObjectResult>(result);
        var response = Assert.IsType<OrderResponse>(ok.Value);
        var order = await Db.Orders.FindAsync(response.Id);
        Assert.NotNull(order);
        return order!;
    }

    private async Task<OrderDetailResponse> GetOrderAs(string userId, int orderId)
    {
        var result = await CreateOrdersController(userId).GetOrder(orderId);
        var ok = Assert.IsType<OkObjectResult>(result);
        return Assert.IsType<OrderDetailResponse>(ok.Value);
    }

    // TASK 4: COD order confirmation
    [Fact]
    public async Task Cod_order_confirmation_returns_line_items_and_totals()
    {
        await SeedSettingAsync("shipping.free_threshold", "100");
        var product = await SeedProductAsync("COD Tee", "cod-tee", 20m, 10);
        var order = await CreateOrderAsync("user-a", product, "cod", qty: 2);

        var detail = await GetOrderAs("user-a", order.Id);

        Assert.Equal("cod", detail.PaymentMethod);
        Assert.Equal("Pending", detail.PaymentStatus); // cash on delivery
        Assert.Equal("Pending", detail.Status);
        Assert.Single(detail.Items);
        var item = detail.Items[0];
        Assert.Equal(product.Id, item.ProductId);
        Assert.Equal("COD Tee", item.Title);
        Assert.Equal("M", item.Size);
        Assert.Equal("Red", item.Color);
        Assert.Equal(2, item.Qty);
        Assert.Equal(20m, item.UnitPrice);
        Assert.Equal(40m, item.Subtotal);
        Assert.Equal(40m, detail.Subtotal);
        Assert.Equal(0m, detail.Discount);
        Assert.Equal(5.99m, detail.ShippingCost);
        Assert.Equal(45.99m, detail.Total);
    }

    // TASK 4: Stripe successful order confirmation, including persisted discount
    [Fact]
    public async Task Stripe_paid_confirmation_returns_paid_order_with_items_and_discount()
    {
        await SeedSettingAsync("shipping.free_threshold", "200");
        await SeedCouponAsync("SAVE10", discount: 10m, isPercentage: true, minOrder: 0);
        var product = await SeedProductAsync("Stripe Hoodie", "stripe-hoodie", 50m, 20);

        var order = await CreateOrderAsync("user-a", product, "stripe", couponCode: "SAVE10", qty: 2);
        order.StripeSessionId = "sess_paid";
        await Db.SaveChangesAsync();

        var body = CreateWebhookBody("evt_paid", "checkout.session.completed", "sess_paid", "paid", "pi_paid", order.Id);
        await CreateWebhookController(body).Webhook();

        var detail = await GetOrderAs("user-a", order.Id);

        Assert.Equal("Paid", detail.PaymentStatus);
        Assert.Equal("Processing", detail.Status);
        Assert.NotNull(detail.PaidAt);
        Assert.Equal("stripe", detail.PaymentMethod);
        Assert.Single(detail.Items);
        Assert.Equal(100m, detail.Subtotal);                 // 2 x 50
        Assert.Equal(10m, detail.Discount);                  // 10% coupon
        Assert.Equal(5.99m, detail.ShippingCost);
        Assert.Equal(95.99m, detail.Total);                  // 100 - 10 + 5.99
        Assert.Equal(100m, detail.Items[0].Subtotal);
        Assert.Equal("https://example.com/img.jpg", detail.Items[0].ImageUrl);
    }

    // TASK 4: Stripe failed payment cancels and restores stock
    [Fact]
    public async Task Stripe_failed_payment_cancels_order_and_restores_stock()
    {
        var product = await SeedProductAsync("Failed Shoe", "failed-shoe", 75m, 20);
        var order = await CreateOrderAsync("user-a", product, "stripe");
        order.StripePaymentIntentId = "pi_fail";
        await Db.SaveChangesAsync();
        Assert.Equal(19, (await Db.Products.FindAsync(product.Id))!.Stock);

        var body = CreateWebhookBody("evt_failed", "payment_intent.payment_failed", "pi_fail", "failed", "pi_fail", order.Id);
        await CreateWebhookController(body).Webhook();

        var detail = await GetOrderAs("user-a", order.Id);
        Assert.Equal("Failed", detail.PaymentStatus);
        Assert.Equal("Cancelled", detail.Status);
        Assert.Single(detail.Items);
        Assert.Equal(75m, detail.Subtotal);

        Assert.Equal(20, (await Db.Products.FindAsync(product.Id))!.Stock); // stock restored
    }

    // TASK 4: payment status stays pending until the payment webhook confirms it
    [Fact]
    public async Task Order_is_pending_until_paid_webhook()
    {
        var product = await SeedProductAsync("Pending Item", "pending-item", 30m, 10);
        var order = await CreateOrderAsync("user-a", product, "stripe");
        order.StripeSessionId = "sess_pending";
        await Db.SaveChangesAsync();

        var before = await GetOrderAs("user-a", order.Id);
        Assert.Equal("Pending", before.PaymentStatus);
        Assert.Null(before.PaidAt);

        var body = CreateWebhookBody("evt_pending", "checkout.session.completed", "sess_pending", "unpaid", "pi_pending", order.Id);
        await CreateWebhookController(body).Webhook();

        var afterUnpaid = await GetOrderAs("user-a", order.Id);
        Assert.Equal("Pending", afterUnpaid.PaymentStatus);
        Assert.Null(afterUnpaid.PaidAt);

        var paidBody = CreateWebhookBody("evt_paid_pending", "checkout.session.completed", "sess_pending", "paid", "pi_pending", order.Id);
        await CreateWebhookController(paidBody).Webhook();

        var afterPaid = await GetOrderAs("user-a", order.Id);
        Assert.Equal("Paid", afterPaid.PaymentStatus);
        Assert.NotNull(afterPaid.PaidAt);
    }

    // TASK 4: missing order items are rejected
    [Fact]
    public async Task Order_with_empty_items_is_rejected()
    {
        var controller = CreateOrdersController("user-a");
        var result = await controller.PlaceOrder(new PlaceOrderRequest(
            new CustomerInfo("C", null, "1 St", null, null, "c@test.com"),
            new PaymentInfo("cod"),
            null,
            new List<OrderItemRequest>()));

        var bad = Assert.IsType<BadRequestObjectResult>(result);
        var message = (string)bad.Value!.GetType().GetProperty("message")!.GetValue(bad.Value)!;
        Assert.Contains("at least one item", message);
    }

    [Fact]
    public async Task Order_with_no_valid_product_ids_is_rejected()
    {
        var controller = CreateOrdersController("user-a");
        var result = await controller.PlaceOrder(new PlaceOrderRequest(
            new CustomerInfo("C", null, "1 St", null, null, "c@test.com"),
            new PaymentInfo("cod"),
            null,
            new List<OrderItemRequest> { new(0, "", "", 1) }));

        var bad = Assert.IsType<BadRequestObjectResult>(result);
        var message = (string)bad.Value!.GetType().GetProperty("message")!.GetValue(bad.Value)!;
        Assert.Contains("no valid items", message);
    }

    [Fact]
    public async Task Order_with_unknown_product_is_rejected()
    {
        var controller = CreateOrdersController("user-a");
        var result = await controller.PlaceOrder(new PlaceOrderRequest(
            new CustomerInfo("C", null, "1 St", null, null, "c@test.com"),
            new PaymentInfo("cod"),
            null,
            new List<OrderItemRequest> { new(999999, "", "", 1) }));

        Assert.IsType<BadRequestObjectResult>(result);
    }

    // TASK 4: unauthorized access is rejected by the API
    [Fact]
    public async Task Non_owner_cannot_view_order()
    {
        var product = await SeedProductAsync("Private Item", "private-item", 15m, 10);
        var order = await CreateOrderAsync("user-a", product, "cod");

        var result = await CreateOrdersController("user-b").GetOrder(order.Id);

        Assert.IsType<ForbidResult>(result);
    }

    // TASK 4: refreshing the success page re-fetches the same order without creating one
    [Fact]
    public async Task Repeated_order_refresh_does_not_create_duplicate_orders()
    {
        var product = await SeedProductAsync("Refresh Item", "refresh-item", 40m, 10);
        var countBefore = await Db.Orders.CountAsync();
        var order = await CreateOrderAsync("user-a", product, "cod");

        var first = await GetOrderAs("user-a", order.Id);
        var second = await GetOrderAs("user-a", order.Id);
        var countAfter = await Db.Orders.CountAsync();

        Assert.Equal(order.Id, first.Id);
        Assert.Equal(first.Total, second.Total);
        Assert.Equal(first.Items.Count, second.Items.Count);
        Assert.Equal(countBefore + 1, countAfter); // only the original order exists
    }
}