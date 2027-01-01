SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF COL_LENGTH(N'dbo.Products', N'Sku') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD Sku nvarchar(64) NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Products_Sku' AND object_id = OBJECT_ID(N'dbo.Products')
)
BEGIN
    CREATE INDEX IX_Products_Sku ON dbo.Products (Sku);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM dbo.__EFMigrationsHistory
    WHERE MigrationId = N'20261231000000_AddProductSku'
)
BEGIN
    -- Record only if using manual SQL without ef database update; harmless if skipped
    PRINT 'AddProductSku schema applied.';
END
GO
