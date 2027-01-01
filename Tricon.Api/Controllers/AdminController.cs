using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using System.Text.RegularExpressions;
using Tricon.Api.Data;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

/// <summary>
/// Admin-only endpoints. All routes require the "Admin" role.
/// </summary>
[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin,Editor")]
public class AdminController(
    AppDbContext          db,
    UserManager<AppUser>  userManager,
    RoleManager<IdentityRole> roleManager,
    IImageStorageService  storage,
    IEmailService         emailService,
    IConfiguration        config,
    AuditService          audit) : ControllerBase
{
    // ── Users & Roles ────────────────────────────────────────────────────────

    // GET /api/admin/roles
    [HttpGet("roles")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetRoles()
    {
        var roles = await roleManager.Roles
            .OrderBy(r => r.Name)
            .Select(r => new { r.Id, r.Name })
            .ToListAsync();
        return Ok(roles);
    }

    // POST /api/admin/roles
    [HttpPost("roles")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateRole([FromBody] RoleWriteRequest req)
    {
        var name = (req.Name ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Role name is required." });

        if (await roleManager.RoleExistsAsync(name))
            return BadRequest(new { message = $"Role '{name}' already exists." });

        var res = await roleManager.CreateAsync(new IdentityRole(name));
        if (!res.Succeeded)
            return BadRequest(new { message = res.Errors.First().Description });

        await audit.LogAsync("Created", "Role", name, "Users", $"Created role '{name}'.");
        return Ok(new { name });
    }

    // DELETE /api/admin/roles/{id}
    [HttpDelete("roles/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteRole(string id)
    {
        var role = await roleManager.FindByIdAsync(id);
        if (role is null) return NotFound(new { message = "Role not found." });

        if (role.Name is "Admin" or "Customer")
            return BadRequest(new { message = $"Cannot delete built-in role '{role.Name}'." });

        var inRole = await userManager.GetUsersInRoleAsync(role.Name!);
        if (inRole.Count > 0)
            return BadRequest(new { message = $"Cannot delete role '{role.Name}' — {inRole.Count} user(s) still have this role." });

        var res = await roleManager.DeleteAsync(role);
        if (!res.Succeeded)
            return BadRequest(new { message = res.Errors.First().Description });

        await audit.LogAsync("Deleted", "Role", role.Name, "Users", $"Deleted role '{role.Name}'.");
        return NoContent();
    }

    // GET /api/admin/users
    [HttpGet("users")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetUsers()
    {
        var users = await userManager.Users.OrderByDescending(u => u.CreatedAt).ToListAsync();
        var orderStats = await db.Orders
            .Where(o => o.UserId != null)
            .GroupBy(o => o.UserId!)
            .Select(g => new
            {
                UserId = g.Key,
                OrderCount = g.Count(),
                TotalSpent = g.Where(x => x.Status != "Cancelled").Sum(x => x.Total),
                LastOrderAt = g.Max(x => (DateTime?)x.CreatedAt)
            })
            .ToDictionaryAsync(x => x.UserId);

        var result = new List<object>();

        foreach (var u in users)
        {
            var roles = await userManager.GetRolesAsync(u);
            var isLocked = u.LockoutEnd.HasValue && u.LockoutEnd.Value > DateTimeOffset.UtcNow;
            orderStats.TryGetValue(u.Id, out var st);
            result.Add(new
            {
                u.Id, u.FullName, u.Email, u.CreatedAt,
                IsLocked = isLocked,
                Roles = roles,
                OrderCount = st?.OrderCount ?? 0,
                TotalSpent = st?.TotalSpent ?? 0m,
                LastOrderAt = st?.LastOrderAt
            });
        }

        return Ok(result);
    }

    // POST /api/admin/users
    [HttpPost("users")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateUser([FromBody] AdminUserCreateRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.FullName))
            return BadRequest(new { message = "Full name is required." });
        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@'))
            return BadRequest(new { message = "A valid email is required." });
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
            return BadRequest(new { message = "Password must be at least 6 characters." });

        var email = req.Email.Trim();
        if (await userManager.FindByEmailAsync(email) is not null)
            return BadRequest(new { message = "A user with this email already exists." });

        var roleName = string.IsNullOrWhiteSpace(req.Role) ? "Customer" : req.Role.Trim();
        if (!await roleManager.RoleExistsAsync(roleName))
            return BadRequest(new { message = $"Role '{roleName}' does not exist." });

        var user = new AppUser
        {
            UserName = email,
            Email = email,
            FullName = req.FullName.Trim(),
            EmailConfirmed = true,
            CreatedAt = DateTime.UtcNow,
        };

        var createRes = await userManager.CreateAsync(user, req.Password);
        if (!createRes.Succeeded)
            return BadRequest(new { message = createRes.Errors.First().Description });

        await userManager.AddToRoleAsync(user, roleName);
        await audit.LogAsync("Created", "User", user.Id, "Users",
            $"Created user '{user.Email}' with role '{roleName}'.");

        return Ok(new { user.Id, user.FullName, user.Email, Roles = new[] { roleName } });
    }

    // PUT /api/admin/users/{id}
    [HttpPut("users/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateUser(string id, [FromBody] AdminUserUpdateRequest req)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user is null) return NotFound(new { message = "User not found." });

        if (string.IsNullOrWhiteSpace(req.FullName))
            return BadRequest(new { message = "Full name is required." });
        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@'))
            return BadRequest(new { message = "A valid email is required." });

        var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                            ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);

        var targetRole = string.IsNullOrWhiteSpace(req.Role) ? "Customer" : req.Role.Trim();
        if (!await roleManager.RoleExistsAsync(targetRole))
            return BadRequest(new { message = $"Role '{targetRole}' does not exist." });

        if (id == currentUserId && targetRole != "Admin")
        {
            var adminCount = (await userManager.GetUsersInRoleAsync("Admin")).Count;
            if (adminCount <= 1)
                return BadRequest(new { message = "Cannot remove the last administrator's role." });
        }

        if (id == currentUserId && req.IsLocked)
            return BadRequest(new { message = "You cannot lock your own account." });

        var newEmail = req.Email.Trim();
        if (!string.Equals(user.Email, newEmail, StringComparison.OrdinalIgnoreCase))
        {
            if (await userManager.FindByEmailAsync(newEmail) is not null)
                return BadRequest(new { message = "Another user already uses this email." });
            user.Email = newEmail;
            user.UserName = newEmail;
        }

        user.FullName = req.FullName.Trim();
        user.LockoutEnd = req.IsLocked ? DateTimeOffset.UtcNow.AddYears(100) : null;

        var updateRes = await userManager.UpdateAsync(user);
        if (!updateRes.Succeeded)
            return BadRequest(new { message = updateRes.Errors.First().Description });

        if (!string.IsNullOrWhiteSpace(req.NewPassword))
        {
            if (req.NewPassword.Length < 6)
                return BadRequest(new { message = "New password must be at least 6 characters." });
            var token = await userManager.GeneratePasswordResetTokenAsync(user);
            var pwRes = await userManager.ResetPasswordAsync(user, token, req.NewPassword);
            if (!pwRes.Succeeded)
                return BadRequest(new { message = pwRes.Errors.First().Description });
        }

        var currentRoles = await userManager.GetRolesAsync(user);
        await userManager.RemoveFromRolesAsync(user, currentRoles);
        await userManager.AddToRoleAsync(user, targetRole);

        await audit.LogAsync("Updated", "User", user.Id, "Users",
            $"Updated user '{user.Email}' (Role: {targetRole}, Locked: {req.IsLocked}).");

        return Ok(new { user.Id, user.FullName, user.Email, IsLocked = req.IsLocked, Roles = new[] { targetRole } });
    }

    // DELETE /api/admin/users/{id}
    [HttpDelete("users/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteUser(string id)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user is null) return NotFound(new { message = "User not found." });

        var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                            ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);
        if (id == currentUserId)
            return BadRequest(new { message = "You cannot delete your own account." });

        if (await userManager.IsInRoleAsync(user, "Admin"))
        {
            var adminCount = (await userManager.GetUsersInRoleAsync("Admin")).Count;
            if (adminCount <= 1)
                return BadRequest(new { message = "Cannot delete the last administrator." });
        }

        var res = await userManager.DeleteAsync(user);
        if (!res.Succeeded)
            return BadRequest(new { message = res.Errors.First().Description });

        await audit.LogAsync("Deleted", "User", id, "Users", $"Deleted user '{user.Email}'.");
        return NoContent();
    }

    // PUT /api/admin/users/{id}/role
    [HttpPut("users/{id}/role")]
    public async Task<IActionResult> SetRole(string id, [FromBody] SetRoleRequest req)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user is null) return NotFound(new { message = "User not found." });

        var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                            ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub);

        // Prevent the last administrator from demoting themselves.
        if (id == currentUserId && req.Role != "Admin")
        {
            var adminCount = (await userManager.GetUsersInRoleAsync("Admin")).Count;
            if (adminCount <= 1)
                return BadRequest(new { message = "Cannot remove the last administrator's role. Assign another admin first." });
        }

        var current = await userManager.GetRolesAsync(user);
        await userManager.RemoveFromRolesAsync(user, current);
        var result = await userManager.AddToRoleAsync(user, req.Role);

        if (!result.Succeeded)
            return BadRequest(new { message = result.Errors.First().Description });

        return Ok(new { message = $"Role set to '{req.Role}'." });
    }

    // ── Orders ───────────────────────────────────────────────────────────────

    // GET /api/admin/orders
    [HttpGet("orders")]
    public async Task<IActionResult> GetAllOrders()
    {
        var orders = await db.Orders
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        return Ok(orders.Select(o => new
        {
            o.Id, o.CustomerName, o.CustomerEmail,
            o.Total, o.ShippingCost, o.Discount, o.TaxAmount, o.Status, o.CreatedAt,
            o.PaymentMethod, o.PaymentStatus, o.PaidAt,
            o.Carrier, o.TrackingNumber,
            TransactionId = o.StripePaymentIntentId ?? o.StripeSessionId ?? string.Empty,
            ItemCount = o.Items.Count
        }));
    }

    // GET /api/admin/orders/{id} — full detail incl. line items, address, payment
    [HttpGet("orders/{id:int}")]
    public async Task<IActionResult> GetOrderDetails(int id)
    {
        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product).ThenInclude(p => p!.Brand)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (order is null) return NotFound(new { message = "Order not found." });

        return Ok(new
        {
            order.Id, order.UserId,
            order.CustomerName, order.CustomerEmail,
            order.ShippingAddress, order.CouponCode, order.PaymentMethod,
            order.PaymentStatus, order.PaidAt, order.Discount, order.TaxAmount,
            order.Total, order.ShippingCost, order.Status, order.CreatedAt,
            order.Carrier, order.TrackingNumber,
            TransactionId = order.StripePaymentIntentId ?? order.StripeSessionId ?? ($"COD-{order.Id}"),
            Items = order.Items.Select(i => new
            {
                i.ProductId,
                Title     = i.Product?.Title,
                Image     = i.Product?.Image,
                BrandName = i.Product?.Brand != null && !i.Product.Brand.IsDeleted ? i.Product.Brand.Name : null,
                i.Size,
                i.Color,
                i.Qty,
                i.UnitPrice
            })
        });
    }

    // PUT /api/admin/orders/{id}/customer — update customer/shipping info
    [HttpPut("orders/{id:int}/customer")]
    public async Task<IActionResult> UpdateOrderCustomer(int id, [FromBody] UpdateOrderCustomerRequest req)
    {
        var order = await db.Orders.FindAsync(id);
        if (order is null) return NotFound(new { message = "Order not found." });

        var prev = new { order.CustomerName, order.CustomerEmail, order.ShippingAddress };
        if (!string.IsNullOrWhiteSpace(req.CustomerName)) order.CustomerName = req.CustomerName.Trim();
        if (!string.IsNullOrWhiteSpace(req.CustomerEmail)) order.CustomerEmail = req.CustomerEmail.Trim();
        if (!string.IsNullOrWhiteSpace(req.ShippingAddress)) order.ShippingAddress = req.ShippingAddress.Trim();

        var (_, actorName, _, _, _) = audit.GetActor();
        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = order.Id,
            EventType = "CustomerUpdated",
            Description = "Updated customer & shipping details.",
            PreviousValue = JsonSerializer.Serialize(prev),
            NewValue = JsonSerializer.Serialize(new { order.CustomerName, order.CustomerEmail, order.ShippingAddress }),
            PerformedBy = actorName,
            IsInternal = true,
        });
        await db.SaveChangesAsync();
        await audit.LogAsync("Updated", "Order", order.Id.ToString(), "Orders", $"Updated customer/address on order #{order.Id}.", prev, new { order.CustomerName, order.CustomerEmail, order.ShippingAddress });
        return Ok(new { order.Id, order.CustomerName, order.CustomerEmail, order.ShippingAddress });
    }

    // POST /api/admin/orders/{id}/resend-confirmation
    [HttpPost("orders/{id:int}/resend-confirmation")]
    public async Task<IActionResult> ResendOrderConfirmation(int id)
    {
        var order = await db.Orders.Include(o => o.Items).ThenInclude(i => i.Product).FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound(new { message = "Order not found." });
        if (string.IsNullOrWhiteSpace(order.CustomerEmail))
            return BadRequest(new { message = "Order has no customer email address." });

        var trackUrl = $"{(config["Frontend:Url"] ?? "http://localhost:5173").TrimEnd('/')}/track-order";
        var tpl = EmailTemplates.OrderPlaced(order.Id, order.CustomerName, order.Total, order.ShippingCost, order.TaxAmount, order.Discount, order.PaymentMethod, trackUrl);
        await emailService.SendAsync(new EmailMessage([order.CustomerEmail], tpl.Subject, tpl.Html, tpl.Text));

        var (_, actorName, _, _, _) = audit.GetActor();
        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = order.Id,
            EventType = "NotificationSent",
            Description = $"Resent order confirmation email to {order.CustomerEmail}.",
            PerformedBy = actorName,
            IsInternal = true,
        });
        await db.SaveChangesAsync();
        return Ok(new { message = $"Confirmation email sent to {order.CustomerEmail}." });
    }

    // POST /api/admin/orders/{id}/refund
    [HttpPost("orders/{id:int}/refund")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RefundOrder(int id, [FromBody] RefundOrderRequest? req = null)
    {
        var order = await db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound(new { message = "Order not found." });
        if (order.PaymentStatus == "Refunded")
            return BadRequest(new { message = "Order is already refunded." });

        if (string.Equals(order.PaymentMethod, "stripe", StringComparison.OrdinalIgnoreCase))
        {
            var secret = config["Stripe:SecretKey"];
            if (string.IsNullOrWhiteSpace(secret) || secret.StartsWith("sk_test_REPLACE") || string.IsNullOrWhiteSpace(order.StripePaymentIntentId))
                return BadRequest(new { message = "Stripe refund requires a configured Stripe SecretKey and a valid Stripe PaymentIntentId." });

            Stripe.StripeConfiguration.ApiKey = secret;
            var refundSvc = new Stripe.RefundService();
            await refundSvc.CreateAsync(new Stripe.RefundCreateOptions { PaymentIntent = order.StripePaymentIntentId });
        }

        var (_, actorName, _, _, _) = audit.GetActor();
        var prevPay = order.PaymentStatus;
        var prevStatus = order.Status;
        order.PaymentStatus = "Refunded";
        if (order.Status != "Cancelled")
        {
            order.Status = "Cancelled";
            foreach (var item in order.Items)
            {
                var prod = await db.Products.FindAsync(item.ProductId);
                if (prod is not null)
                {
                    var prevQty = prod.Stock;
                    prod.Stock += item.Qty;
                    if (prod.Sold >= item.Qty) prod.Sold -= item.Qty;
                    db.StockMovements.Add(new StockMovement
                    {
                        ProductId = prod.Id,
                        PreviousQty = prevQty,
                        QtyChange = item.Qty,
                        NewQty = prod.Stock,
                        MovementType = "RefundRestock",
                        ReferenceOrderId = order.Id,
                        PerformedBy = actorName,
                        Reason = req?.Reason ?? $"Order #{order.Id} refunded",
                    });
                }
            }
        }

        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = order.Id,
            EventType = "Refunded",
            Description = $"Order refunded ({order.Total:C}). {req?.Reason}".Trim(),
            PreviousValue = $"{prevStatus} / {prevPay}",
            NewValue = "Cancelled / Refunded",
            PerformedBy = actorName,
            IsInternal = false,
        });
        await db.SaveChangesAsync();
        await audit.LogAsync("Refunded", "Order", order.Id.ToString(), "Orders", $"Refunded order #{order.Id} ({order.Total:C}).", new { prevStatus, prevPay }, new { order.Status, order.PaymentStatus });

        if (!string.IsNullOrWhiteSpace(order.CustomerEmail))
        {
            var tpl = EmailTemplates.RefundConfirmed(order.Id, order.CustomerName, order.Total, req?.Reason);
            var to = order.CustomerEmail;
            _ = Task.Run(async () => { try { await emailService.SendAsync(new EmailMessage([to], tpl.Subject, tpl.Html, tpl.Text)); } catch { } });
        }

        return Ok(new { order.Id, order.Status, order.PaymentStatus });
    }

    public record UpdateOrderCustomerRequest(string? CustomerName, string? CustomerEmail, string? ShippingAddress);
    public record RefundOrderRequest(string? Reason = null);

    // GET /api/admin/users/{id}/crm
    [HttpGet("users/{id}/crm")]
    public async Task<IActionResult> GetUserCrm(string id)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user is null) return NotFound(new { message = "User not found." });

        var orders = await db.Orders
            .Where(o => o.UserId == id || o.CustomerEmail == user.Email)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        var validOrders = orders.Where(o => o.Status != "Cancelled" && o.PaymentStatus != "Refunded").ToList();
        var totalSpent = validOrders.Sum(o => o.Total);
        var aov = validOrders.Count > 0 ? Math.Round(totalSpent / validOrders.Count, 2) : 0m;
        var noteRow = await db.AppSettings.FirstOrDefaultAsync(s => s.Key == $"crm.notes.{id}");

        return Ok(new
        {
            user.Id,
            user.FullName,
            user.Email,
            user.CreatedAt,
            totalOrders = orders.Count,
            validOrders = validOrders.Count,
            refundedOrders = orders.Count(o => o.PaymentStatus == "Refunded"),
            totalSpent,
            avgOrderValue = aov,
            firstPurchaseAt = orders.LastOrDefault()?.CreatedAt,
            lastPurchaseAt = orders.FirstOrDefault()?.CreatedAt,
            lastAddress = orders.FirstOrDefault()?.ShippingAddress ?? string.Empty,
            notes = noteRow?.Value ?? string.Empty,
            orders = orders.Select(o => new { o.Id, o.Status, o.PaymentStatus, o.PaymentMethod, o.Total, o.CreatedAt }),
        });
    }

    [HttpPut("users/{id}/notes")]
    public async Task<IActionResult> SaveUserNotes(string id, [FromBody] SaveNotesRequest req)
    {
        var key = $"crm.notes.{id}";
        var row = await db.AppSettings.FirstOrDefaultAsync(s => s.Key == key);
        if (row is null) db.AppSettings.Add(new AppSetting { Key = key, Value = req.Notes ?? string.Empty });
        else row.Value = req.Notes ?? string.Empty;
        await db.SaveChangesAsync();
        return Ok(new { notes = req.Notes ?? string.Empty });
    }
    public record SaveNotesRequest(string? Notes);

    // PUT /api/admin/orders/{id}/status
    [HttpPut("orders/{id:int}/status")]
    public async Task<IActionResult> SetOrderStatus(int id, [FromBody] SetStatusRequest req)
    {
        var order = await db.Orders.FindAsync(id);
        if (order is null) return NotFound(new { message = "Order not found." });

        var newStatus = (req.Status ?? string.Empty).Trim();
        if (!IsValidStatus(newStatus))
            return BadRequest(new { message = $"Invalid status '{newStatus}'. Allowed: {string.Join(", ", ValidStatuses)}." });

        if (!IsValidTransition(order.Status, newStatus))
            return BadRequest(new { message = $"Cannot transition order {id} from '{order.Status}' to '{newStatus}'." });

        // Prevent repeated cancellation from restoring inventory multiple times
        if (order.Status == "Cancelled" && newStatus == "Cancelled")
            return BadRequest(new { message = $"Order {id} is already cancelled." });

        // Restore stock and coupon usage when cancelling an order
        if (newStatus == "Cancelled" && order.Status != "Cancelled")
        {
            var orderWithItems = await db.Orders
                .Include(o => o.Items)
                .FirstOrDefaultAsync(o => o.Id == id);

            if (orderWithItems is not null)
            {
                foreach (var item in orderWithItems.Items)
                {
                    var product = await db.Products.FindAsync(item.ProductId);
                    if (product is not null)
                    {
                        product.Stock += item.Qty;
                        product.Sold = Math.Max(0, product.Sold - item.Qty);
                    }
                }

                if (!string.IsNullOrWhiteSpace(order.CouponCode))
                {
                    var coupon = await db.Coupons
                        .FirstOrDefaultAsync(c => c.Code == order.CouponCode);
                    if (coupon is not null && coupon.UsageCount > 0)
                    {
                        coupon.UsageCount--;
                    }
                }
            }
        }

        var prevStatus = order.Status;
        order.Status = newStatus;

        if (!string.IsNullOrWhiteSpace(req.Carrier))
            order.Carrier = req.Carrier.Trim();
        if (!string.IsNullOrWhiteSpace(req.TrackingNumber))
            order.TrackingNumber = req.TrackingNumber.Trim();

        if (newStatus == "Shipped")
        {
            order.ShippedAt ??= DateTime.UtcNow;
            if (order.FulfillmentStatus is "Unfulfilled" or "Processing" or "ReadyToShip")
                order.FulfillmentStatus = "Shipped";
        }
        else if (newStatus == "Delivered")
        {
            order.DeliveredAt ??= DateTime.UtcNow;
            order.FulfillmentStatus = "Delivered";
        }

        var (_, actorName, _, _, _) = audit.GetActor();
        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = order.Id,
            EventType = "StatusChanged",
            PreviousValue = prevStatus,
            NewValue = newStatus,
            Description = $"Status changed from {prevStatus} to {newStatus}" +
                (!string.IsNullOrWhiteSpace(order.Carrier) ? $" · Courier: {order.Carrier}" : "") +
                (!string.IsNullOrWhiteSpace(order.TrackingNumber) ? $" · Tracking: {order.TrackingNumber}" : ""),
            PerformedBy = actorName,
            IsInternal = false,
            CreatedAt = DateTime.UtcNow,
        });

        await db.SaveChangesAsync();

        if (!string.Equals(prevStatus, newStatus, StringComparison.OrdinalIgnoreCase) &&
            !string.IsNullOrWhiteSpace(order.CustomerEmail))
        {
            var trackUrl = $"{(config["Frontend:Url"] ?? "http://localhost:5173").TrimEnd('/')}/track-order";
            var tpl = EmailTemplates.OrderStatusChanged(order.Id, order.CustomerName, newStatus, order.TrackingNumber, order.Carrier, trackUrl);
            var to = order.CustomerEmail;
            _ = Task.Run(async () => { try { await emailService.SendAsync(new EmailMessage([to], tpl.Subject, tpl.Html, tpl.Text)); } catch { } });
        }

        return Ok(new { message = $"Order {id} status set to '{newStatus}'." });
    }

    private static readonly string[] ValidStatuses = { "Pending", "Processing", "Shipped", "Delivered", "Cancelled" };

    private static bool IsValidStatus(string status) => ValidStatuses.Contains(status);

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

    // ── Products (simple CRUD) ────────────────────────────────────────────

    // GET /api/admin/products
    [HttpGet("products")]
    public async Task<IActionResult> GetAdminProducts()
    {
        var products = await db.Products
            .Include(p => p.Brand)
            .Include(p => p.ProductCategories).ThenInclude(pc => pc.Category)
            .OrderByDescending(p => p.Id)
            .ToListAsync();
        var allCats = await db.Categories.ToListAsync();
        return Ok(new { items = products.Select(p => ProductMapper.ToDto(p, allCats)) });
    }

    // POST /api/admin/products
    [HttpPost("products")]
    public async Task<IActionResult> CreateProduct([FromBody] ProductWriteRequest req)
    {
        if (req.BrandId.HasValue)
        {
            var brand = await db.Brands.FirstOrDefaultAsync(b => b.Id == req.BrandId.Value && !b.IsDeleted);
            if (brand is null) return BadRequest(new { message = "Selected brand does not exist." });
            if (!brand.IsActive) return BadRequest(new { message = $"Brand '{brand.Name}' is inactive and cannot be assigned to a new product." });
        }

        var sku = string.IsNullOrWhiteSpace(req.Sku) ? await GenerateUniqueFiveDigitSkuAsync() : req.Sku.Trim();
        if (!Regex.IsMatch(sku, @"^\d{4,12}$"))
            return BadRequest(new { message = "SKU must be at least 4 digits (4–12 digits, e.g. 1042 or 10428)." });
        if (await db.Products.AnyAsync(p => p.Sku == sku))
            return BadRequest(new { message = $"SKU '{sku}' is already in use by another product." });

        var product = new Product
        {
            Title          = req.Title.Trim(),
            Sku            = sku,
            Description    = req.Description ?? string.Empty,
            Price          = req.Price,
            OldPrice       = req.OldPrice,
            Discount       = Math.Clamp(req.Discount, 0, 100),
            Stock          = Math.Max(0, req.Stock),
            FreeShipping   = req.FreeShipping,
            IsHot          = req.IsHot,
            IsFeatured     = req.IsFeatured,
            IsNew          = req.IsNew,
            Image          = req.Image ?? string.Empty,
            ColorsJson     = string.IsNullOrWhiteSpace(req.ColorsJson) ? "[]" : req.ColorsJson,
            SizesJson      = string.IsNullOrWhiteSpace(req.SizesJson) ? "[]" : req.SizesJson,
            CategorySlug   = req.CategorySlug.Trim(),
            CategoryName   = await CategoryNameAsync(req.CategorySlug.Trim()),
            Slug           = await UniqueSlugAsync(req.Title.Trim()),
            PriceTiersJson    = NormalizeTiers(req.PriceTiersJson),
            VariantPricesJson = NormalizeTiers(req.VariantPricesJson),
            VideoUrl          = string.IsNullOrWhiteSpace(req.VideoUrl) ? null : req.VideoUrl.Trim(),
            BrandId           = req.BrandId
        };
        db.Products.Add(product);
        await db.SaveChangesAsync();
        await SyncProductCategoriesAsync(product, req.CategorySlugs);
        return CreatedAtAction(nameof(CatalogController.GetProduct), "Catalog",
            new { id = product.Id }, new { product.Id, product.Sku });
    }

    // PUT /api/admin/products/{id}
    [HttpPut("products/{id:int}")]
    public async Task<IActionResult> UpdateProduct(int id, [FromBody] ProductWriteRequest req)
    {
        var product = await db.Products
            .Include(p => p.Brand)
            .Include(p => p.ProductCategories)
            .FirstOrDefaultAsync(p => p.Id == id);
        if (product is null) return NotFound(new { message = "Product not found." });

        if (req.BrandId.HasValue)
        {
            var brand = await db.Brands.FirstOrDefaultAsync(b => b.Id == req.BrandId.Value && !b.IsDeleted);
            if (brand is null) return BadRequest(new { message = "Selected brand does not exist." });
            if (!brand.IsActive && product.BrandId != req.BrandId.Value)
                return BadRequest(new { message = $"Brand '{brand.Name}' is inactive and cannot be newly assigned." });
        }

        var rawSku = req.Sku is null ? product.Sku : req.Sku.Trim();
        var sku = string.IsNullOrWhiteSpace(rawSku) ? await GenerateUniqueFiveDigitSkuAsync() : rawSku;
        if (!Regex.IsMatch(sku, @"^\d{4,12}$"))
            return BadRequest(new { message = "SKU must be at least 4 digits (4–12 digits, e.g. 1042 or 10428)." });
        if (await db.Products.AnyAsync(p => p.Sku == sku && p.Id != id))
            return BadRequest(new { message = $"SKU '{sku}' is already in use by another product." });

        product.Title          = req.Title.Trim();
        product.Sku            = sku;
        product.Description    = req.Description ?? string.Empty;
        product.Price          = req.Price;
        product.OldPrice       = req.OldPrice;
        product.Discount       = Math.Clamp(req.Discount, 0, 100);
        product.Stock          = Math.Max(0, req.Stock);
        product.FreeShipping   = req.FreeShipping;
        product.IsHot          = req.IsHot;
        product.IsFeatured     = req.IsFeatured;
        product.IsNew          = req.IsNew;
        product.Image          = req.Image ?? product.Image ?? string.Empty;
        product.ColorsJson     = string.IsNullOrWhiteSpace(req.ColorsJson) ? "[]" : req.ColorsJson;
        product.SizesJson      = string.IsNullOrWhiteSpace(req.SizesJson) ? "[]" : req.SizesJson;
        product.CategorySlug   = req.CategorySlug.Trim();
        product.CategoryName   = await CategoryNameAsync(req.CategorySlug.Trim());
        product.Slug           = await UniqueSlugAsync(req.Title.Trim(), product.Id);
        product.PriceTiersJson = req.PriceTiersJson is null
            ? product.PriceTiersJson
            : NormalizeTiers(req.PriceTiersJson);
        product.VariantPricesJson = req.VariantPricesJson is null
            ? product.VariantPricesJson
            : NormalizeTiers(req.VariantPricesJson);
        product.VideoUrl       = req.VideoUrl is null
            ? product.VideoUrl
            : (string.IsNullOrWhiteSpace(req.VideoUrl) ? null : req.VideoUrl.Trim());
        product.BrandId        = req.BrandId;

        await db.SaveChangesAsync();
        await SyncProductCategoriesAsync(product, req.CategorySlugs);
        return NoContent();
    }

    private async Task<string> GenerateUniqueFiveDigitSkuAsync()
    {
        var existing = (await db.Products
            .Where(p => p.Sku != null)
            .Select(p => p.Sku!)
            .ToListAsync())
            .ToHashSet();

        for (int i = 0; i < 100; i++)
        {
            var candidate = Random.Shared.Next(10000, 100000).ToString();
            if (!existing.Contains(candidate))
                return candidate;
        }

        for (int n = 10000; n < 100000; n++)
        {
            var candidate = n.ToString();
            if (!existing.Contains(candidate))
                return candidate;
        }
        return Random.Shared.Next(10000, 100000).ToString();
    }

    // PUT /api/admin/products/bulk-brand
    [HttpPut("products/bulk-brand")]
    public async Task<IActionResult> BulkAssignBrand([FromBody] BulkBrandAssignRequest req)
    {
        if (req.ProductIds is null || req.ProductIds.Count == 0)
            return BadRequest(new { message = "No products selected." });

        if (req.BrandId.HasValue)
        {
            var brand = await db.Brands.FirstOrDefaultAsync(b => b.Id == req.BrandId.Value && !b.IsDeleted);
            if (brand is null) return BadRequest(new { message = "Selected brand does not exist." });
            if (!brand.IsActive) return BadRequest(new { message = $"Brand '{brand.Name}' is inactive and cannot be assigned." });
        }

        var products = await db.Products.Where(p => req.ProductIds.Contains(p.Id)).ToListAsync();
        foreach (var p in products) p.BrandId = req.BrandId;
        await db.SaveChangesAsync();

        await audit.LogAsync("BulkUpdated", "Product", string.Join(",", req.ProductIds.Take(10)), "Products",
            $"Bulk assigned BrandId={(req.BrandId?.ToString() ?? "None")} to {products.Count} product(s).");
        return Ok(new { updated = products.Count });
    }

    public record BulkBrandAssignRequest(List<int> ProductIds, int? BrandId);
    public record BulkIdsRequest(List<int> Ids);
    public record BulkFreeShippingRequest(List<int> ProductIds, bool FreeShipping);
    public record BulkActionRequest(List<int> Ids, string Action);

    // POST /api/admin/products/bulk-delete
    [HttpPost("products/bulk-delete")]
    public async Task<IActionResult> BulkDeleteProducts([FromBody] BulkIdsRequest req)
    {
        if (req.Ids is null || req.Ids.Count == 0)
            return BadRequest(new { message = "No products selected." });

        var referencedIds = (await db.OrderItems
            .Where(oi => req.Ids.Contains(oi.ProductId))
            .Select(oi => oi.ProductId)
            .Distinct()
            .ToListAsync()).ToHashSet();

        var deletable = await db.Products
            .Where(p => req.Ids.Contains(p.Id) && !referencedIds.Contains(p.Id))
            .ToListAsync();

        if (deletable.Count > 0)
        {
            var delIds = deletable.Select(p => p.Id).ToList();
            var images = await db.ProductImages.Where(i => delIds.Contains(i.ProductId)).Select(i => i.Url).ToListAsync();
            foreach (var url in images)
            {
                if (!string.IsNullOrWhiteSpace(url) && url.StartsWith("/api/images/"))
                    await storage.DeleteAsync(url);
            }
            db.Products.RemoveRange(deletable);
            await db.SaveChangesAsync();
            await audit.LogAsync("BulkDeleted", "Product", string.Join(",", delIds.Take(10)), "Products",
                $"Bulk deleted {deletable.Count} product(s); skipped {referencedIds.Count} referenced by orders.");
        }

        return Ok(new { deleted = deletable.Count, skipped = referencedIds.Count });
    }

    // PUT /api/admin/products/bulk-free-shipping
    [HttpPut("products/bulk-free-shipping")]
    public async Task<IActionResult> BulkToggleFreeShipping([FromBody] BulkFreeShippingRequest req)
    {
        if (req.ProductIds is null || req.ProductIds.Count == 0)
            return BadRequest(new { message = "No products selected." });

        var products = await db.Products.Where(p => req.ProductIds.Contains(p.Id)).ToListAsync();
        foreach (var p in products) p.FreeShipping = req.FreeShipping;
        await db.SaveChangesAsync();
        await audit.LogAsync("BulkUpdated", "Product", string.Join(",", req.ProductIds.Take(10)), "Products",
            $"Bulk set FreeShipping={req.FreeShipping} on {products.Count} product(s).");
        return Ok(new { updated = products.Count });
    }

    // DELETE /api/admin/products/{id}
    [HttpDelete("products/{id:int}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound(new { message = "Product not found." });

        // Preserve historical order information — do not delete products referenced by orders.
        var itemCount = await db.OrderItems.CountAsync(oi => oi.ProductId == id);
        if (itemCount > 0)
            return BadRequest(new
            {
                message = $"Cannot delete product '{product.Title}' — {itemCount} order item(s) reference it. Orders must retain their historical product data."
            });

        // Delete associated image files from disk before removing the product (EF cascade deletes the DB records).
        var images = await db.ProductImages
            .Where(i => i.ProductId == id)
            .Select(i => i.Url)
            .ToListAsync();

        foreach (var url in images)
        {
            if (!string.IsNullOrWhiteSpace(url))
            {
                try { await storage.DeleteAsync(url); }
                catch { /* best-effort: file may already be gone or unreadable */ }
            }
        }

        db.Products.Remove(product);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // ── Categories ──────────────────────────────────────────────────────

    // GET /api/admin/categories
    [HttpGet("categories")]
    public async Task<IActionResult> GetCategoriesAdmin()
    {
        var cats = await db.Categories
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Name)
            .ToListAsync();
        return Ok(cats.Select(c => new
        {
            c.Id, c.Slug, c.Name, c.Icon, c.SizesJson,
            c.DiscountPercent, c.DiscountActive,
            c.ParentId, c.Description, c.DisplayOrder, c.ImageUrl
        }));
    }

    // POST /api/admin/categories
    [HttpPost("categories")]
    public async Task<IActionResult> CreateCategory([FromBody] CategoryWriteRequest req)
    {
        var cat = new Category
        {
            Slug            = Slugify(req.Name),
            Name            = req.Name,
            Icon            = req.Icon,
            SizesJson       = JsonSerializer.Serialize(req.Sizes ?? new List<string>()),
            DiscountPercent = Math.Clamp(req.DiscountPercent, 0m, 100m),
            DiscountActive  = req.DiscountActive,
            ParentId        = req.ParentId,
            Description     = (req.Description ?? string.Empty).Trim(),
            DisplayOrder    = req.DisplayOrder,
            ImageUrl        = (req.ImageUrl ?? string.Empty).Trim(),
        };
        db.Categories.Add(cat);
        await db.SaveChangesAsync();
        return Ok(new { cat.Id, cat.Slug, cat.DiscountPercent, cat.DiscountActive, cat.ParentId, cat.ImageUrl });
    }

    // PUT /api/admin/categories/{id}
    [HttpPut("categories/{id:int}")]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] CategoryWriteRequest req)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound(new { message = "Category not found." });

        cat.Slug            = Slugify(req.Name);
        cat.Name            = req.Name;
        cat.Icon            = req.Icon;
        cat.SizesJson       = JsonSerializer.Serialize(req.Sizes ?? new List<string>());
        cat.DiscountPercent = Math.Clamp(req.DiscountPercent, 0m, 100m);
        cat.DiscountActive  = req.DiscountActive;
        cat.ParentId        = req.ParentId == id ? null : req.ParentId;
        cat.Description     = (req.Description ?? string.Empty).Trim();
        cat.DisplayOrder    = req.DisplayOrder;
        if (req.ImageUrl is not null) cat.ImageUrl = req.ImageUrl.Trim();

        await db.SaveChangesAsync();
        return NoContent();
    }

    // POST /api/admin/upload-image — general image upload for site logo, favicon, brands, etc.
    [HttpPost("upload-image")]
    public async Task<IActionResult> UploadSiteAssetImage([FromForm] IFormFile file)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new { message = "No image provided." });
        try
        {
            var (publicUrl, _) = await storage.UploadAsync(file, HttpContext.RequestAborted);
            return Ok(new { url = publicUrl });
        }
        catch (ImageStorageException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // POST /api/admin/categories/{id}/image — upload single category image
    [HttpPost("categories/{id:int}/image")]
    public async Task<IActionResult> UploadCategoryImage(int id, [FromForm] IFormFile file)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound(new { message = "Category not found." });
        if (file is null || file.Length == 0) return BadRequest(new { message = "No image provided." });

        try
        {
            var (publicUrl, _) = await storage.UploadAsync(file, HttpContext.RequestAborted);
            cat.ImageUrl = publicUrl;
            await db.SaveChangesAsync();
            return Ok(new { imageUrl = cat.ImageUrl });
        }
        catch (ImageStorageException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // DELETE /api/admin/categories/{id}/image — remove category image
    [HttpDelete("categories/{id:int}/image")]
    public async Task<IActionResult> DeleteCategoryImage(int id)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound(new { message = "Category not found." });
        cat.ImageUrl = string.Empty;
        await db.SaveChangesAsync();
        return NoContent();
    }

    // DELETE /api/admin/categories/{id}
    [HttpDelete("categories/{id:int}")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound(new { message = "Category not found." });

        // Prevent orphaning products that reference this category.
        var productCount = await db.Products.CountAsync(p => p.CategorySlug == cat.Slug);
        if (productCount > 0)
            return BadRequest(new
            {
                message = $"Cannot delete category '{cat.Name}' — {productCount} product(s) still reference it. Reassign or delete those products first."
            });

        db.Categories.Remove(cat);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // POST /api/admin/categories/bulk-delete
    [HttpPost("categories/bulk-delete")]
    public async Task<IActionResult> BulkDeleteCategories([FromBody] BulkIdsRequest req)
    {
        if (req.Ids is null || req.Ids.Count == 0)
            return BadRequest(new { message = "No categories selected." });

        var cats = await db.Categories.Where(c => req.Ids.Contains(c.Id)).ToListAsync();
        int deleted = 0, skipped = 0;
        foreach (var cat in cats)
        {
            var hasProducts = await db.Products.AnyAsync(p => p.CategorySlug == cat.Slug);
            var hasChildren = await db.Categories.AnyAsync(c => c.ParentId == cat.Id);
            if (hasProducts || hasChildren) { skipped++; continue; }
            db.Categories.Remove(cat);
            deleted++;
        }
        await db.SaveChangesAsync();
        if (deleted > 0)
            await audit.LogAsync("BulkDeleted", "Category", string.Join(",", req.Ids.Take(10)), "Categories",
                $"Bulk deleted {deleted} categories; skipped {skipped}.");
        return Ok(new { deleted, skipped });
    }

    // ── Coupons ─────────────────────────────────────────────────────────

    // GET /api/admin/coupons
    [HttpGet("coupons")]
    public async Task<IActionResult> GetCouponsAdmin()
    {
        var coupons = await db.Coupons.ToListAsync();
        return Ok(coupons.Select(c => new
        {
            c.Id, c.Code, c.Label, c.MinOrderAmount, c.DiscountAmount, c.IsPercentage,
            c.DiscountType, c.MaxDiscountAmount, c.MaxSpend, c.UsageLimitPerUser, c.FreeShipping,
            c.ApplicableCategorySlugsJson, c.ApplicableProductIdsJson, c.ExcludedProductIdsJson,
            c.IsActive, c.ValidFrom, c.ExpiresAt, c.UsageLimit, c.UsageCount
        }));
    }

    // POST /api/admin/coupons
    [HttpPost("coupons")]
    public async Task<IActionResult> CreateCoupon([FromBody] CouponWriteRequest req)
    {
        var dType = string.IsNullOrWhiteSpace(req.DiscountType)
            ? (req.IsPercentage ? "percentage" : "fixed_cart")
            : req.DiscountType.Trim().ToLowerInvariant();

        var coupon = new Coupon
        {
            Code            = req.Code.ToUpper(),
            Label           = req.Label,
            MinOrderAmount  = req.MinOrderAmount,
            DiscountAmount  = req.DiscountAmount,
            IsPercentage    = dType == "percentage",
            DiscountType    = dType,
            MaxDiscountAmount = req.MaxDiscountAmount,
            MaxSpend        = req.MaxSpend,
            UsageLimitPerUser = req.UsageLimitPerUser,
            FreeShipping    = req.FreeShipping,
            ApplicableCategorySlugsJson = string.IsNullOrWhiteSpace(req.ApplicableCategorySlugsJson) ? "[]" : req.ApplicableCategorySlugsJson,
            ApplicableProductIdsJson = string.IsNullOrWhiteSpace(req.ApplicableProductIdsJson) ? "[]" : req.ApplicableProductIdsJson,
            ExcludedProductIdsJson = string.IsNullOrWhiteSpace(req.ExcludedProductIdsJson) ? "[]" : req.ExcludedProductIdsJson,
            IsActive        = req.IsActive,
            ValidFrom       = req.ValidFrom,
            ExpiresAt       = req.ExpiresAt,
            UsageLimit      = req.UsageLimit,
            UsageCount      = 0,
        };
        db.Coupons.Add(coupon);
        await db.SaveChangesAsync();
        return Ok(new { coupon.Id, coupon.Code });
    }

    // PUT /api/admin/coupons/{id}
    [HttpPut("coupons/{id:int}")]
    public async Task<IActionResult> UpdateCoupon(int id, [FromBody] CouponWriteRequest req)
    {
        var coupon = await db.Coupons.FindAsync(id);
        if (coupon is null) return NotFound(new { message = "Coupon not found." });

        var dType = string.IsNullOrWhiteSpace(req.DiscountType)
            ? (req.IsPercentage ? "percentage" : "fixed_cart")
            : req.DiscountType.Trim().ToLowerInvariant();

        coupon.Code            = req.Code.ToUpper();
        coupon.Label           = req.Label;
        coupon.MinOrderAmount  = req.MinOrderAmount;
        coupon.DiscountAmount  = req.DiscountAmount;
        coupon.IsPercentage    = dType == "percentage";
        coupon.DiscountType    = dType;
        coupon.MaxDiscountAmount = req.MaxDiscountAmount;
        coupon.MaxSpend        = req.MaxSpend;
        coupon.UsageLimitPerUser = req.UsageLimitPerUser;
        coupon.FreeShipping    = req.FreeShipping;
        coupon.ApplicableCategorySlugsJson = string.IsNullOrWhiteSpace(req.ApplicableCategorySlugsJson) ? "[]" : req.ApplicableCategorySlugsJson;
        coupon.ApplicableProductIdsJson = string.IsNullOrWhiteSpace(req.ApplicableProductIdsJson) ? "[]" : req.ApplicableProductIdsJson;
        coupon.ExcludedProductIdsJson = string.IsNullOrWhiteSpace(req.ExcludedProductIdsJson) ? "[]" : req.ExcludedProductIdsJson;
        coupon.IsActive        = req.IsActive;
        coupon.ValidFrom       = req.ValidFrom;
        coupon.ExpiresAt       = req.ExpiresAt;
        coupon.UsageLimit      = req.UsageLimit;

        await db.SaveChangesAsync();
        return NoContent();
    }

    // PUT /api/admin/coupons/bulk-action
    [HttpPut("coupons/bulk-action")]
    public async Task<IActionResult> BulkCouponAction([FromBody] BulkActionRequest req)
    {
        if (req.Ids is null || req.Ids.Count == 0)
            return BadRequest(new { message = "No coupons selected." });

        var coupons = await db.Coupons.Where(c => req.Ids.Contains(c.Id)).ToListAsync();
        var action = (req.Action ?? string.Empty).Trim().ToLowerInvariant();
        if (action == "activate")
            foreach (var c in coupons) c.IsActive = true;
        else if (action == "deactivate")
            foreach (var c in coupons) c.IsActive = false;
        else if (action == "delete")
            db.Coupons.RemoveRange(coupons);
        else
            return BadRequest(new { message = "Invalid action. Use activate, deactivate, or delete." });

        await db.SaveChangesAsync();
        await audit.LogAsync("BulkUpdated", "Coupon", string.Join(",", req.Ids.Take(10)), "Coupons",
            $"Bulk action '{action}' on {coupons.Count} coupon(s).");
        return Ok(new { updated = coupons.Count });
    }

    // DELETE /api/admin/coupons/{id}
    [HttpDelete("coupons/{id:int}")]
    public async Task<IActionResult> DeleteCoupon(int id)
    {
        var coupon = await db.Coupons.FindAsync(id);
        if (coupon is null) return NotFound(new { message = "Coupon not found." });
        db.Coupons.Remove(coupon);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // ── Banners ─────────────────────────────────────────────────────────

    // GET /api/admin/banners
    [HttpGet("banners")]
    public async Task<IActionResult> GetBannersAdmin()
    {
        var banners = await db.BannerSlides
            .OrderBy(b => b.SortOrder)
            .ToListAsync();
        return Ok(banners.Select(b => new { b.Id, b.Background, b.Title, b.Subtitle, b.CtaLabel, b.CtaUrl, b.SortOrder, b.IsActive }));
    }

    // POST /api/admin/banners
    [HttpPost("banners")]
    public async Task<IActionResult> CreateBanner([FromBody] BannerWriteRequest req)
    {
        var banner = new BannerSlide
        {
            Background = req.Background,
            Title      = req.Title,
            Subtitle   = req.Subtitle,
            CtaLabel   = req.CtaLabel,
            CtaUrl     = req.CtaUrl,
            SortOrder  = req.SortOrder,
            IsActive   = req.IsActive,
        };
        db.BannerSlides.Add(banner);
        await db.SaveChangesAsync();
        return Ok(new { banner.Id });
    }

    // PUT /api/admin/banners/{id}
    [HttpPut("banners/{id:int}")]
    public async Task<IActionResult> UpdateBanner(int id, [FromBody] BannerWriteRequest req)
    {
        var banner = await db.BannerSlides.FindAsync(id);
        if (banner is null) return NotFound(new { message = "Banner not found." });

        banner.Background = req.Background;
        banner.Title      = req.Title;
        banner.Subtitle   = req.Subtitle;
        banner.CtaLabel   = req.CtaLabel;
        banner.CtaUrl     = req.CtaUrl;
        banner.SortOrder  = req.SortOrder;
        banner.IsActive   = req.IsActive;

        await db.SaveChangesAsync();
        return NoContent();
    }

    // DELETE /api/admin/banners/{id}
    [HttpDelete("banners/{id:int}")]
    public async Task<IActionResult> DeleteBanner(int id)
    {
        var banner = await db.BannerSlides.FindAsync(id);
        if (banner is null) return NotFound(new { message = "Banner not found." });
        db.BannerSlides.Remove(banner);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // ── Reviews ─────────────────────────────────────────────────────────

    // GET /api/admin/reviews
    [HttpGet("reviews")]
    public async Task<IActionResult> GetReviewsAdmin()
    {
        var reviews = await db.ProductReviews
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                r.Id,
                ProductId = r.ProductId,
                ProductTitle = db.Products.Where(p => p.Id == r.ProductId).Select(p => p.Title).FirstOrDefault() ?? ("Product #" + r.ProductId),
                DisplayName = r.DisplayName ?? string.Empty,
                r.Rating,
                Body = r.Body ?? string.Empty,
                ImageUrl = r.ImageUrl ?? string.Empty,
                r.IsApproved,
                r.CreatedAt
            })
            .ToListAsync();
        return Ok(reviews);
    }

    // PUT /api/admin/reviews/{id}/approve
    [HttpPut("reviews/{id:int}/approve")]
    public async Task<IActionResult> ApproveReview(int id)
    {
        var review = await db.ProductReviews.FindAsync(id);
        if (review is null) return NotFound(new { message = "Review not found." });
        review.IsApproved = true;
        await db.SaveChangesAsync();
        await RecomputeProductReviewStatsAsync(review.ProductId);
        return Ok(new { review.Id, review.IsApproved });
    }

    // PUT /api/admin/reviews/{id}/reject
    [HttpPut("reviews/{id:int}/reject")]
    public async Task<IActionResult> RejectReview(int id)
    {
        var review = await db.ProductReviews.FindAsync(id);
        if (review is null) return NotFound(new { message = "Review not found." });
        review.IsApproved = false;
        await db.SaveChangesAsync();
        await RecomputeProductReviewStatsAsync(review.ProductId);
        return Ok(new { review.Id, review.IsApproved });
    }

    // DELETE /api/admin/reviews/{id}
    [HttpDelete("reviews/{id:int}")]
    public async Task<IActionResult> DeleteReview(int id)
    {
        var review = await db.ProductReviews.FindAsync(id);
        if (review is null) return NotFound(new { message = "Review not found." });
        var productId = review.ProductId;
        db.ProductReviews.Remove(review);
        await db.SaveChangesAsync();
        await RecomputeProductReviewStatsAsync(productId);
        return NoContent();
    }

    // PUT /api/admin/reviews/bulk-action
    [HttpPut("reviews/bulk-action")]
    public async Task<IActionResult> BulkReviewAction([FromBody] BulkActionRequest req)
    {
        if (req.Ids is null || req.Ids.Count == 0)
            return BadRequest(new { message = "No reviews selected." });

        var reviews = await db.ProductReviews.Where(r => req.Ids.Contains(r.Id)).ToListAsync();
        var action = (req.Action ?? string.Empty).Trim().ToLowerInvariant();
        var prodIds = reviews.Select(r => r.ProductId).Distinct().ToList();

        if (action == "approve")
            foreach (var r in reviews) r.IsApproved = true;
        else if (action == "reject")
            foreach (var r in reviews) r.IsApproved = false;
        else if (action == "delete")
            db.ProductReviews.RemoveRange(reviews);
        else
            return BadRequest(new { message = "Invalid action. Use approve, reject, or delete." });

        await db.SaveChangesAsync();
        foreach (var pid in prodIds) await RecomputeProductReviewStatsAsync(pid);
        return Ok(new { updated = reviews.Count });
    }

    private async Task RecomputeProductReviewStatsAsync(int productId)
    {
        var product = await db.Products.FindAsync(productId);
        if (product is null) return;
        var stats = await db.ProductReviews
            .Where(r => r.ProductId == productId && r.IsApproved)
            .GroupBy(r => r.ProductId)
            .Select(g => new { Rating = g.Average(r => r.Rating), Count = g.Count() })
            .FirstOrDefaultAsync();
        product.Rating = Math.Round(stats?.Rating ?? 0, 2);
        product.Reviews = stats?.Count ?? 0;
        await db.SaveChangesAsync();
    }

    // ── Reports (Payments, Stock, Sales) ─────────────────────────────────

    [HttpGet("reports")]
    public async Task<IActionResult> GetReports([FromQuery] DateTime? from = null, [FromQuery] DateTime? to = null)
    {
        var ordersQuery = db.Orders.AsQueryable();
        if (from.HasValue) ordersQuery = ordersQuery.Where(o => o.CreatedAt >= from.Value);
        if (to.HasValue) ordersQuery = ordersQuery.Where(o => o.CreatedAt <= to.Value.AddDays(1));

        var orders = await ordersQuery
            .Include(o => o.Items).ThenInclude(i => i.Product).ThenInclude(p => p!.Brand)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        var validOrders = orders.Where(o => o.Status != "Cancelled" && o.PaymentStatus != "Refunded").ToList();
        var refundedOrders = orders.Where(o => o.PaymentStatus == "Refunded").ToList();
        var grossRevenue = orders.Where(o => o.Status != "Cancelled").Sum(o => o.Total);
        var refundedAmount = refundedOrders.Sum(o => o.Total);
        var totalRevenue = validOrders.Sum(o => o.Total);
        var totalDiscounts = validOrders.Sum(o => o.Discount);
        var totalShipping = validOrders.Sum(o => o.ShippingCost);
        var totalTax = validOrders.Sum(o => o.TaxAmount);
        var avgOrderValue = validOrders.Count > 0 ? Math.Round(totalRevenue / validOrders.Count, 2) : 0m;

        var dailySeries = validOrders
            .GroupBy(o => o.CreatedAt.Date)
            .OrderBy(g => g.Key)
            .Select(g => new { Date = g.Key.ToString("yyyy-MM-dd"), Revenue = g.Sum(x => x.Total), Orders = g.Count() })
            .ToList();

        var byBrand = validOrders
            .SelectMany(o => o.Items)
            .GroupBy(i => i.Product?.Brand != null && !i.Product.Brand.IsDeleted ? i.Product.Brand.Name : "Unbranded")
            .Select(g => new { Brand = g.Key, Units = g.Sum(i => i.Qty), Revenue = g.Sum(i => i.Qty * i.UnitPrice) })
            .OrderByDescending(x => x.Revenue)
            .ToList();

        var customerGroups = validOrders
            .GroupBy(o => string.IsNullOrWhiteSpace(o.UserId) ? (o.CustomerEmail ?? "Guest") : o.UserId!)
            .Select(g => new { Key = g.Key, Name = g.First().CustomerName, Email = g.First().CustomerEmail, Orders = g.Count(), Spent = g.Sum(x => x.Total) })
            .ToList();
        var newCustomers = customerGroups.Count(c => c.Orders == 1);
        var returningCustomers = customerGroups.Count(c => c.Orders > 1);
        var topCustomers = customerGroups.OrderByDescending(c => c.Spent).Take(10).ToList();

        var paymentByMethod = orders
            .GroupBy(o => string.IsNullOrWhiteSpace(o.PaymentMethod) ? "cod" : o.PaymentMethod.ToLower())
            .Select(g => new
            {
                Method = g.Key,
                Orders = g.Count(),
                TotalAmount = g.Sum(x => x.Total),
                PaidAmount = g.Where(x => x.PaymentStatus == "Paid").Sum(x => x.Total),
                PendingAmount = g.Where(x => x.PaymentStatus != "Paid" && x.Status != "Cancelled").Sum(x => x.Total),
            }).ToList();

        var paymentByStatus = orders
            .GroupBy(o => string.IsNullOrWhiteSpace(o.PaymentStatus) ? "Pending" : o.PaymentStatus)
            .Select(g => new { Status = g.Key, Count = g.Count(), Amount = g.Sum(x => x.Total) })
            .ToList();

        var products = await db.Products.OrderBy(p => p.Stock).ToListAsync();
        var totalUnits = products.Sum(p => p.Stock);
        var stockValue = products.Sum(p => p.Stock * p.Price);
        var lowStock = products.Where(p => p.Stock > 0 && p.Stock <= 5).Select(p => new { p.Id, p.Title, p.Stock, p.Price, Value = p.Stock * p.Price }).ToList();
        var outOfStock = products.Where(p => p.Stock <= 0).Select(p => new { p.Id, p.Title, p.Stock, p.Price }).ToList();
        var topProducts = products.OrderByDescending(p => p.Sold).Take(10).Select(p => new { p.Id, p.Title, p.Sold, p.Stock, p.Price, Revenue = p.Sold * p.Price }).ToList();

        return Ok(new
        {
            sales = new
            {
                totalOrders = orders.Count,
                activeOrders = validOrders.Count,
                cancelledOrders = orders.Count(o => o.Status == "Cancelled"),
                refundedOrders = refundedOrders.Count,
                grossRevenue,
                refundedAmount,
                totalRevenue,
                totalDiscounts,
                totalShipping,
                totalTax,
                avgOrderValue,
                dailySeries,
            },
            brands = byBrand,
            customers = new { newCustomers, returningCustomers, topCustomers },
            payments = new { byMethod = paymentByMethod, byStatus = paymentByStatus },
            stock = new
            {
                totalProducts = products.Count,
                totalUnits,
                stockValue,
                lowStockCount = lowStock.Count,
                outOfStockCount = outOfStock.Count,
                lowStock,
                outOfStock,
                topProducts,
            },
        });
    }

    // PUT /api/admin/orders/bulk-status
    [HttpPut("orders/bulk-status")]
    public async Task<IActionResult> BulkUpdateOrderStatus([FromBody] BulkOrderStatusRequest req)
    {
        if (req.OrderIds is null || req.OrderIds.Count == 0)
            return BadRequest(new { message = "No orders selected." });

        var orders = await db.Orders.Where(o => req.OrderIds.Contains(o.Id)).ToListAsync();
        int updated = 0;
        foreach (var order in orders)
        {
            if (IsValidTransition(order.Status, req.Status))
            {
                order.Status = req.Status;
                updated++;
            }
        }
        await db.SaveChangesAsync();
        await audit.LogAsync("BulkUpdated", "Order", string.Join(",", req.OrderIds.Take(10)), "Orders",
            $"Bulk updated {updated} orders to '{req.Status}'.");
        return Ok(new { updated, requested = req.OrderIds.Count });
    }

    // GET /api/admin/payments
    [HttpGet("payments")]
    public async Task<IActionResult> GetPaymentsAdmin()
    {
        var list = await db.Orders
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new
            {
                OrderId = o.Id,
                o.CustomerName,
                o.CustomerEmail,
                Method = string.IsNullOrWhiteSpace(o.PaymentMethod) ? "cod" : o.PaymentMethod,
                Status = string.IsNullOrWhiteSpace(o.PaymentStatus) ? "Pending" : o.PaymentStatus,
                OrderStatus = o.Status,
                Amount = o.Total,
                o.Discount,
                o.TaxAmount,
                TransactionId = o.StripePaymentIntentId ?? o.StripeSessionId ?? ("COD-" + o.Id),
                o.PaidAt,
                o.CreatedAt,
            })
            .ToListAsync();
        return Ok(list);
    }

    public record BulkOrderStatusRequest(List<int> OrderIds, string Status);

    // ── Dynamic Role Permissions ─────────────────────────────────────────

    private static readonly Dictionary<string, string[]> DefaultRolePermissions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Admin"] = ["dashboard", "products", "categories", "brands", "inventory", "orders", "coupons", "banners", "reviews", "menus", "pages", "users", "reports", "audit", "support", "settings"],
        ["Editor"] = ["dashboard", "products", "categories", "brands", "inventory", "pages", "menus", "reviews", "banners"],
        ["Customer"] = [],
    };

    [HttpGet("role-permissions")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetRolePermissions()
    {
        var row = await db.AppSettings.FirstOrDefaultAsync(s => s.Key == "auth.role_permissions_json");
        if (row is not null && !string.IsNullOrWhiteSpace(row.Value))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<Dictionary<string, string[]>>(row.Value);
                if (parsed is not null) return Ok(parsed);
            }
            catch { }
        }
        return Ok(DefaultRolePermissions);
    }

    [HttpPut("role-permissions")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> SaveRolePermissions([FromBody] Dictionary<string, string[]> perms)
    {
        perms["Admin"] = DefaultRolePermissions["Admin"];
        var json = JsonSerializer.Serialize(perms);
        var row = await db.AppSettings.FirstOrDefaultAsync(s => s.Key == "auth.role_permissions_json");
        if (row is null)
            db.AppSettings.Add(new AppSetting { Key = "auth.role_permissions_json", Value = json });
        else
            row.Value = json;
        await db.SaveChangesAsync();
        return Ok(perms);
    }

    private static string NormalizeTiers(string? json) => string.IsNullOrWhiteSpace(json) ? "[]" : json;

    private async Task SyncProductCategoriesAsync(Product product, List<string>? categorySlugs)
    {
        var desiredSlugs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (!string.IsNullOrWhiteSpace(product.CategorySlug))
            desiredSlugs.Add(product.CategorySlug);
        if (categorySlugs is not null)
        {
            foreach (var s in categorySlugs)
                if (!string.IsNullOrWhiteSpace(s)) desiredSlugs.Add(s.Trim());
        }

        var existingLinks = await db.ProductCategories
            .Where(pc => pc.ProductId == product.Id)
            .ToListAsync();
        db.ProductCategories.RemoveRange(existingLinks);

        if (desiredSlugs.Count > 0)
        {
            var matchedCats = await db.Categories
                .Where(c => desiredSlugs.Contains(c.Slug))
                .ToListAsync();
            foreach (var cat in matchedCats)
            {
                db.ProductCategories.Add(new ProductCategory
                {
                    ProductId = product.Id,
                    CategoryId = cat.Id,
                });
            }
        }

        await db.SaveChangesAsync();
    }

    private async Task<string> CategoryNameAsync(string slug)
    {
        var cat = await db.Categories.FirstOrDefaultAsync(c => c.Slug == slug);
        return cat?.Name ?? string.Empty;
    }

    /// <summary>
    /// Generates a unique slug for a product, appending -2, -3, ... on collision.
    /// Excludes the given productId (for updates) so a product can keep its own slug.
    /// </summary>
    private async Task<string> UniqueSlugAsync(string title, int? excludeProductId = null)
    {
        var baseSlug = Slugify(title);
        var slug = baseSlug;
        var suffix = 1;

        while (await db.Products.AnyAsync(p => p.Slug == slug && (!excludeProductId.HasValue || p.Id != excludeProductId.Value)))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        return slug;
    }

    private static string Slugify(string title)
    {
        var slug = title.ToLower()
            .Replace("'", "").Replace("’", "")
            .Replace("&", "and");
        slug = Regex.Replace(slug, @"[^a-z0-9]+", "-");
        return slug.Trim('-');
    }
}

