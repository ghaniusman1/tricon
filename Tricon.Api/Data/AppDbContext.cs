using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Models;

namespace Tricon.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser>(options)
{
    public DbSet<Product>       Products       { get; set; } = null!;
    public DbSet<Category>      Categories     { get; set; } = null!;
    public DbSet<ProductCategory> ProductCategories { get; set; } = null!;
    public DbSet<Coupon>        Coupons        { get; set; } = null!;
    public DbSet<Order>         Orders         { get; set; } = null!;
    public DbSet<OrderItem>     OrderItems     { get; set; } = null!;
    public DbSet<BannerSlide>   BannerSlides   { get; set; } = null!;
    public DbSet<ProductReview> ProductReviews { get; set; } = null!;
    public DbSet<AppSetting>    AppSettings    { get; set; } = null!;
public DbSet<StripeEventLog>      StripeEventLogs     { get; set; } = null!;
public DbSet<PasswordResetToken> PasswordResetTokens { get; set; } = null!;
public DbSet<WishlistItem> WishlistItems { get; set; } = null!;
    public DbSet<ProductImage> ProductImages { get; set; } = null!;
    public DbSet<Menu>         Menus         { get; set; } = null!;
    public DbSet<CmsPage>      CmsPages      { get; set; } = null!;
    public DbSet<AuditLog>           AuditLogs           { get; set; } = null!;
    public DbSet<OrderTimelineEvent> OrderTimelineEvents { get; set; } = null!;
    public DbSet<StockMovement>      StockMovements      { get; set; } = null!;
    public DbSet<Brand>              Brands              { get; set; } = null!;
    public DbSet<SupportSubmission>  SupportSubmissions  { get; set; } = null!;
    public DbSet<Shipment>           Shipments           { get; set; } = null!;
    public DbSet<EmailLog>           EmailLogs           { get; set; } = null!;

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // No FK from Product to Category — CategorySlug is a plain string column.
        builder.Entity<Product>().Ignore("Category");

        builder.Entity<Product>()
            .Property(p => p.Price)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Product>()
            .Property(p => p.OldPrice)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Category>()
            .Property(c => c.DiscountPercent)
            .HasColumnType("decimal(5,2)");

        builder.Entity<ProductCategory>()
            .HasKey(pc => new { pc.ProductId, pc.CategoryId });

        builder.Entity<ProductCategory>()
            .HasOne(pc => pc.Product)
            .WithMany(p => p.ProductCategories)
            .HasForeignKey(pc => pc.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ProductCategory>()
            .HasOne(pc => pc.Category)
            .WithMany(c => c.ProductCategories)
            .HasForeignKey(pc => pc.CategoryId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<OrderItem>()
            .Property(oi => oi.UnitPrice)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Order>()
            .Property(o => o.Total)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Coupon>()
            .Property(c => c.MinOrderAmount)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Coupon>()
            .Property(c => c.DiscountAmount)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Coupon>()
            .Property(c => c.MaxDiscountAmount)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Coupon>()
            .Property(c => c.MaxSpend)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Order>()
            .Property(o => o.ShippingCost)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Order>()
            .Property(o => o.Discount)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Product>()
            .HasIndex(p => p.Slug)
            .IsUnique();

        builder.Entity<Product>()
            .HasIndex(p => p.Sku);

        builder.Entity<Product>()
            .HasOne(p => p.Brand)
            .WithMany(b => b.Products)
            .HasForeignKey(p => p.BrandId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<Product>()
            .HasIndex(p => p.BrandId);

        builder.Entity<Brand>()
            .HasIndex(b => b.Slug)
            .IsUnique();

        builder.Entity<Shipment>()
            .Property(s => s.PackageWeight)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Shipment>()
            .Property(s => s.ShippingCost)
            .HasColumnType("decimal(18,2)");

        builder.Entity<Shipment>()
            .HasOne(s => s.Order)
            .WithMany(o => o.Shipments)
            .HasForeignKey(s => s.OrderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<Shipment>()
            .HasIndex(s => s.OrderId);

        builder.Entity<EmailLog>()
            .HasIndex(e => e.Status);

        builder.Entity<ProductReview>()
            .HasIndex(r => new { r.ProductId, r.UserId })
            .IsUnique()
            .HasFilter("[UserId] IS NOT NULL");

        builder.Entity<StripeEventLog>()
            .HasIndex(e => e.EventId)
            .IsUnique();

        builder.Entity<PasswordResetToken>()
            .HasOne(t => t.User)
            .WithMany()
            .HasForeignKey(t => t.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PasswordResetToken>()
            .HasIndex(t => t.TokenHash)
            .IsUnique();

        builder.Entity<PasswordResetToken>()
            .HasIndex(t => t.UserId);

        builder.Entity<WishlistItem>()
            .HasOne(w => w.User)
            .WithMany()
            .HasForeignKey(w => w.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<WishlistItem>()
            .HasOne(w => w.Product)
            .WithMany()
            .HasForeignKey(w => w.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<WishlistItem>()
            .HasIndex(w => new { w.UserId, w.ProductId })
            .IsUnique();

        builder.Entity<ProductImage>()
            .HasOne(i => i.Product)
            .WithMany()
            .HasForeignKey(i => i.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ProductImage>()
            .HasIndex(i => i.ProductId);

        builder.Entity<CmsPage>()
            .HasIndex(p => p.Slug)
            .IsUnique();

        builder.Entity<Menu>()
            .HasIndex(m => m.Location);
    }
}
