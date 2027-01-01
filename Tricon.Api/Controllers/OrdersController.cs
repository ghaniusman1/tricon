using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.DTOs;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/orders")]
public class OrdersController(AppDbContext db, AuditService audit, IEmailService emailService, IConfiguration config) : ControllerBase
{
    // POST /api/orders — supports authenticated customers and (when checkout.allow_guest != "false") guest checkout
    [HttpPost]
    [AllowAnonymous]
    public async Task<IActionResult> PlaceOrder(PlaceOrderRequest req)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);

        if (string.IsNullOrEmpty(userId))
        {
            var allowGuestSetting = await db.AppSettings
                .FirstOrDefaultAsync(s => s.Key == "checkout.allow_guest");
            var allowGuest = allowGuestSetting is null ||
                             !string.Equals(allowGuestSetting.Value, "false", StringComparison.OrdinalIgnoreCase);
            if (!allowGuest)
                return Unauthorized(new { message = "Guest checkout is disabled. Please sign in to place an order." });
        }

        if (req.Items is null || req.Items.Count == 0)
            return BadRequest(new { message = "Order must contain at least one item." });

        // Drop cart lines with a missing/zero product id (stale cart data); they can't be fulfilled.
        var items = req.Items.Where(i => i.ProductId > 0).ToList();
        if (items.Count == 0)
            return BadRequest(new { message = "Your cart contains no valid items. Please refresh the page and try again." });

        // Atomic transaction: stock lock + validation + deduction + order creation + coupon usage.
        using var tx = await db.Database.BeginTransactionAsync();

        try
        {
            var productIds = items.Select(i => i.ProductId).Distinct().ToList();

            // Load products + categories so both tiered pricing and active category discounts apply.
            var products = await db.Products
                .Include(p => p.ProductCategories).ThenInclude(pc => pc.Category)
                .Where(p => productIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id);
            var allCategories = await db.Categories.ToListAsync();

            decimal subtotal = 0;
            var orderItems = new List<OrderItem>();

            foreach (var line in items)
            {
                if (!products.TryGetValue(line.ProductId, out var product))
                    return BadRequest(new { message = $"Product {line.ProductId} not found." });

                if (product.Stock < line.Qty)
                    return BadRequest(new
                    {
                        message = $"Only {product.Stock} units of '{product.Title}' in stock."
                    });

                var slugSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                if (!string.IsNullOrWhiteSpace(product.CategorySlug)) slugSet.Add(product.CategorySlug);
                foreach (var pc in product.ProductCategories)
                    if (pc.Category is not null && !string.IsNullOrWhiteSpace(pc.Category.Slug))
                        slugSet.Add(pc.Category.Slug);

                var catDiscountPct = PriceCalculationService.GetBestCategoryDiscount(
                    allCategories.Where(c => slugSet.Contains(c.Slug)));
                var unitPrice = PriceCalculationService.GetEffectiveUnitPrice(product, line.Qty, catDiscountPct, line.Size, line.Color);
                subtotal += unitPrice * line.Qty;

                // Atomic conditional deduction: only succeeds if stock is still sufficient.
                var rows = await db.Products
                    .Where(p => p.Id == product.Id && p.Stock >= line.Qty)
                    .ExecuteUpdateAsync(p => p.SetProperty(pr => pr.Stock, pr => pr.Stock - line.Qty));

                if (rows == 0)
                    return BadRequest(new
                    {
                        message = $"Only {product.Stock} units of '{product.Title}' remain (concurrent purchase)."
                    });

                product.Stock -= line.Qty; // track in-memory for consistency
                // Only count as sold for COD orders (immediately confirmed).
                // Stripe orders count as sold only after webhook confirms payment.
                if (req.Payment.Method == "cod")
                    product.Sold += line.Qty;

                orderItems.Add(new OrderItem
                {
                    ProductId = product.Id,
                    Size      = line.Size,
                    Color     = line.Color,
                    Qty       = line.Qty,
                    UnitPrice = unitPrice,
                });
            }

            // Apply coupon (validated server-side incl. WooCommerce restrictions).
            decimal discount = 0;
            bool couponFreeShipping = false;
            string? appliedCouponCode = null;
            if (!string.IsNullOrWhiteSpace(req.CouponCode))
            {
                var normalizedCode = req.CouponCode.Trim().ToUpper();
                var coupon = await db.Coupons
                    .FirstOrDefaultAsync(c => c.Code.ToUpper() == normalizedCode);

                if (coupon is null)
                    return BadRequest(new { message = $"Coupon code '{req.CouponCode.Trim()}' not found." });

                var now = DateTime.UtcNow;
                if (!coupon.IsActive)
                    return BadRequest(new { message = "This coupon is no longer active." });
                if (coupon.ValidFrom.HasValue && now < coupon.ValidFrom.Value)
                    return BadRequest(new { message = "This coupon is not yet active." });
                if (coupon.ExpiresAt.HasValue && now > coupon.ExpiresAt.Value)
                    return BadRequest(new { message = "This coupon has expired." });
                if (coupon.UsageLimit.HasValue && coupon.UsageCount >= coupon.UsageLimit.Value)
                    return BadRequest(new { message = "This coupon usage limit has been reached." });
                if (coupon.UsageLimitPerUser.HasValue && coupon.UsageLimitPerUser.Value > 0)
                {
                    var custEmail = (req.Customer.Email ?? string.Empty).Trim().ToLower();
                    var userRedemptions = await db.Orders.CountAsync(o =>
                        o.CouponCode == coupon.Code &&
                        ((!string.IsNullOrEmpty(userId) && o.UserId == userId) ||
                         (!string.IsNullOrEmpty(custEmail) && o.CustomerEmail.ToLower() == custEmail)));
                    if (userRedemptions >= coupon.UsageLimitPerUser.Value)
                        return BadRequest(new { message = "You have already reached the usage limit for this coupon." });
                }
                if (subtotal < coupon.MinOrderAmount)
                    return BadRequest(new
                    {
                        message = $"Minimum order of ${coupon.MinOrderAmount:F2} required for this coupon."
                    });
                if (coupon.MaxSpend.HasValue && subtotal > coupon.MaxSpend.Value)
                    return BadRequest(new
                    {
                        message = $"Maximum order of ${coupon.MaxSpend.Value:F2} exceeded for this coupon."
                    });

                var couponItems = orderItems.Select(oi => new CouponItemInput(oi.ProductId, oi.Qty, oi.UnitPrice)).ToList();
                var (eligibleSub, eligibleQty, err) = await CouponsController.ComputeEligibleAsync(db, coupon, couponItems, subtotal);
                if (err is not null)
                    return BadRequest(new { message = err });

                discount = CouponsController.ComputeDiscount(coupon, eligibleSub, eligibleQty);
                couponFreeShipping = coupon.FreeShipping;

                coupon.UsageCount++;
                appliedCouponCode = coupon.Code;
            }

            // Calculate shipping from settings + US state-based shipping zones.
            var settingRows = await db.AppSettings
                .Where(s => s.Key == "shipping.free_threshold" || s.Key == "shipping.flat_rate" || s.Key == "shipping.zones_json" || s.Key == "tax.enabled" || s.Key == "tax.rate")
                .ToDictionaryAsync(s => s.Key, s => s.Value);

            decimal freeThreshold = settingRows.TryGetValue("shipping.free_threshold", out var ftVal) && decimal.TryParse(ftVal, out var ft) ? ft : 0m;
            decimal flatRate = settingRows.TryGetValue("shipping.flat_rate", out var frVal) && decimal.TryParse(frVal, out var fr) ? fr : 5.99m;
            settingRows.TryGetValue("shipping.zones_json", out var zonesJson);
            bool taxEnabled = settingRows.TryGetValue("tax.enabled", out var teVal) && string.Equals(teVal, "true", StringComparison.OrdinalIgnoreCase);
            decimal taxRate = taxEnabled && settingRows.TryGetValue("tax.rate", out var trVal) && decimal.TryParse(trVal, out var tr) ? Math.Clamp(tr, 0m, 100m) : 0m;

            var (zoneShipping, _, _) = ResolveShipping(req.Customer.State, subtotal, flatRate, freeThreshold, zonesJson);
            decimal shippingCost = couponFreeShipping ? 0m : zoneShipping;
            decimal taxableAmount = Math.Max(0m, subtotal - discount);
            decimal taxAmount = taxRate > 0 ? Math.Round(taxableAmount * (taxRate / 100m), 2) : 0m;
            var total = Math.Max(0, Math.Round(taxableAmount + shippingCost + taxAmount, 2));

            var order = new Order
            {
                UserId          = userId,
                CustomerName    = req.Customer.Name,
                CustomerEmail   = req.Customer.Email ?? string.Empty,
                ShippingAddress = req.Customer.Address,
                CouponCode      = appliedCouponCode,
                PaymentMethod   = req.Payment.Method,
                ShippingCost    = shippingCost,
                TaxAmount       = taxAmount,
                Discount        = discount,
                Total           = total,
                Items           = orderItems,
            };

            db.Orders.Add(order);
            await db.SaveChangesAsync();

            // Record stock movements + order timeline + audit event inside the same transaction.
            foreach (var item in orderItems)
            {
                var p = products[item.ProductId];
                db.StockMovements.Add(new StockMovement
                {
                    ProductId = p.Id,
                    PreviousQty = p.Stock + item.Qty,
                    QtyChange = -item.Qty,
                    NewQty = p.Stock,
                    MovementType = "Sold",
                    ReferenceOrderId = order.Id,
                    PerformedBy = req.Customer.Email ?? req.Customer.Name ?? "Customer",
                    Reason = $"Order #{order.Id} placed",
                    CreatedAt = DateTime.UtcNow,
                });
            }
            db.OrderTimelineEvents.Add(new OrderTimelineEvent
            {
                OrderId = order.Id,
                EventType = "OrderCreated",
                PreviousValue = null,
                NewValue = order.Status,
                Description = $"Order #{order.Id} placed ({req.Payment.Method.ToUpperInvariant()}) — Total {total:C2}" + (taxAmount > 0 ? $" incl. {taxAmount:C2} tax" : ""),
                PerformedBy = req.Customer.Email ?? req.Customer.Name ?? "Customer",
                IsInternal = false,
                CreatedAt = DateTime.UtcNow,
            });
            await db.SaveChangesAsync();

            var orderItemResponses = orderItems.Select(i =>
            {
                var p = products.TryGetValue(i.ProductId, out var product) ? product : null;
                return new OrderItemResponse(
                    i.ProductId,
                    p?.Title,
                    i.Size,
                    i.Color,
                    i.Qty,
                    i.UnitPrice,
                    Math.Round(i.UnitPrice * i.Qty, 2)
                );
            }).ToList();

            await tx.CommitAsync();

            await audit.LogAsync("Created", "Order", order.Id.ToString(), "Orders",
                $"Order #{order.Id} placed for {total:C2} by {req.Customer.Email ?? req.Customer.Name}.",
                null, new { order.Id, order.Total, order.ShippingCost, order.TaxAmount, order.Discount, order.PaymentMethod });

            if (!string.IsNullOrWhiteSpace(order.CustomerEmail))
            {
                var trackUrl = $"{(config["Frontend:Url"] ?? "http://localhost:5173").TrimEnd('/')}/track-order";
                var tpl = EmailTemplates.OrderPlaced(order.Id, order.CustomerName, order.Total, order.ShippingCost, order.TaxAmount, order.Discount, order.PaymentMethod, trackUrl);
                var to = order.CustomerEmail;
                _ = Task.Run(async () => { try { await emailService.SendAsync(new EmailMessage([to], tpl.Subject, tpl.Html, tpl.Text)); } catch { } });
            }

            return Ok(new OrderResponse(order.Id, order.Total, order.ShippingCost, subtotal, discount, orderItemResponses));
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    // GET /api/orders/track?orderId=1&email=user@example.com — public safe order tracking lookup
    [HttpGet("track")]
    [AllowAnonymous]
    public async Task<IActionResult> TrackOrder([FromQuery] int orderId, [FromQuery] string? email)
    {
        if (orderId <= 0 || string.IsNullOrWhiteSpace(email))
            return BadRequest(new { message = "Please enter both a valid order number and email address." });

        var normalized = email.Trim().ToLowerInvariant();
        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .Include(o => o.Timeline)
            .Include(o => o.Shipments)
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == orderId && o.CustomerEmail.ToLower() == normalized);

        if (order is null)
            return NotFound(new { message = "No matching order found. Please check your order number and email." });

        var timeline = order.Timeline
            .Where(t => !t.IsInternal)
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new { t.EventType, t.Description, t.CreatedAt })
            .ToList();

        var shipments = order.Shipments
            .OrderByDescending(s => s.CreatedAt)
            .Select(s => new { s.Id, s.Carrier, s.Service, s.TrackingNumber, s.Status, s.ShippedAt, s.EstimatedDeliveryAt, s.DeliveredAt })
            .ToList();

        var items = order.Items
            .Select(i => new
            {
                i.ProductId,
                Title = i.Product != null ? i.Product.Title : $"Product #{i.ProductId}",
                i.Qty,
                i.UnitPrice,
                i.Size,
                i.Color
            })
            .ToList();
        var subtotal = items.Sum(i => i.Qty * i.UnitPrice);

        return Ok(new
        {
            order.Id,
            order.CustomerName,
            order.ShippingAddress,
            order.Status,
            order.FulfillmentStatus,
            order.PaymentMethod,
            order.PaymentStatus,
            Subtotal = subtotal,
            order.Discount,
            order.CouponCode,
            order.ShippingCost,
            order.TaxAmount,
            order.Total,
            order.Carrier,
            order.TrackingNumber,
            order.ShippedAt,
            order.DeliveredAt,
            order.CreatedAt,
            items,
            timeline,
            shipments,
        });
    }

    // GET /api/orders  — returns the current user's orders (requires auth)
    [HttpGet]
    [Authorize]
    public async Task<IActionResult> GetMyOrders()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);

        var orders = await db.Orders
            .Where(o => o.UserId == userId)
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        return Ok(orders.Select(o => new
        {
            o.Id,
            o.Total,
            o.ShippingCost,
            o.Status,
            o.CreatedAt,
            Items = o.Items.Select(i => new
            {
                i.ProductId,
                Title     = i.Product?.Title,
                i.Size,
                i.Color,
                i.Qty,
                i.UnitPrice
            })
        }));
    }

    // GET /api/orders/{id}
    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<IActionResult> GetOrder(int id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);
        var isAdmin = User.IsInRole("Admin");

        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .Include(o => o.Shipments)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (order is null) return NotFound(new { message = "Order not found." });

        // Only the owner or an admin may view an order
        if (!isAdmin && order.UserId != userId)
            return Forbid();

        var items = order.Items.Select(i => new OrderDetailItemResponse(
            i.ProductId,
            i.Product?.Title,
            i.Product?.Image,
            i.Size,
            i.Color,
            i.Qty,
            i.UnitPrice,
            Math.Round(i.UnitPrice * i.Qty, 2)
        )).ToList();

        var subtotal = Math.Round(items.Sum(i => i.Subtotal), 2);

        return Ok(new OrderDetailResponse(
            order.Id,
            order.Status,
            order.PaymentStatus,
            order.PaymentMethod ?? "cod",
            order.PaidAt,
            order.CreatedAt,
            order.CustomerName,
            order.CustomerEmail,
            order.ShippingAddress,
            order.CouponCode,
            subtotal,
            order.Discount,
            order.ShippingCost,
            order.Total,
            items,
            order.FulfillmentStatus,
            order.Carrier,
            order.TrackingNumber,
            order.ShippedAt,
            order.DeliveredAt,
            order.Shipments.OrderByDescending(s => s.CreatedAt).Select(s => new OrderShipmentSummary(s.Id, s.Carrier, s.Service, s.TrackingNumber, s.Status, s.ShippedAt, s.EstimatedDeliveryAt, s.DeliveredAt)).ToList()
        ));
    }

    public record ShippingZoneDto(string Name, List<string>? States, decimal FlatRate, decimal FreeThreshold, bool IsFree);

    public static (decimal Cost, string ZoneName, bool IsFreeZone) ResolveShipping(
        string? state, decimal subtotal, decimal defaultFlatRate, decimal defaultFreeThreshold, string? zonesJson)
    {
        if (!string.IsNullOrWhiteSpace(state) && !string.IsNullOrWhiteSpace(zonesJson))
        {
            try
            {
                var zones = System.Text.Json.JsonSerializer.Deserialize<List<ShippingZoneDto>>(
                    zonesJson, new System.Text.Json.JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? [];
                var st = state.Trim();
                var match = zones.FirstOrDefault(z => z.States != null && z.States.Any(s => string.Equals(s.Trim(), st, StringComparison.OrdinalIgnoreCase)));
                if (match is not null)
                {
                    if (match.IsFree || (match.FreeThreshold > 0 && subtotal >= match.FreeThreshold))
                        return (0m, match.Name, true);
                    return (match.FlatRate, match.Name, false);
                }
            }
            catch { /* fallback to global shipping settings */ }
        }

        var cost = (defaultFreeThreshold <= 0m || subtotal >= defaultFreeThreshold) ? 0m : defaultFlatRate;
        return (cost, "Standard US Shipping", cost == 0m);
    }
}