public record SetRoleRequest(string Role);
public record RoleWriteRequest(string Name);
public record AdminUserCreateRequest(string FullName, string Email, string Password, string? Role = "Customer");
public record AdminUserUpdateRequest(string FullName, string Email, string? Role = "Customer", string? NewPassword = null, bool IsLocked = false);
public record SetStatusRequest(string Status, string? Carrier = null, string? TrackingNumber = null);
public record ProductWriteRequest(
    string Title,
    string? Description,
    decimal Price,
    decimal OldPrice,
    int Discount,
    int Stock,
    bool FreeShipping,
    string? Image,
    string? ColorsJson,
    string? SizesJson,
    string CategorySlug,
    string? PriceTiersJson,
    List<string>? CategorySlugs = null,
    string? VideoUrl = null,
    string? VariantPricesJson = null,
    int? BrandId = null,
    string? Sku = null,
    bool IsHot = false,
    bool IsFeatured = false,
    bool IsNew = false
);
public record CategoryWriteRequest(string Name, string Icon, List<string>? Sizes, decimal DiscountPercent = 0, bool DiscountActive = false, int? ParentId = null, string? Description = null, int DisplayOrder = 0, string? ImageUrl = null);
public record CouponWriteRequest(
    string Code,
    string Label,
    decimal MinOrderAmount,
    decimal DiscountAmount,
    bool IsPercentage,
    bool IsActive,
    DateTime? ValidFrom,
    DateTime? ExpiresAt,
    int? UsageLimit,
    string? DiscountType = null,
    decimal? MaxDiscountAmount = null,
    decimal? MaxSpend = null,
    int? UsageLimitPerUser = null,
    bool FreeShipping = false,
    string? ApplicableCategorySlugsJson = null,
    string? ApplicableProductIdsJson = null,
    string? ExcludedProductIdsJson = null
);
public record BannerWriteRequest(string Background, string Title, string Subtitle, string CtaLabel, string CtaUrl, int SortOrder, bool IsActive);
