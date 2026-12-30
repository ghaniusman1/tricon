-- WooCommerce Upgrades: Product VideoUrl, Category ParentId, Full Coupon Restrictions & Settings
-- Idempotent: safe to run multiple times on TriconDb.

IF COL_LENGTH('dbo.Products', 'VideoUrl') IS NULL
    ALTER TABLE dbo.Products ADD VideoUrl NVARCHAR(500) NULL;
GO

IF COL_LENGTH('dbo.Categories', 'ParentId') IS NULL
    ALTER TABLE dbo.Categories ADD ParentId INT NULL;
IF COL_LENGTH('dbo.Categories', 'Description') IS NULL
    ALTER TABLE dbo.Categories ADD Description NVARCHAR(500) NOT NULL CONSTRAINT DF_Categories_Description DEFAULT ('');
IF COL_LENGTH('dbo.Categories', 'DisplayOrder') IS NULL
    ALTER TABLE dbo.Categories ADD DisplayOrder INT NOT NULL CONSTRAINT DF_Categories_DisplayOrder DEFAULT (0);
GO

IF COL_LENGTH('dbo.Coupons', 'DiscountType') IS NULL
    ALTER TABLE dbo.Coupons ADD DiscountType NVARCHAR(30) NOT NULL CONSTRAINT DF_Coupons_DiscountType DEFAULT ('percentage');
IF COL_LENGTH('dbo.Coupons', 'MaxDiscountAmount') IS NULL
    ALTER TABLE dbo.Coupons ADD MaxDiscountAmount DECIMAL(18,2) NULL;
IF COL_LENGTH('dbo.Coupons', 'MaxSpend') IS NULL
    ALTER TABLE dbo.Coupons ADD MaxSpend DECIMAL(18,2) NULL;
IF COL_LENGTH('dbo.Coupons', 'UsageLimitPerUser') IS NULL
    ALTER TABLE dbo.Coupons ADD UsageLimitPerUser INT NULL;
IF COL_LENGTH('dbo.Coupons', 'FreeShipping') IS NULL
    ALTER TABLE dbo.Coupons ADD FreeShipping BIT NOT NULL CONSTRAINT DF_Coupons_FreeShipping DEFAULT (0);
IF COL_LENGTH('dbo.Coupons', 'ApplicableCategorySlugsJson') IS NULL
    ALTER TABLE dbo.Coupons ADD ApplicableCategorySlugsJson NVARCHAR(MAX) NOT NULL CONSTRAINT DF_Coupons_AppCats DEFAULT ('[]');
IF COL_LENGTH('dbo.Coupons', 'ApplicableProductIdsJson') IS NULL
    ALTER TABLE dbo.Coupons ADD ApplicableProductIdsJson NVARCHAR(MAX) NOT NULL CONSTRAINT DF_Coupons_AppProds DEFAULT ('[]');
IF COL_LENGTH('dbo.Coupons', 'ExcludedProductIdsJson') IS NULL
    ALTER TABLE dbo.Coupons ADD ExcludedProductIdsJson NVARCHAR(MAX) NOT NULL CONSTRAINT DF_Coupons_ExclProds DEFAULT ('[]');
GO

-- Sync DiscountType for existing coupons
UPDATE dbo.Coupons
SET DiscountType = CASE WHEN IsPercentage = 1 THEN 'percentage' ELSE 'fixed_cart' END
WHERE DiscountType = 'percentage' AND IsPercentage = 0;
GO

-- Seed global stock display setting
IF NOT EXISTS (SELECT 1 FROM dbo.AppSettings WHERE [Key]='catalog.show_stock')
    INSERT INTO dbo.AppSettings ([Key], [Value], [ValueType], [Description], [UpdatedAt])
    VALUES ('catalog.show_stock', 'true', 'bool', 'Show available stock quantity on product detail pages', GETUTCDATE());
GO
