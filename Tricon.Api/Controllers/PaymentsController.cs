using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Stripe;
using Stripe.Checkout;
using System.Security.Claims;
using Tricon.Api.Data;
using Tricon.Api.Models;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/payments/stripe")]
public class PaymentsController(AppDbContext db, IConfiguration config) : ControllerBase
{
    private string? SecretKey => config["Stripe:SecretKey"];
    private string? WebhookSecret => config["Stripe:WebhookSecret"];
    private string FrontendUrl => config["Frontend:Url"] ?? "http://localhost:5173";

    // POST /api/payments/stripe/create-checkout-session
    [HttpPost("create-checkout-session")]
    [Authorize]
    public async Task<IActionResult> CreateCheckoutSession([FromBody] CreateCheckoutSessionRequest req)
    {
        if (string.IsNullOrWhiteSpace(SecretKey))
            return StatusCode(503, new { message = "Stripe is not configured on the server. Contact support." });

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);

        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(o => o.Id == req.OrderId);

        if (order is null)
            return NotFound(new { message = "Order not found." });

        if (order.UserId != userId)
            return Forbid();

        if (order.Status != "Pending")
            return BadRequest(new { message = "Order is not in a payable state." });

        if (order.PaymentMethod != "stripe")
            return BadRequest(new { message = "Order payment method is not Stripe." });

        if (!string.IsNullOrEmpty(order.StripeSessionId) && order.PaymentStatus != "Paid")
        {
            // Allow retry: clear expired session
            // Verify with Stripe if session is expired
            try
            {
                StripeConfiguration.ApiKey = SecretKey;
                var sessionService = new SessionService();
                var existingSession = await sessionService.GetAsync(order.StripeSessionId);
                if (existingSession.Status == "open" || existingSession.Status == "complete")
                {
                    return BadRequest(new { message = "A checkout session is already active for this order." });
                }
            }
            catch (StripeException)
            {
                // Session not found, allow re-creation
            }
            order.StripeSessionId = null;
        }

        if (!string.IsNullOrEmpty(order.StripeSessionId))
            return BadRequest(new { message = "A checkout session already exists for this order." });

        StripeConfiguration.ApiKey = SecretKey;

        var lineItems = order.Items.Select(i => new SessionLineItemOptions
        {
            PriceData = new SessionLineItemPriceDataOptions
            {
                Currency = "usd",
                UnitAmount = (long)Math.Round(i.UnitPrice * 100m),
                ProductData = new SessionLineItemPriceDataProductDataOptions
                {
                    Name = i.Product?.Title ?? $"Product #{i.ProductId}",
                },
            },
            Quantity = i.Qty,
        }).ToList();

        if (order.ShippingCost > 0)
        {
            lineItems.Add(new SessionLineItemOptions
            {
                PriceData = new SessionLineItemPriceDataOptions
                {
                    Currency = "usd",
                    UnitAmount = (long)Math.Round(order.ShippingCost * 100m),
                    ProductData = new SessionLineItemPriceDataProductDataOptions
                    {
                        Name = "Shipping",
                    },
                },
                Quantity = 1,
            });
        }

        if (order.TaxAmount > 0)
        {
            lineItems.Add(new SessionLineItemOptions
            {
                PriceData = new SessionLineItemPriceDataOptions
                {
                    Currency = "usd",
                    UnitAmount = (long)Math.Round(order.TaxAmount * 100m),
                    ProductData = new SessionLineItemPriceDataProductDataOptions
                    {
                        Name = "Sales Tax",
                    },
                },
                Quantity = 1,
            });
        }

        List<SessionDiscountOptions>? discounts = null;
        if (order.Discount > 0)
        {
            var couponService = new CouponService();
            var stripeCoupon = await couponService.CreateAsync(new CouponCreateOptions
            {
                AmountOff = (long)Math.Round(order.Discount * 100m),
                Currency = "usd",
                Duration = "once",
                Name = string.IsNullOrWhiteSpace(order.CouponCode) ? "Order Discount" : $"Coupon {order.CouponCode}",
            });
            discounts = new List<SessionDiscountOptions>
            {
                new() { Coupon = stripeCoupon.Id },
            };
        }

