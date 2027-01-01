using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Tricon.Api.Controllers;
using Tricon.Api.DTOs;
using Tricon.Api.Models;
using Tricon.Api.Services;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class BrandIntegrationTests : SqliteTestBase
{
    private BrandsController CreateBrandsController()
    {
        var audit = new AuditService(Db, new HttpContextAccessor());
        return new BrandsController(Db, audit);
    }

    private CatalogController CreateCatalogController()
    {
        var storage = new Mock<IImageStorageService>().Object;
        return new CatalogController(Db, storage);
    }

    [Fact]
    public async Task Brand_crud_and_safe_delete_workflow_works()
    {
        var bc = CreateBrandsController();
        var (adminCtrl, _) = await CreateAdminControllerAsync();

        // Create active brand
        var createRes = await bc.Create(new BrandWriteRequest("Acme Gear", null, "https://img/acme.png", "Quality gear", true)) as OkObjectResult;
        Assert.NotNull(createRes);
        var brand = Assert.IsType<Brand>(createRes.Value);
        Assert.Equal("acme-gear", brand.Slug);

        // Edit brand
        var updRes = await bc.Update(brand.Id, new BrandWriteRequest("Acme Pro", "acme-pro", "https://img/acme2.png", "Updated desc", true)) as OkObjectResult;
        Assert.NotNull(updRes);
        var updatedBrand = Assert.IsType<Brand>(updRes.Value);
        Assert.Equal("Acme Pro", updatedBrand.Name);
        Assert.Equal("acme-pro", updatedBrand.Slug);

        // Assign brand to a new product
        var prodCreate = await adminCtrl.CreateProduct(new ProductWriteRequest(
            "Pro Widget", "Desc", 29.99m, 0m, 0, 10, true, "", "[]", "[]", "electronics", "[]", null, null, null, brand.Id
        )) as CreatedAtActionResult;
        Assert.NotNull(prodCreate);
        var createdProduct = Db.Products.First(p => p.Title == "Pro Widget");
        Assert.Equal(brand.Id, createdProduct.BrandId);

        // Deleting a brand with assigned products without detachProducts=true returns 409 Conflict
        var conflictRes = await bc.SoftDelete(brand.Id, "cleanup", false);
        Assert.IsType<ConflictObjectResult>(conflictRes);

        // Deleting with detachProducts=true detaches product safely and soft-deletes brand
        var detachRes = await bc.SoftDelete(brand.Id, "cleanup", true);
        Assert.IsType<NoContentResult>(detachRes);
        await Db.Entry(createdProduct).ReloadAsync();
        await Db.Entry(updatedBrand).ReloadAsync();
        Assert.Null(createdProduct.BrandId);
        Assert.True(updatedBrand.IsDeleted);
    }

    [Fact]
    public async Task Inactive_and_invalid_brand_rules_and_filtering_work()
    {
        var bc = CreateBrandsController();
        var (adminCtrl, _) = await CreateAdminControllerAsync();
        var catalog = CreateCatalogController();

        var activeRes = await bc.Create(new BrandWriteRequest("ActiveBrand", null, "", "", true)) as OkObjectResult;
        var activeBrand = Assert.IsType<Brand>(activeRes!.Value);

        var inactiveRes = await bc.Create(new BrandWriteRequest("OldBrand", null, "", "", false)) as OkObjectResult;
        var inactiveBrand = Assert.IsType<Brand>(inactiveRes!.Value);

        // Reject invalid BrandId
        var badInvalid = await adminCtrl.CreateProduct(new ProductWriteRequest(
            "Bad1", "Desc", 10m, 0m, 0, 5, true, "", "[]", "[]", "electronics", "[]", null, null, null, 99999
        ));
        Assert.IsType<BadRequestObjectResult>(badInvalid);

        // Reject assigning inactive brand on create
        var badInactive = await adminCtrl.CreateProduct(new ProductWriteRequest(
            "Bad2", "Desc", 10m, 0m, 0, 5, true, "", "[]", "[]", "electronics", "[]", null, null, null, inactiveBrand.Id
        ));
        Assert.IsType<BadRequestObjectResult>(badInactive);

        // Create product with active brand & product with no brand
        await adminCtrl.CreateProduct(new ProductWriteRequest(
            "Branded Item", "Desc", 19m, 0m, 0, 5, true, "", "[]", "[]", "electronics", "[]", null, null, null, activeBrand.Id
        ));
        await adminCtrl.CreateProduct(new ProductWriteRequest(
            "Unbranded Item", "Desc", 15m, 0m, 0, 5, true, "", "[]", "[]", "electronics", "[]", null, null, null, null
        ));

        // Filter catalog by brand slug
        var filteredRes = await catalog.GetProducts(brand: activeBrand.Slug) as OkObjectResult;
        Assert.NotNull(filteredRes);
        var list = Assert.IsType<ProductListResponse>(filteredRes.Value);
        Assert.Single(list.Items);
        Assert.Equal("Branded Item", list.Items[0].Title);
        Assert.Equal(activeBrand.Id, list.Items[0].BrandId);

        // Preserve existing inactive brand when editing product
        var prod = Db.Products.First(p => p.Title == "Branded Item");
        activeBrand.IsActive = false;
        await Db.SaveChangesAsync();

        var preserveEdit = await adminCtrl.UpdateProduct(prod.Id, new ProductWriteRequest(
            "Branded Item Edited", "Desc", 21m, 0m, 0, 5, true, "", "[]", "[]", "electronics", "[]", null, null, null, activeBrand.Id
        ));
        Assert.IsType<NoContentResult>(preserveEdit);

        // Allow removing brand assignment
        var removeBrandEdit = await adminCtrl.UpdateProduct(prod.Id, new ProductWriteRequest(
            "Branded Item Edited", "Desc", 21m, 0m, 0, 5, true, "", "[]", "[]", "electronics", "[]", null, null, null, null
        ));
        Assert.IsType<NoContentResult>(removeBrandEdit);
        await Db.Entry(prod).ReloadAsync();
        Assert.Null(prod.BrandId);
    }
}
