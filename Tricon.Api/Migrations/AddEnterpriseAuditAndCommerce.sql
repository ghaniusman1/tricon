-- Enterprise Audit, Soft-Delete, Order Timeline, Stock Movement Ledger & Brands migration
-- Idempotent: safe to run multiple times on TriconDb.

IF OBJECT_ID('dbo.AuditLogs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AuditLogs (
        Id                 BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        UserId             NVARCHAR(100) NULL,
        ActorName          NVARCHAR(150) NOT NULL DEFAULT 'System',
        ActorRole          NVARCHAR(50)  NOT NULL DEFAULT 'System',
        ActionType         NVARCHAR(60)  NOT NULL,
        EntityType         NVARCHAR(80)  NOT NULL,
        EntityId           NVARCHAR(100) NULL,
        Module             NVARCHAR(80)  NOT NULL DEFAULT 'General',
        Description        NVARCHAR(500) NOT NULL DEFAULT '',
        PreviousValuesJson NVARCHAR(MAX) NULL,
        NewValuesJson      NVARCHAR(MAX) NULL,
        ChangedFieldsJson  NVARCHAR(MAX) NULL,
        Source             NVARCHAR(40)  NOT NULL DEFAULT 'Admin',
        RequestId          NVARCHAR(100) NULL,
        Timestamp          DATETIME2     NOT NULL DEFAULT GETUTCDATE()
    );
    CREATE INDEX IX_AuditLogs_Timestamp  ON dbo.AuditLogs(Timestamp DESC);
    CREATE INDEX IX_AuditLogs_Entity     ON dbo.AuditLogs(EntityType, EntityId);
    CREATE INDEX IX_AuditLogs_Module     ON dbo.AuditLogs(Module, ActionType);
END
GO

IF OBJECT_ID('dbo.OrderTimelineEvents', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderTimelineEvents (
        Id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        OrderId       INT NOT NULL,
        EventType     NVARCHAR(60)   NOT NULL,
        PreviousValue NVARCHAR(200)  NULL,
        NewValue      NVARCHAR(200)  NULL,
        Description   NVARCHAR(1000) NOT NULL DEFAULT '',
        PerformedBy   NVARCHAR(150)  NOT NULL DEFAULT 'System',
        IsInternal    BIT            NOT NULL DEFAULT 0,
        CreatedAt     DATETIME2      NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT FK_OrderTimelineEvents_Orders
            FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE CASCADE
    );
    CREATE INDEX IX_OrderTimelineEvents_OrderId ON dbo.OrderTimelineEvents(OrderId, CreatedAt DESC);
END
GO

IF OBJECT_ID('dbo.StockMovements', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.StockMovements (
        Id               INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        ProductId        INT NOT NULL,
        PreviousQty      INT NOT NULL,
        QtyChange        INT NOT NULL,
        NewQty           INT NOT NULL,
        MovementType     NVARCHAR(50)  NOT NULL DEFAULT 'ManualAdjustment',
        ReferenceOrderId INT NULL,
        PerformedBy      NVARCHAR(150) NOT NULL DEFAULT 'System',
        Reason           NVARCHAR(500) NULL,
        CreatedAt        DATETIME2     NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT FK_StockMovements_Products
            FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE
    );
    CREATE INDEX IX_StockMovements_ProductId ON dbo.StockMovements(ProductId, CreatedAt DESC);
END
GO

IF OBJECT_ID('dbo.Brands', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Brands (
        Id             INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Name           NVARCHAR(120)  NOT NULL,
        Slug           NVARCHAR(120)  NOT NULL,
        LogoUrl        NVARCHAR(500)  NOT NULL DEFAULT '',
        Description    NVARCHAR(1000) NOT NULL DEFAULT '',
        IsActive       BIT            NOT NULL DEFAULT 1,
        CreatedAt      DATETIME2      NOT NULL DEFAULT GETUTCDATE(),
        CreatedBy      NVARCHAR(150)  NULL,
        UpdatedAt      DATETIME2      NULL,
        UpdatedBy      NVARCHAR(150)  NULL,
        DeletedAt      DATETIME2      NULL,
        DeletedBy      NVARCHAR(150)  NULL,
        IsDeleted      BIT            NOT NULL DEFAULT 0,
        DeletionReason NVARCHAR(500)  NULL,
        Version        INT            NOT NULL DEFAULT 1
    );
    CREATE UNIQUE INDEX IX_Brands_Slug ON dbo.Brands(Slug);
END
GO

-- Order enhancements (tax, tracking, carrier, timestamps, customer notes)
IF COL_LENGTH('dbo.Orders', 'TaxAmount') IS NULL
    ALTER TABLE dbo.Orders ADD TaxAmount DECIMAL(18,2) NOT NULL CONSTRAINT DF_Orders_TaxAmount DEFAULT (0);
IF COL_LENGTH('dbo.Orders', 'TrackingNumber') IS NULL
    ALTER TABLE dbo.Orders ADD TrackingNumber NVARCHAR(120) NULL;
IF COL_LENGTH('dbo.Orders', 'Carrier') IS NULL
    ALTER TABLE dbo.Orders ADD Carrier NVARCHAR(100) NULL;
IF COL_LENGTH('dbo.Orders', 'ShippedAt') IS NULL
    ALTER TABLE dbo.Orders ADD ShippedAt DATETIME2 NULL;
IF COL_LENGTH('dbo.Orders', 'DeliveredAt') IS NULL
    ALTER TABLE dbo.Orders ADD DeliveredAt DATETIME2 NULL;
IF COL_LENGTH('dbo.Orders', 'CustomerNotes') IS NULL
    ALTER TABLE dbo.Orders ADD CustomerNotes NVARCHAR(1000) NULL;
GO

-- Seed Tax & Shipping default settings if missing
IF NOT EXISTS (SELECT 1 FROM dbo.AppSettings WHERE [Key]='tax.enabled')
    INSERT INTO dbo.AppSettings ([Key], [Value], [ValueType], [Description], [UpdatedAt])
    VALUES ('tax.enabled', 'false', 'bool', 'Enable sales tax calculation at checkout', GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM dbo.AppSettings WHERE [Key]='tax.rate')
    INSERT INTO dbo.AppSettings ([Key], [Value], [ValueType], [Description], [UpdatedAt])
    VALUES ('tax.rate', '0', 'number', 'Sales tax rate percentage (0-100)', GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM dbo.AppSettings WHERE [Key]='shipping.flat_rate')
    INSERT INTO dbo.AppSettings ([Key], [Value], [ValueType], [Description], [UpdatedAt])
    VALUES ('shipping.flat_rate', '5.99', 'number', 'Flat shipping rate when below free shipping threshold', GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM dbo.AppSettings WHERE [Key]='checkout.allow_guest')
    INSERT INTO dbo.AppSettings ([Key], [Value], [ValueType], [Description], [UpdatedAt])
    VALUES ('checkout.allow_guest', 'true', 'bool', 'Allow guests to place orders without signing in', GETUTCDATE());
GO
