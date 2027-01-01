SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('Products', 'BrandId') IS NULL
BEGIN
    ALTER TABLE Products ADD BrandId int NULL;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Products_BrandId' AND object_id = OBJECT_ID('Products'))
BEGIN
    CREATE INDEX IX_Products_BrandId ON Products (BrandId);
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Products_Brands_BrandId')
BEGIN
    ALTER TABLE Products
        ADD CONSTRAINT FK_Products_Brands_BrandId
        FOREIGN KEY (BrandId) REFERENCES Brands(Id) ON DELETE SET NULL;
END
GO
