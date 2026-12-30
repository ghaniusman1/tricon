-- Full schema for TriconDb on localhost (SQL Server 2025)
-- Run once on a fresh database.

USE [TriconDb];
GO

-- ── EF Migrations history ────────────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = '__EFMigrationsHistory')
CREATE TABLE [__EFMigrationsHistory] (
    [MigrationId]    nvarchar(150) NOT NULL,
    [ProductVersion] nvarchar(32)  NOT NULL,
    CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
);
GO

-- ── Identity / ASP.NET Core tables ───────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AspNetRoles')
CREATE TABLE [AspNetRoles] (
    [Id]               nvarchar(450) NOT NULL,
    [Name]             nvarchar(256) NULL,
    [NormalizedName]   nvarchar(256) NULL,
    [ConcurrencyStamp] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoles] PRIMARY KEY ([Id])
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AspNetUsers')
CREATE TABLE [AspNetUsers] (
    [Id]                   nvarchar(450)       NOT NULL,
    [FullName]             nvarchar(max)       NOT NULL DEFAULT '',
    [CreatedAt]            datetime2           NOT NULL DEFAULT GETUTCDATE(),
    [UserName]             nvarchar(256)       NULL,
    [NormalizedUserName]   nvarchar(256)       NULL,
    [Email]                nvarchar(256)       NULL,
    [NormalizedEmail]      nvarchar(256)       NULL,
    [EmailConfirmed]       bit                 NOT NULL DEFAULT 0,
    [PasswordHash]         nvarchar(max)       NULL,
    [SecurityStamp]        nvarchar(max)       NULL,
    [ConcurrencyStamp]     nvarchar(max)       NULL,
    [PhoneNumber]          nvarchar(max)       NULL,
    [PhoneNumberConfirmed] bit                 NOT NULL DEFAULT 0,
    [TwoFactorEnabled]     bit                 NOT NULL DEFAULT 0,
    [LockoutEnd]           datetimeoffset(7)   NULL,
    [LockoutEnabled]       bit                 NOT NULL DEFAULT 1,
    [AccessFailedCount]    int                 NOT NULL DEFAULT 0,
    CONSTRAINT [PK_AspNetUsers] PRIMARY KEY ([Id])
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AspNetRoleClaims')
CREATE TABLE [AspNetRoleClaims] (
    [Id]         int           NOT NULL IDENTITY,
    [RoleId]     nvarchar(450) NOT NULL,
    [ClaimType]  nvarchar(max) NULL,
    [ClaimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoleClaims]  PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AspNetRoleClaims_AspNetRoles_RoleId]
        FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AspNetUserClaims')
CREATE TABLE [AspNetUserClaims] (
    [Id]         int           NOT NULL IDENTITY,
    [UserId]     nvarchar(450) NOT NULL,
    [ClaimType]  nvarchar(max) NULL,
    [ClaimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserClaims] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AspNetUserClaims_AspNetUsers_UserId]
        FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AspNetUserLogins')
CREATE TABLE [AspNetUserLogins] (
    [LoginProvider]       nvarchar(450) NOT NULL,
    [ProviderKey]         nvarchar(450) NOT NULL,
    [ProviderDisplayName] nvarchar(max) NULL,
    [UserId]              nvarchar(450) NOT NULL,
    CONSTRAINT [PK_AspNetUserLogins] PRIMARY KEY ([LoginProvider], [ProviderKey]),
    CONSTRAINT [FK_AspNetUserLogins_AspNetUsers_UserId]
        FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AspNetUserRoles')
CREATE TABLE [AspNetUserRoles] (
    [UserId] nvarchar(450) NOT NULL,
    [RoleId] nvarchar(450) NOT NULL,
    CONSTRAINT [PK_AspNetUserRoles] PRIMARY KEY ([UserId], [RoleId]),
    CONSTRAINT [FK_AspNetUserRoles_AspNetRoles_RoleId]
        FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_AspNetUserRoles_AspNetUsers_UserId]
        FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AspNetUserTokens')
CREATE TABLE [AspNetUserTokens] (
    [UserId]        nvarchar(450) NOT NULL,
    [LoginProvider] nvarchar(450) NOT NULL,
    [Name]          nvarchar(450) NOT NULL,
    [Value]         nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserTokens] PRIMARY KEY ([UserId], [LoginProvider], [Name]),
    CONSTRAINT [FK_AspNetUserTokens_AspNetUsers_UserId]
        FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO

-- ── Indexes for Identity tables ───────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('AspNetRoleClaims') AND name = 'IX_AspNetRoleClaims_RoleId')
    CREATE INDEX [IX_AspNetRoleClaims_RoleId] ON [AspNetRoleClaims] ([RoleId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('AspNetRoles') AND name = 'RoleNameIndex')
    CREATE UNIQUE INDEX [RoleNameIndex] ON [AspNetRoles] ([NormalizedName]) WHERE [NormalizedName] IS NOT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('AspNetUserClaims') AND name = 'IX_AspNetUserClaims_UserId')
    CREATE INDEX [IX_AspNetUserClaims_UserId] ON [AspNetUserClaims] ([UserId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('AspNetUserLogins') AND name = 'IX_AspNetUserLogins_UserId')
    CREATE INDEX [IX_AspNetUserLogins_UserId] ON [AspNetUserLogins] ([UserId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('AspNetUserRoles') AND name = 'IX_AspNetUserRoles_RoleId')
    CREATE INDEX [IX_AspNetUserRoles_RoleId] ON [AspNetUserRoles] ([RoleId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('AspNetUsers') AND name = 'EmailIndex')
    CREATE INDEX [EmailIndex] ON [AspNetUsers] ([NormalizedEmail]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('AspNetUsers') AND name = 'UserNameIndex')
    CREATE UNIQUE INDEX [UserNameIndex] ON [AspNetUsers] ([NormalizedUserName]) WHERE [NormalizedUserName] IS NOT NULL;
GO

-- ── App tables ────────────────────────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'Categories')
CREATE TABLE [Categories] (
    [Id]        int           NOT NULL IDENTITY,
    [Slug]      nvarchar(100) NOT NULL,
    [Name]      nvarchar(100) NOT NULL,
    [Icon]      nvarchar(max) NOT NULL DEFAULT '',
    [SizesJson] nvarchar(max) NOT NULL DEFAULT '[]',
    CONSTRAINT [PK_Categories] PRIMARY KEY ([Id])
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'Products')
CREATE TABLE [Products] (
    [Id]           int             NOT NULL IDENTITY,
    [Title]        nvarchar(200)   NOT NULL,
    [Description]  nvarchar(max)   NOT NULL DEFAULT '',
    [Price]        decimal(18,2)   NOT NULL DEFAULT 0,
    [OldPrice]     decimal(18,2)   NOT NULL DEFAULT 0,
    [Discount]     int             NOT NULL DEFAULT 0,
    [Stock]        int             NOT NULL DEFAULT 0,
    [Sold]         int             NOT NULL DEFAULT 0,
    [Rating]       float           NOT NULL DEFAULT 0,
    [Reviews]      int             NOT NULL DEFAULT 0,
    [FreeShipping] bit             NOT NULL DEFAULT 0,
    [Image]        nvarchar(max)   NOT NULL DEFAULT '',
    [ImagesJson]   nvarchar(max)   NOT NULL DEFAULT '[]',
    [ColorsJson]   nvarchar(max)   NOT NULL DEFAULT '[]',
    [SizesJson]    nvarchar(max)   NOT NULL DEFAULT '[]',
    [SpecsJson]    nvarchar(max)   NOT NULL DEFAULT '[]',
    [CategorySlug] nvarchar(100)   NOT NULL DEFAULT '',
    [CategoryName] nvarchar(100)   NOT NULL DEFAULT '',
    CONSTRAINT [PK_Products] PRIMARY KEY ([Id])
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'Coupons')
CREATE TABLE [Coupons] (
    [Id]             int           NOT NULL IDENTITY,
    [Code]           nvarchar(50)  NOT NULL,
    [Label]          nvarchar(200) NOT NULL,
    [MinOrderAmount] decimal(18,2) NOT NULL DEFAULT 0,
    [DiscountAmount] decimal(18,2) NOT NULL DEFAULT 0,
    [IsPercentage]   bit           NOT NULL DEFAULT 0,
    [IsActive]       bit           NOT NULL DEFAULT 1,
    [ValidFrom]      datetime2     NULL,
    [ExpiresAt]      datetime2     NULL,
    [UsageLimit]     int           NULL,
    [UsageCount]     int           NOT NULL DEFAULT 0,
    CONSTRAINT [PK_Coupons] PRIMARY KEY ([Id])
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'Orders')
CREATE TABLE [Orders] (
    [Id]              int           NOT NULL IDENTITY,
    [UserId]          nvarchar(450) NULL,
    [CustomerName]    nvarchar(200) NOT NULL DEFAULT '',
    [CustomerEmail]   nvarchar(200) NOT NULL DEFAULT '',
    [ShippingAddress] nvarchar(300) NOT NULL DEFAULT '',
    [CouponCode]      nvarchar(max) NULL,
    [PaymentMethod]   nvarchar(max) NULL,
    [PaymentStatus]   nvarchar(max) NOT NULL DEFAULT 'Pending',
    [StripeSessionId] nvarchar(max) NULL,
    [StripePaymentIntentId] nvarchar(max) NULL,
    [PaidAt]          datetime2     NULL,
    [ShippingCost]    decimal(18,2) NOT NULL DEFAULT 0,
    [Discount]       decimal(18,2) NOT NULL DEFAULT 0,
    [Total]           decimal(18,2) NOT NULL DEFAULT 0,
    [Status]          nvarchar(max) NOT NULL DEFAULT 'Pending',
    [CreatedAt]       datetime2     NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT [PK_Orders] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Orders_AspNetUsers_UserId]
        FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id])
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'OrderItems')
CREATE TABLE [OrderItems] (
    [Id]        int           NOT NULL IDENTITY,
    [OrderId]   int           NOT NULL,
    [ProductId] int           NOT NULL,
    [Size]      nvarchar(50)  NOT NULL DEFAULT '',
    [Color]     nvarchar(50)  NOT NULL DEFAULT '',
    [Qty]       int           NOT NULL DEFAULT 1,
    [UnitPrice] decimal(18,2) NOT NULL DEFAULT 0,
    CONSTRAINT [PK_OrderItems] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_OrderItems_Orders_OrderId]
        FOREIGN KEY ([OrderId]) REFERENCES [Orders] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_OrderItems_Products_ProductId]
        FOREIGN KEY ([ProductId]) REFERENCES [Products] ([Id]) ON DELETE CASCADE
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'BannerSlides')
CREATE TABLE [BannerSlides] (
    [Id]         int           NOT NULL IDENTITY,
    [Background] nvarchar(max) NOT NULL DEFAULT '',
    [Title]      nvarchar(200) NOT NULL,
    [Subtitle]   nvarchar(300) NOT NULL DEFAULT '',
    [CtaLabel]   nvarchar(60)  NOT NULL DEFAULT '',
    [CtaUrl]     nvarchar(200) NOT NULL DEFAULT '',
    [SortOrder]  int           NOT NULL DEFAULT 0,
    [IsActive]   bit           NOT NULL DEFAULT 1,
    CONSTRAINT [PK_BannerSlides] PRIMARY KEY ([Id])
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ProductReviews')
CREATE TABLE [ProductReviews] (
    [Id]          int            NOT NULL IDENTITY,
    [ProductId]   int            NOT NULL,
    [UserId]      nvarchar(450)  NULL,
    [DisplayName] nvarchar(60)   NOT NULL,
    [Rating]      int            NOT NULL DEFAULT 5,
    [Body]        nvarchar(1000) NOT NULL DEFAULT '',
    [CreatedAt]   datetime2      NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT [PK_ProductReviews] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ProductReviews_Products_ProductId]
        FOREIGN KEY ([ProductId]) REFERENCES [Products] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_ProductReviews_AspNetUsers_UserId]
        FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE SET NULL
);
GO

