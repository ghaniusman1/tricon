-- Idempotent migration: AddBannersReviewsProductFields
-- Apply with: sqlcmd -S "(localdb)\mssqllocaldb" -d TriconDb -i apply-migration.sql

-- ── Add new columns to Products (safe if already exist) ─────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'OldPrice')
    ALTER TABLE [Products] ADD [OldPrice] decimal(18,2) NOT NULL DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'ImagesJson')
    ALTER TABLE [Products] ADD [ImagesJson] nvarchar(max) NOT NULL DEFAULT '[]';

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'SpecsJson')
    ALTER TABLE [Products] ADD [SpecsJson] nvarchar(max) NOT NULL DEFAULT '[]';

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'CategoryName')
    ALTER TABLE [Products] ADD [CategoryName] nvarchar(100) NOT NULL DEFAULT '';

-- Drop orphan CategoryId FK column that the initial migration accidentally created
IF EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_Products_Categories_CategoryId'
)
    ALTER TABLE [Products] DROP CONSTRAINT [FK_Products_Categories_CategoryId];

IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('Products') AND name = 'IX_Products_CategoryId')
    DROP INDEX [IX_Products_CategoryId] ON [Products];

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'CategoryId')
    ALTER TABLE [Products] DROP COLUMN [CategoryId];

-- ── BannerSlides table ───────────────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'BannerSlides')
BEGIN
    CREATE TABLE [BannerSlides] (
        [Id]         int            NOT NULL IDENTITY,
        [Background] nvarchar(max)  NOT NULL,
        [Title]      nvarchar(200)  NOT NULL,
        [Subtitle]   nvarchar(300)  NOT NULL,
        [CtaLabel]   nvarchar(60)   NOT NULL,
        [CtaUrl]     nvarchar(200)  NOT NULL,
        [SortOrder]  int            NOT NULL DEFAULT 0,
        [IsActive]   bit            NOT NULL DEFAULT 1,
        CONSTRAINT [PK_BannerSlides] PRIMARY KEY ([Id])
    );
END

-- ── ProductReviews table ─────────────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ProductReviews')
BEGIN
    CREATE TABLE [ProductReviews] (
        [Id]          int            NOT NULL IDENTITY,
        [ProductId]   int            NOT NULL,
        [DisplayName] nvarchar(60)   NOT NULL,
        [Rating]      int            NOT NULL,
        [Body]        nvarchar(1000) NOT NULL,
        [CreatedAt]   datetime2      NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT [PK_ProductReviews] PRIMARY KEY ([Id])
    );
    CREATE INDEX [IX_ProductReviews_ProductId] ON [ProductReviews] ([ProductId]);
END

-- ── Record this migration in EF history ──────────────────────────────────────
IF NOT EXISTS (
    SELECT 1 FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = '20261217170000_AddBannersReviewsProductFields'
)
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES ('20261217170000_AddBannersReviewsProductFields', '8.0.0');

PRINT 'Migration applied successfully.';
