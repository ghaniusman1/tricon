-- Ready-made idempotent SQL Server migration for:
-- 1. Category-level discounts (DiscountPercent, DiscountActive on Categories)
-- 2. Many-to-many ProductCategories join table + backfill from Products.CategorySlug

IF COL_LENGTH('dbo.Categories', 'DiscountPercent') IS NULL
BEGIN
    ALTER TABLE dbo.Categories
    ADD DiscountPercent DECIMAL(5,2) NOT NULL CONSTRAINT DF_Categories_DiscountPercent DEFAULT (0);
END
GO

IF COL_LENGTH('dbo.Categories', 'DiscountActive') IS NULL
BEGIN
    ALTER TABLE dbo.Categories
    ADD DiscountActive BIT NOT NULL CONSTRAINT DF_Categories_DiscountActive DEFAULT (0);
END
GO

IF OBJECT_ID('dbo.ProductCategories', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ProductCategories (
        ProductId  INT NOT NULL,
        CategoryId INT NOT NULL,
        CONSTRAINT PK_ProductCategories PRIMARY KEY (ProductId, CategoryId),
        CONSTRAINT FK_ProductCategories_Products
            FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE,
        CONSTRAINT FK_ProductCategories_Categories
            FOREIGN KEY (CategoryId) REFERENCES dbo.Categories(Id) ON DELETE CASCADE
    );

    CREATE INDEX IX_ProductCategories_CategoryId ON dbo.ProductCategories(CategoryId);
END
GO

-- Backfill existing Products.CategorySlug relationships into ProductCategories
INSERT INTO dbo.ProductCategories (ProductId, CategoryId)
SELECT p.Id, c.Id
FROM dbo.Products p
INNER JOIN dbo.Categories c ON c.Slug = p.CategorySlug
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.ProductCategories pc
    WHERE pc.ProductId = p.Id AND pc.CategoryId = c.Id
);
GO