-- Indexes for app tables
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('Orders') AND name = 'IX_Orders_UserId')
    CREATE INDEX [IX_Orders_UserId] ON [Orders] ([UserId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('OrderItems') AND name = 'IX_OrderItems_OrderId')
    CREATE INDEX [IX_OrderItems_OrderId] ON [OrderItems] ([OrderId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('OrderItems') AND name = 'IX_OrderItems_ProductId')
    CREATE INDEX [IX_OrderItems_ProductId] ON [OrderItems] ([ProductId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('ProductReviews') AND name = 'IX_ProductReviews_ProductId_UserId')
    CREATE UNIQUE INDEX [IX_ProductReviews_ProductId_UserId] ON [ProductReviews] ([ProductId], [UserId]) WHERE [UserId] IS NOT NULL;
GO

-- ── Record both migrations as applied ────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = '20261217165226_InitialCreate')
    INSERT INTO [__EFMigrationsHistory] VALUES ('20261217165226_InitialCreate', '8.0.0');

IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = '20261217170544_AddBannersReviewsProductFields')
    INSERT INTO [__EFMigrationsHistory] VALUES ('20261217170544_AddBannersReviewsProductFields', '8.0.0');
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'WishlistItems')
CREATE TABLE [WishlistItems] (
    [Id] int NOT NULL IDENTITY,
    [UserId] nvarchar(450) NOT NULL,
    [ProductId] int NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_WishlistItems] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_WishlistItems_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers]([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_WishlistItems_Products_ProductId] FOREIGN KEY ([ProductId]) REFERENCES [Products]([Id]) ON DELETE CASCADE
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('WishlistItems') AND name = 'IX_WishlistItems_UserId_ProductId')
    CREATE UNIQUE INDEX [IX_WishlistItems_UserId_ProductId] ON [WishlistItems] ([UserId], [ProductId]);
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ProductImages')
CREATE TABLE [ProductImages] (
    [Id] int NOT NULL IDENTITY,
    [ProductId] int NOT NULL,
    [Url] nvarchar(500) NOT NULL,
    [StoredFileName] nvarchar(200) NOT NULL,
    [IsPrimary] bit NOT NULL,
    [SortOrder] int NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_ProductImages] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ProductImages_Products_ProductId] FOREIGN KEY ([ProductId]) REFERENCES [Products]([Id]) ON DELETE CASCADE
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('ProductImages') AND name = 'IX_ProductImages_ProductId')
    CREATE INDEX [IX_ProductImages_ProductId] ON [ProductImages] ([ProductId]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('ProductImages') AND name = 'IX_ProductImages_ProductId_IsPrimary')
    CREATE INDEX [IX_ProductImages_ProductId_IsPrimary] ON [ProductImages] ([ProductId], [IsPrimary]) WHERE [IsPrimary] = 1;
GO

PRINT 'Schema ready.';
