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
[Authorize(Roles = "Admin")]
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
    public async Task<IActionResult> GetUsers()
    {
        var users = await userManager.Users.OrderByDescending(u => u.CreatedAt).ToListAsync();
        var result = new List<object>();

        foreach (var u in users)
        {
            var roles = await userManager.GetRolesAsync(u);
            var isLocked = u.LockoutEnd.HasValue && u.LockoutEnd.Value > DateTimeOffset.UtcNow;
            result.Add(new
            {
                u.Id, u.FullName, u.Email, u.CreatedAt,
                IsLocked = isLocked,
                Roles = roles
            });
        }

        return Ok(result);
    }

    // POST /api/admin/users
    [HttpPost("users")]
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
            o.Total, o.ShippingCost, o.Discount, o.Status, o.CreatedAt,
            o.PaymentMethod, o.PaymentStatus, o.PaidAt,
            ItemCount = o.Items.Count
        }));
    }

    // GET /api/admin/orders/{id} — full detail incl. line items, address, payment
    [HttpGet("orders/{id:int}")]
    public async Task<IActionResult> GetOrderDetails(int id)
    {
        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (order is null) return NotFound(new { message = "Order not found." });

        return Ok(new
        {
            order.Id, order.UserId,
            order.CustomerName, order.CustomerEmail,
            order.ShippingAddress, order.CouponCode, order.PaymentMethod,
            order.PaymentStatus, order.PaidAt, order.Discount,
            order.Total, order.ShippingCost, order.Status, order.CreatedAt,
            Items = order.Items.Select(i => new
            {
                i.ProductId,
                Title     = i.Product?.Title,
                i.Size,
                i.Color,
                i.Qty,
                i.UnitPrice
            })
        });
    }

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
        var product = new Product
        {
            Title          = req.Title.Trim(),
            Description    = req.Description ?? string.Empty,
            Price          = req.Price,
            OldPrice       = req.OldPrice,
            Discount       = Math.Clamp(req.Discount, 0, 100),
            Stock          = Math.Max(0, req.Stock),
            FreeShipping   = req.FreeShipping,
            Image          = req.Image ?? string.Empty,
            ColorsJson     = string.IsNullOrWhiteSpace(req.ColorsJson) ? "[]" : req.ColorsJson,
            SizesJson      = string.IsNullOrWhiteSpace(req.SizesJson) ? "[]" : req.SizesJson,
            CategorySlug   = req.CategorySlug.Trim(),
            CategoryName   = await CategoryNameAsync(req.CategorySlug.Trim()),
            Slug           = await UniqueSlugAsync(req.Title.Trim()),
            PriceTiersJson = NormalizeTiers(req.PriceTiersJson),
            VideoUrl       = string.IsNullOrWhiteSpace(req.VideoUrl) ? null : req.VideoUrl.Trim()
        };
        db.Products.Add(product);
        await db.SaveChangesAsync();
        await SyncProductCategoriesAsync(product, req.CategorySlugs);
        return CreatedAtAction(nameof(CatalogController.GetProduct), "Catalog",
            new { id = product.Id }, new { product.Id });
    }

    // PUT /api/admin/products/{id}
    [HttpPut("products/{id:int}")]
    public async Task<IActionResult> UpdateProduct(int id, [FromBody] ProductWriteRequest req)
    {
        var product = await db.Products
            .Include(p => p.ProductCategories)
            .FirstOrDefaultAsync(p => p.Id == id);
        if (product is null) return NotFound(new { message = "Product not found." });

        product.Title          = req.Title.Trim();
        product.Description    = req.Description ?? string.Empty;
        product.Price          = req.Price;
        product.OldPrice       = req.OldPrice;
        product.Discount       = Math.Clamp(req.Discount, 0, 100);
        product.Stock          = Math.Max(0, req.Stock);
        product.FreeShipping   = req.FreeShipping;
        product.Image          = req.Image ?? product.Image ?? string.Empty;
        product.ColorsJson     = string.IsNullOrWhiteSpace(req.ColorsJson) ? "[]" : req.ColorsJson;
        product.SizesJson      = string.IsNullOrWhiteSpace(req.SizesJson) ? "[]" : req.SizesJson;
        product.CategorySlug   = req.CategorySlug.Trim();
        product.CategoryName   = await CategoryNameAsync(req.CategorySlug.Trim());
        product.Slug           = await UniqueSlugAsync(req.Title.Trim(), product.Id);
        product.PriceTiersJson = req.PriceTiersJson is null
            ? product.PriceTiersJson
            : NormalizeTiers(req.PriceTiersJson);
        product.VideoUrl       = req.VideoUrl is null
            ? product.VideoUrl
            : (string.IsNullOrWhiteSpace(req.VideoUrl) ? null : req.VideoUrl.Trim());

        await db.SaveChangesAsync();
        await SyncProductCategoriesAsync(product, req.CategorySlugs);
        return NoContent();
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
        // Project with COALESCE so legacy NULL UserId/DisplayName/Body never throw
        // during entity materialization into non-nullable strings.
        var reviews = await db.ProductReviews
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                r.Id,
                ProductId = r.ProductId,
                DisplayName = r.DisplayName ?? string.Empty,
                r.Rating,
                Body = r.Body ?? string.Empty,
                r.CreatedAt
            })
            .ToListAsync();
        return Ok(reviews);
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

        var product = await db.Products.FindAsync(productId);
        if (product is not null)
        {
            var stats = await db.ProductReviews
                .Where(r => r.ProductId == productId)
                .GroupBy(r => r.ProductId)
                .Select(g => new { Rating = g.Average(r => r.Rating), Count = g.Count() })
                .FirstOrDefaultAsync();
            product.Rating = Math.Round(stats?.Rating ?? 0, 2);
            product.Reviews = stats?.Count ?? 0;
            await db.SaveChangesAsync();
        }
        return NoContent();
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
public record SetStatusRequest(string Status);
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
    string? VideoUrl = null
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
