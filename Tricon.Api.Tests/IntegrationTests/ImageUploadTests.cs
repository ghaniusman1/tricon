using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Tricon.Api.Controllers;
using Tricon.Api.Data;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Tricon.Api.Services;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class ImageUploadTests : SqliteTestBase
{
    private readonly string _storageRoot;
    private readonly IImageStorageService _storage;

    public ImageUploadTests()
    {
        _storageRoot = Path.Combine(Path.GetTempPath(), $"tricon-img-{Guid.NewGuid():N}");
        Directory.CreateDirectory(_storageRoot);

        var env = new Mock<IWebHostEnvironment>();
        env.Setup(e => e.ContentRootPath).Returns(Path.GetTempPath());

        var options = Options.Create(new ImageStorageOptions
        {
            StoragePath = Path.GetFileName(_storageRoot),
            MaxSizeBytes = 5L * 1024 * 1024,
            BaseUrl = "/api/images"
        });

        _storage = new FileSystemImageStorageService(
            options, env.Object, NullLogger<FileSystemImageStorageService>.Instance);
    }

    private ProductImagesController ImageController(string? role = null, string? userId = null)
    {
        var controller = new ProductImagesController(Db, _storage);
        SetUser(controller, role, userId);
        return controller;
    }

    private AdminController AdminController(string? role = "Admin", string? userId = "admin-1")
    {
        var audit = new AuditService(Db, new HttpContextAccessor());
        var email = new Moq.Mock<Tricon.Api.Email.IEmailService>().Object;
        var config = new Microsoft.Extensions.Configuration.ConfigurationBuilder().Build();
        var controller = new AdminController(Db, null!, null!, _storage, email, config, audit);
        SetUser(controller, role, userId);
        return controller;
    }

    private WishlistController WishlistController(string userId = "wl-user-1")
    {
        var controller = new WishlistController(Db);
        SetUser(controller, null, userId);
        return controller;
    }

    private CatalogController CreateCatalogController() => new(Db, _storage);

    private static void SetUser(ControllerBase controller, string? role, string? userId)
    {
        var claims = new List<Claim>();
        if (!string.IsNullOrEmpty(userId))
        {
            claims.Add(new Claim(ClaimTypes.NameIdentifier, userId));
            claims.Add(new Claim(ClaimTypes.Name, "test@tricon.test"));
        }
        if (!string.IsNullOrEmpty(role))
            claims.Add(new Claim(ClaimTypes.Role, role));
        var identity = new ClaimsIdentity(claims, claims.Count > 0 ? "TestAuth" : null);
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
    }

    private static IFormFile FormFile(string fileName, string contentType, byte[] content)
    {
        var ms = new MemoryStream(content);
        var file = new FormFile(ms, 0, content.Length, "file", fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType,
        };
        return file;
    }

    private static byte[] JpegBytes() => new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01 };
    private static byte[] PngBytes() => new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
    private static byte[] WebPBytes() => new byte[] { 0x52, 0x49, 0x46, 0x46, 0x1C, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50 };
    private static byte[] TextBytes() => System.Text.Encoding.UTF8.GetBytes("this is not an image");

    private async Task<Product> SeedProduct(string title = "Test Product", string slug = "test-product")
        => await SeedProductAsync(title, slug, 10m, 5);

    private static List<(int Id, string Url, bool IsPrimary, int SortOrder)> ImageList(OkObjectResult ok)
    {
        var val = ok.Value!;
        var imagesProp = val.GetType().GetProperty("images")!;
        var images = (IEnumerable<object>)imagesProp.GetValue(val)!;
        var result = new List<(int Id, string Url, bool IsPrimary, int SortOrder)>();
        foreach (var img in images)
        {
            result.Add((
                (int)img.GetType().GetProperty("Id")!.GetValue(img)!,
                (string)img.GetType().GetProperty("Url")!.GetValue(img)!,
                (bool)img.GetType().GetProperty("IsPrimary")!.GetValue(img)!,
                (int)img.GetType().GetProperty("SortOrder")!.GetValue(img)!
            ));
        }
        return result;
    }

    // ─── TASK 1: Image upload tests ───

    [Fact]
    public async Task Admin_can_upload_valid_jpeg()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection { FormFile("photo.jpg", "image/jpeg", JpegBytes()) };
        var result = await ImageController("Admin").Upload(product.Id, files);

        var ok = Assert.IsType<OkObjectResult>(result);
        var images = ImageList(ok);
        Assert.Single(images);
        Assert.True(images[0].IsPrimary);
        Assert.Equal(0, images[0].SortOrder);

        var stored = Path.Combine(_storageRoot, Path.GetFileName((string)images[0].Url));
        Assert.True(File.Exists(stored));
        Assert.Equal(1, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
    }

    [Fact]
    public async Task Admin_can_upload_valid_png()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection { FormFile("photo.png", "image/png", PngBytes()) };
        var result = await ImageController("Admin").Upload(product.Id, files);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal(1, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
    }

    [Fact]
    public async Task Admin_can_upload_valid_webp()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection { FormFile("photo.webp", "image/webp", WebPBytes()) };
        var result = await ImageController("Admin").Upload(product.Id, files);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal(1, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
    }

    [Fact]
    public void Product_images_controller_requires_admin_role()
    {
        var attr = typeof(ProductImagesController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), false)
            .OfType<AuthorizeAttribute>()
            .FirstOrDefault();
        Assert.NotNull(attr);
        Assert.Contains("Admin", attr.Roles);
    }

    [Fact]
    public async Task Oversized_file_is_rejected()
    {
        var product = await SeedProduct();
        var big = new byte[5L * 1024 * 1024 + 1];
        big[0] = 0xFF; big[1] = 0xD8; big[2] = 0xFF;
        var files = new FormFileCollection { FormFile("big.jpg", "image/jpeg", big) };
        var result = await ImageController("Admin").Upload(product.Id, files);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
        Assert.Empty(Directory.GetFiles(_storageRoot));
    }

    [Fact]
    public async Task Invalid_extension_is_rejected()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection { FormFile("payload.exe", "application/octet-stream", JpegBytes()) };
        var result = await ImageController("Admin").Upload(product.Id, files);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
    }

    [Fact]
    public async Task Spoofed_mime_type_is_rejected()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection { FormFile("photo.jpg", "text/plain", JpegBytes()) };
        var result = await ImageController("Admin").Upload(product.Id, files);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
    }

    [Fact]
    public async Task Invalid_magic_bytes_are_rejected()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection { FormFile("photo.jpg", "image/jpeg", TextBytes()) };
        var result = await ImageController("Admin").Upload(product.Id, files);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
    }

    [Fact]
    public async Task Multiple_image_uploads_work()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection
        {
            FormFile("a.jpg", "image/jpeg", JpegBytes()),
            FormFile("b.png", "image/png", PngBytes()),
            FormFile("c.webp", "image/webp", WebPBytes()),
        };
        var result = await ImageController("Admin").Upload(product.Id, files);

        var ok = Assert.IsType<OkObjectResult>(result);
        var images = ImageList(ok);
        Assert.Equal(3, images.Count);
        Assert.Equal(3, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
        Assert.Equal(3, Directory.GetFiles(_storageRoot).Length);
    }

    [Fact]
    public async Task First_uploaded_image_becomes_primary()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection { FormFile("first.jpg", "image/jpeg", JpegBytes()) });

        var image = await Db.ProductImages.FirstAsync(i => i.ProductId == product.Id);
        Assert.True(image.IsPrimary);
        Assert.Equal(0, image.SortOrder);
    }

    [Fact]
    public async Task Setting_another_image_as_primary_works()
    {
        var product = await SeedProduct();
        var files = new FormFileCollection
        {
            FormFile("a.jpg", "image/jpeg", JpegBytes()),
            FormFile("b.jpg", "image/jpeg", JpegBytes()),
        };
        var ok = Assert.IsType<OkObjectResult>(await ImageController("Admin").Upload(product.Id, files));
        var images = ImageList(ok);
        Assert.Equal(2, images.Count);
        Assert.True(images[0].IsPrimary);
        Assert.False(images[1].IsPrimary);

        var result = await ImageController("Admin").SetPrimary(product.Id, (int)images[1].Id);
        Assert.IsType<OkObjectResult>(result);

        var img1 = await Db.ProductImages.FindAsync((int)images[0].Id);
        var img2 = await Db.ProductImages.FindAsync((int)images[1].Id);
        Assert.False(img1!.IsPrimary);
        Assert.True(img2!.IsPrimary);
    }

    [Fact]
    public async Task Deleting_an_image_works()
    {
        var product = await SeedProduct();
        var ok = Assert.IsType<OkObjectResult>(await ImageController("Admin").Upload(product.Id, new FormFileCollection { FormFile("a.jpg", "image/jpeg", JpegBytes()) }));
        var img = ImageList(ok).First();
        int id = img.Id;
        string url = img.Url;
        string storedName = Path.GetFileName(url);

        var result = await ImageController("Admin").Delete(product.Id, id);
        Assert.IsType<NoContentResult>(result);
        Assert.False(await Db.ProductImages.AnyAsync(i => i.Id == id));
        Assert.False(File.Exists(Path.Combine(_storageRoot, storedName)));
    }

    [Fact]
    public async Task Deleting_primary_promotes_another_image()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection
        {
            FormFile("a.jpg", "image/jpeg", JpegBytes()),
            FormFile("b.jpg", "image/jpeg", JpegBytes()),
        });

        var all = await Db.ProductImages.Where(i => i.ProductId == product.Id).ToListAsync();
        var primary = all.First(i => i.IsPrimary);
        var other = all.First(i => !i.IsPrimary);

        await ImageController("Admin").Delete(product.Id, primary.Id);

        var promoted = await Db.ProductImages.FirstAsync(i => i.Id == other.Id);
        Assert.True(promoted.IsPrimary);
    }

    [Fact]
    public async Task Reordering_images_persists_after_reload()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection
        {
            FormFile("a.jpg", "image/jpeg", JpegBytes()),
            FormFile("b.jpg", "image/jpeg", JpegBytes()),
            FormFile("c.jpg", "image/jpeg", JpegBytes()),
        });

        var all = await Db.ProductImages.Where(i => i.ProductId == product.Id).OrderBy(i => i.SortOrder).ToListAsync();
        var reorder = new List<ProductImagesController.ReorderItem>
        {
            new(all[2].Id, 0),
            new(all[0].Id, 1),
            new(all[1].Id, 2),
        };
        await ImageController("Admin").Reorder(product.Id, reorder);

        var ordered = await Db.ProductImages.Where(i => i.ProductId == product.Id).OrderBy(i => i.SortOrder).ToListAsync();
        Assert.Equal(all[2].Id, ordered[0].Id);
        Assert.Equal(all[0].Id, ordered[1].Id);
        Assert.Equal(all[1].Id, ordered[2].Id);
    }

    [Fact]
    public async Task Invalid_product_id_returns_404()
    {
        var result = await ImageController("Admin").Upload(999999, new FormFileCollection { FormFile("a.jpg", "image/jpeg", JpegBytes()) });
        Assert.IsType<NotFoundObjectResult>(result);

        var del = await ImageController("Admin").Delete(999999, 1);
        Assert.IsType<NotFoundObjectResult>(del);
    }

    [Fact]
    public async Task Public_image_endpoint_serves_valid_image()
    {
        var (url, _) = await _storage.UploadAsync(FormFile("serve.jpg", "image/jpeg", JpegBytes()), CancellationToken.None);
        var fileName = Path.GetFileName(url);

        var controller = new ImagesController(_storage);
        controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() };

        var result = controller.Get(fileName);
        var fileResult = Assert.IsType<FileStreamResult>(result);
        Assert.Equal("image/jpeg", fileResult.ContentType);
        Assert.Equal("nosniff", controller.HttpContext.Response.Headers["X-Content-Type-Options"]);

        using var ms = new MemoryStream();
        await fileResult.FileStream!.CopyToAsync(ms);
        Assert.Equal(JpegBytes(), ms.ToArray());
    }

    [Fact]
    public async Task Missing_image_returns_404()
    {
        var controller = new ImagesController(_storage);
        controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() };

        var result = controller.Get("does-not-exist.jpg");
        Assert.IsType<NotFoundResult>(result);
    }

    [Fact]
    public async Task Path_traversal_attempts_are_rejected()
    {
        var controller = new ImagesController(_storage);
        controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() };

        var result = controller.Get("../../../etc/passwd");
        Assert.IsType<NotFoundResult>(result);

        var path = _storage.ResolveFilePath("/api/images/../../../etc/passwd");
        Assert.Null(path);
    }

    [Fact]
    public async Task Failed_upload_leaves_no_orphans()
    {
        var product = await SeedProduct();
        var big = new byte[5L * 1024 * 1024 + 1];
        big[0] = 0xFF; big[1] = 0xD8; big[2] = 0xFF;
        var files = new FormFileCollection { FormFile("big.jpg", "image/jpeg", big) };
        await ImageController("Admin").Upload(product.Id, files);

        Assert.Equal(0, await Db.ProductImages.CountAsync(i => i.ProductId == product.Id));
        Assert.Empty(Directory.GetFiles(_storageRoot));
    }

    // ─── TASK 2: Product integration tests ───

    [Fact]
    public async Task Creating_new_product_and_uploading_images_works()
    {
        var created = Assert.IsType<CreatedAtActionResult>(await AdminController().CreateProduct(new ProductWriteRequest(
            "New Test Product", "A new product", 19.99m, 29.99m, 10, 100, true,
            "", "[]", "[]", "electronics", "[]")));

        var product = await Db.Products.FirstAsync(p => p.Title == "New Test Product");
        int productId = product.Id;

        await ImageController("Admin").Upload(productId, new FormFileCollection { FormFile("p1.jpg", "image/jpeg", JpegBytes()) });

        var image = await Db.ProductImages.FirstAsync(i => i.ProductId == productId);
        Assert.NotNull(image);
        Assert.True(image.IsPrimary);
    }

    [Fact]
    public async Task Editing_product_preserves_its_gallery()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection { FormFile("p1.jpg", "image/jpeg", JpegBytes()) });
        await ImageController("Admin").Upload(product.Id, new FormFileCollection { FormFile("p2.jpg", "image/jpeg", JpegBytes()) });

        var result = await AdminController().UpdateProduct(product.Id, new ProductWriteRequest(
            "Updated Title", "Updated description", 29.99m, 39.99m, 15, 50, false,
            "", "[]", "[]", "electronics", "[]"));
        Assert.IsType<NoContentResult>(result);

        var count = await Db.ProductImages.CountAsync(i => i.ProductId == product.Id);
        Assert.Equal(2, count);
    }

    [Fact]
    public async Task Primary_image_is_reflected_in_product_listing()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection { FormFile("p1.jpg", "image/jpeg", JpegBytes()) });

        var ok = Assert.IsType<OkObjectResult>(await CreateCatalogController().GetProducts(null, null, null));
        var response = Assert.IsType<ProductListResponse>(ok.Value);
        var dto = response.Items.FirstOrDefault(p => p.Id == product.Id);
        Assert.NotNull(dto);

        var dbImage = await Db.ProductImages.FirstAsync(i => i.ProductId == product.Id && i.IsPrimary);
        Assert.Equal(dbImage.Url, dto.Image);
    }

    [Fact]
    public async Task Product_detail_displays_all_gallery_images()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection
        {
            FormFile("p1.jpg", "image/jpeg", JpegBytes()),
            FormFile("p2.jpg", "image/jpeg", JpegBytes()),
        });

        var ok = Assert.IsType<OkObjectResult>(await CreateCatalogController().GetProduct(product.Id));
        var dto = Assert.IsType<ProductDto>(ok.Value);
        Assert.Equal(2, dto.Images.Count);
        Assert.Equal(dto.Images[0], dto.Image);
    }

    [Fact]
    public async Task Wishlist_displays_correct_primary_image()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection { FormFile("p1.jpg", "image/jpeg", JpegBytes()) });

        // Seed the user so the WishlistItem.UserId FK is satisfied.
        Db.Users.Add(new AppUser
        {
            Id               = "wl-user-1",
            UserName         = "wl@tricon.test",
            Email            = "wl@tricon.test",
            NormalizedUserName = "WL@TRICON.TEST",
            NormalizedEmail  = "WL@TRICON.TEST",
            EmailConfirmed   = true,
            ConcurrencyStamp = Guid.NewGuid().ToString(),
            SecurityStamp    = Guid.NewGuid().ToString(),
        });
        await Db.SaveChangesAsync();

        var wishlist = WishlistController();
        var created = await wishlist.Add(product.Id);
        Assert.IsType<CreatedAtActionResult>(created);

        var ok = Assert.IsType<OkObjectResult>(await wishlist.Get());
        var items = Assert.IsAssignableFrom<IEnumerable<object>>(ok.Value).ToList();
        Assert.Single(items);
        var productProp = items[0].GetType().GetProperty("product")!;
        var productDto = (ProductDto)productProp.GetValue(items[0])!;
        Assert.NotNull(productDto);
        Assert.Equal(product.Id, productDto.Id);

        var dbImage = await Db.ProductImages.FirstAsync(i => i.ProductId == product.Id && i.IsPrimary);
        Assert.Equal(dbImage.Url, productDto.Image);
    }

    [Fact]
    public async Task Deleting_product_handles_associated_image_records()
    {
        var product = await SeedProduct();
        await ImageController("Admin").Upload(product.Id, new FormFileCollection { FormFile("p1.jpg", "image/jpeg", JpegBytes()) });
        var storedName = (await Db.ProductImages.FirstAsync(i => i.ProductId == product.Id)).StoredFileName;
        var filePath = Path.Combine(_storageRoot, storedName);
        Assert.True(File.Exists(filePath));

        var result = await AdminController().DeleteProduct(product.Id);
        Assert.IsType<NoContentResult>(result);

        Assert.False(await Db.ProductImages.AnyAsync(i => i.ProductId == product.Id));
        Assert.False(await Db.Products.AnyAsync(p => p.Id == product.Id));
        Assert.False(File.Exists(filePath), "Image file should be deleted from disk when the product is deleted.");
    }

    [Fact]
    public async Task Legacy_image_urls_continue_working()
    {
        var product = await SeedProduct("Legacy Item", "legacy-item");

        var ok = Assert.IsType<OkObjectResult>(await CreateCatalogController().GetProduct(product.Id));
        var dto = Assert.IsType<ProductDto>(ok.Value);
        Assert.Equal("https://example.com/img.jpg", dto.Image);
        Assert.Empty(dto.Images);
    }
}