        var options = new SessionCreateOptions
        {
            PaymentMethodTypes = new List<string> { "card" },
            LineItems = lineItems,
            Discounts = discounts,
            Mode = "payment",
            SuccessUrl = $"{FrontendUrl}/checkout/success?session_id={{CHECKOUT_SESSION_ID}}&order_id={order.Id}",
            CancelUrl = $"{FrontendUrl}/checkout/cancel?order_id={order.Id}",
            Metadata = new Dictionary<string, string>
            {
                { "order_id", order.Id.ToString() },
                { "user_id", userId ?? "" },
            },
        };

        var service = new SessionService();
        var session = await service.CreateAsync(options);

        order.StripeSessionId = session.Id;
        await db.SaveChangesAsync();

        return Ok(new { checkoutUrl = session.Url, sessionId = session.Id });
    }

    // GET /api/payments/stripe/status/{orderId}
    [HttpGet("status/{orderId:int}")]
    [Authorize]
    public async Task<IActionResult> GetPaymentStatus(int orderId)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);
        var isAdmin = User.IsInRole("Admin");

        var order = await db.Orders.FindAsync(orderId);
        if (order is null)
            return NotFound(new { message = "Order not found." });

        if (!isAdmin && order.UserId != userId)
            return Forbid();

        return Ok(new
        {
            orderId = order.Id,
            paymentMethod = order.PaymentMethod,
            paymentStatus = order.PaymentStatus,
            paidAt = order.PaidAt,
        });
    }

    // POST /api/payments/stripe/webhook
    [HttpPost("webhook")]
    [AllowAnonymous]
    public async Task<IActionResult> Webhook()
    {
        if (string.IsNullOrWhiteSpace(WebhookSecret))
            return StatusCode(503, new { message = "Stripe webhook is not configured on the server." });

        var json = await new StreamReader(HttpContext.Request.Body).ReadToEndAsync();

        Event stripeEvent;
        try
        {
            stripeEvent = EventUtility.ConstructEvent(json, Request.Headers["Stripe-Signature"], WebhookSecret);
        }
        catch (StripeException)
        {
            return BadRequest(new { message = "Invalid Stripe signature." });
        }

        // Idempotency: check if event already processed
        var alreadyProcessed = await db.StripeEventLogs
            .AnyAsync(e => e.EventId == stripeEvent.Id);
        if (alreadyProcessed)
            return Ok(new { message = "Event already processed." });

        using var tx = await db.Database.BeginTransactionAsync();
        try
        {
            switch (stripeEvent.Type)
            {
                case "checkout.session.completed":
                    await HandleCheckoutSessionCompleted(stripeEvent);
                    break;
                case "checkout.session.expired":
                    await HandleCheckoutSessionExpired(stripeEvent);
                    break;
                case "payment_intent.payment_failed":
                    await HandlePaymentFailed(stripeEvent);
                    break;
            }

            db.StripeEventLogs.Add(new StripeEventLog
            {
                EventId = stripeEvent.Id,
                EventType = stripeEvent.Type,
            });
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }

        return Ok(new { message = "Webhook processed." });
    }

    private async Task HandleCheckoutSessionCompleted(Event stripeEvent)
    {
        var session = stripeEvent.Data.Object as Session;
        if (session is null) return;

        var orderIdStr = session.Metadata?.GetValueOrDefault("order_id");
        if (!int.TryParse(orderIdStr, out var orderId)) return;

        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null) return;
        if (order.PaymentStatus == "Paid") return; // already paid, idempotent

        // Verify payment status from Stripe
        if (session.PaymentStatus != "paid")
            return; // payment not completed, don't mark as paid

        // Verify the session matches
        if (order.StripeSessionId != session.Id) return;

        // Update order
        order.PaymentStatus = "Paid";
        order.PaidAt = DateTime.UtcNow;
        order.StripePaymentIntentId = session.PaymentIntentId;
        order.Status = "Processing";

        // Increment Sold counter (stock already deducted at order creation)
        foreach (var item in order.Items)
        {
            if (item.Product is not null)
                item.Product.Sold += item.Qty;
        }
    }

    private async Task HandleCheckoutSessionExpired(Event stripeEvent)
    {
        var session = stripeEvent.Data.Object as Session;
        if (session is null) return;

        var orderIdStr = session.Metadata?.GetValueOrDefault("order_id");
        if (!int.TryParse(orderIdStr, out var orderId)) return;

        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null) return;
        if (order.PaymentStatus == "Paid") return; // don't expire paid orders

        // Restore stock
        foreach (var item in order.Items)
        {
            if (item.Product is not null)
            {
                var prevQty = item.Product.Stock;
                item.Product.Stock += item.Qty;
                db.StockMovements.Add(new StockMovement
                {
                    ProductId = item.Product.Id,
                    PreviousQty = prevQty,
                    QtyChange = item.Qty,
                    NewQty = item.Product.Stock,
                    MovementType = "CancelledRestock",
                    ReferenceOrderId = order.Id,
                    PerformedBy = "StripeWebhook",
                    Reason = $"Stripe checkout session expired for order #{order.Id}",
                    CreatedAt = DateTime.UtcNow,
                });
            }
        }

        // Restore coupon usage
        if (!string.IsNullOrWhiteSpace(order.CouponCode))
        {
            var coupon = await db.Coupons.FirstOrDefaultAsync(c => c.Code == order.CouponCode);
            if (coupon is not null && coupon.UsageCount > 0)
                coupon.UsageCount--;
        }

        order.Status = "Cancelled";
        order.PaymentStatus = "Failed";
        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = order.Id,
            EventType = "PaymentFailed",
            PreviousValue = "Pending",
            NewValue = "Cancelled / Failed",
            Description = "Stripe checkout session expired; stock restored.",
            PerformedBy = "StripeWebhook",
            IsInternal = false,
            CreatedAt = DateTime.UtcNow,
        });
    }

    private async Task HandlePaymentFailed(Event stripeEvent)
    {
        var paymentIntent = stripeEvent.Data.Object as PaymentIntent;
        if (paymentIntent is null && stripeEvent.Data.RawObject is not null)
        {
            paymentIntent = Newtonsoft.Json.JsonConvert.DeserializeObject<PaymentIntent>(stripeEvent.Data.RawObject.ToString());
        }
        if (paymentIntent is null || string.IsNullOrEmpty(paymentIntent.Id)) return;

        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(o => o.StripePaymentIntentId == paymentIntent.Id);

        if (order is null) return;
        if (order.PaymentStatus == "Paid") return;

        // Restore stock
        foreach (var item in order.Items)
        {
            if (item.Product is not null)
            {
                var prevQty = item.Product.Stock;
                item.Product.Stock += item.Qty;
                db.StockMovements.Add(new StockMovement
                {
                    ProductId = item.Product.Id,
                    PreviousQty = prevQty,
                    QtyChange = item.Qty,
                    NewQty = item.Product.Stock,
                    MovementType = "CancelledRestock",
                    ReferenceOrderId = order.Id,
                    PerformedBy = "StripeWebhook",
                    Reason = $"Stripe payment failed for order #{order.Id}",
                    CreatedAt = DateTime.UtcNow,
                });
            }
        }

        // Restore coupon usage
        if (!string.IsNullOrWhiteSpace(order.CouponCode))
        {
            var coupon = await db.Coupons.FirstOrDefaultAsync(c => c.Code == order.CouponCode);
            if (coupon is not null && coupon.UsageCount > 0)
                coupon.UsageCount--;
        }

        order.PaymentStatus = "Failed";
        order.Status = "Cancelled";
        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = order.Id,
            EventType = "PaymentFailed",
            PreviousValue = "Pending",
            NewValue = "Cancelled / Failed",
            Description = "Stripe payment failed; stock restored.",
            PerformedBy = "StripeWebhook",
            IsInternal = false,
            CreatedAt = DateTime.UtcNow,
        });
    }
}

public record CreateCheckoutSessionRequest(int OrderId);