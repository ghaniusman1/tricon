using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using System.Security.Cryptography;
using Tricon.Api.Controllers;
using Tricon.Api.Data;
using Tricon.Api.Models;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class StripeWebhookTests : SqliteTestBase
{
    private const string WebhookSecret = "whsec_dummy";

    private string GenerateSignature(string payload, string secret, long? timestamp = null)
    {
        timestamp ??= DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var signedPayload = $"{timestamp}.{payload}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(signedPayload));
        var signature = Convert.ToHexString(hash).ToLowerInvariant();
        return $"t={timestamp},v1={signature}";
    }

    private PaymentsController CreateController(string rawBody)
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

    private IConfiguration CreateConfig()
    {
        var settings = new Dictionary<string, string?>
        {
            ["Stripe:SecretKey"] = "sk_test_dummy",
            ["Stripe:WebhookSecret"] = "whsec_dummy",
            ["Frontend:Url"] = "http://localhost:5173",
        };
        return new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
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

    [Fact]
    public async Task Valid_checkout_completed_paid_marks_order_paid_and_increments_sold()
    {
        var product = await SeedProductAsync("Test Product", "test-product", 10m, 100);
        var order = await CreateStripeOrderAsync(product, "sess_valid", "Pending", "stripe");
        Assert.Equal(99, product.Stock); // deducted at order creation
        Assert.Equal(0, product.Sold);

        var body = CreateWebhookBody("evt_valid", "checkout.session.completed", "sess_valid", "paid", "pi_valid", order.Id);
        var controller = CreateController(body);
        var result = await controller.Webhook();
        Assert.IsType<OkObjectResult>(result);

        var updatedOrder = await Db.Orders.FindAsync(order.Id);
        Assert.NotNull(updatedOrder);
        Assert.Equal("Paid", updatedOrder.PaymentStatus);
        Assert.NotNull(updatedOrder.PaidAt);
        Assert.Equal("Processing", updatedOrder.Status);
        Assert.Equal("pi_valid", updatedOrder.StripePaymentIntentId);

        var updatedProduct = await Db.Products.FindAsync(product.Id);
        Assert.Equal(1, updatedProduct!.Sold);
    }

    [Fact]
    public async Task Checkout_completed_unpaid_does_not_mark_order_paid()
    {
        var product = await SeedProductAsync("Test Product 2", "test-product-2", 10m, 100);
        var order = await CreateStripeOrderAsync(product, "sess_unpaid", "Pending", "stripe");

        var body = CreateWebhookBody("evt_unpaid", "checkout.session.completed", "sess_unpaid", "unpaid", null, order.Id);
        var controller = CreateController(body);
        var result = await controller.Webhook();

        Assert.IsType<OkObjectResult>(result);

        var updatedOrder = await Db.Orders.FindAsync(order.Id);
        Assert.NotNull(updatedOrder);
        Assert.Equal("Pending", updatedOrder.PaymentStatus);

        var updatedProduct = await Db.Products.FindAsync(product.Id);
        Assert.Equal(0, updatedProduct!.Sold);
    }

    [Fact]
    public async Task Duplicate_webhook_ignored_after_first_processing()
    {
        var product = await SeedProductAsync("Test Product 3", "test-product-3", 10m, 100);
        var order = await CreateStripeOrderAsync(product, "sess_dup", "Pending", "stripe");

        var body = CreateWebhookBody("evt_dup", "checkout.session.completed", "sess_dup", "paid", "pi_dup", order.Id);

        // First delivery
        var controller = CreateController(body);
        await controller.Webhook();

        var afterFirst = await Db.Orders.FindAsync(order.Id);
        Assert.Equal("Paid", afterFirst!.PaymentStatus);

        // Duplicate delivery
        controller = CreateController(body);
        var result = await controller.Webhook();

        Assert.IsType<OkObjectResult>(result);
        var updatedOrder = await Db.Orders.FindAsync(order.Id);
        Assert.Equal("Paid", updatedOrder!.PaymentStatus);

        var updatedProduct = await Db.Products.FindAsync(product.Id);
        Assert.Equal(1, updatedProduct!.Sold); // still 1, not 2
    }

    [Fact]
    public async Task Checkout_session_expired_restores_stock_and_cancels_order()
    {
        var product = await SeedProductAsync("Test Product 4", "test-product-4", 10m, 50);
        var order = await CreateStripeOrderAsync(product, "sess_expired", "Pending", "stripe");
        Assert.Equal(49, product.Stock); // deducted at order creation

        var body = CreateWebhookBody("evt_expired", "checkout.session.expired", "sess_expired", "expired", null, order.Id);
        var controller = CreateController(body);
        await controller.Webhook();

        var updatedOrder = await Db.Orders.FindAsync(order.Id);
        Assert.NotNull(updatedOrder);
        Assert.Equal("Cancelled", updatedOrder.Status);
        Assert.Equal("Failed", updatedOrder.PaymentStatus);

        var updatedProduct = await Db.Products.FindAsync(product.Id);
        Assert.Equal(50, updatedProduct!.Stock); // restored to original
        Assert.Equal(0, updatedProduct.Sold);
    }

    [Fact]
    public async Task Payment_failed_restores_stock_and_cancels_order()
    {
        var product = await SeedProductAsync("Test Product 5", "test-product-5", 10m, 50);
        var order = await CreateStripeOrderAsync(product, "sess_pi_fail", "Pending", "stripe");
        Assert.Equal(49, product.Stock); // deducted at order creation

        // Set the order's StripePaymentIntentId to match
        order.StripePaymentIntentId = "pi_fail";
        await Db.SaveChangesAsync();

        var body = CreateWebhookBody("evt_pi_fail", "payment_intent.payment_failed", "pi_fail", "failed", "pi_fail", order.Id);
        var controller = CreateController(body);
        await controller.Webhook();

        var updatedOrder = await Db.Orders.FindAsync(order.Id);
        Assert.NotNull(updatedOrder);
        Assert.Equal("Cancelled", updatedOrder.Status);
        Assert.Equal("Failed", updatedOrder.PaymentStatus);

        var updatedProduct = await Db.Products.FindAsync(product.Id);
        Assert.Equal(50, updatedProduct!.Stock); // restored to original
    }

    private async Task<Order> CreateStripeOrderAsync(Product product, string sessionId, string status, string paymentMethod)
    {
        var order = new Order
        {
            UserId = null,
            CustomerName = "Test Customer",
            CustomerEmail = "test@test.com",
            ShippingAddress = "123 Test St",
            PaymentMethod = paymentMethod,
            PaymentStatus = status,
            StripeSessionId = sessionId,
            ShippingCost = 0,
            Total = product.Price,
            Status = "Pending",
            CreatedAt = DateTime.UtcNow,
            Items = new List<OrderItem>
            {
                new() { ProductId = product.Id, Size = "", Color = "", Qty = 1, UnitPrice = product.Price },
            },
        };
        Db.Orders.Add(order);
        product.Stock -= 1; // deduct stock at order creation
        await Db.SaveChangesAsync();
        return order;
    }
}
