SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('Orders', 'FulfillmentStatus') IS NULL
    ALTER TABLE Orders ADD FulfillmentStatus nvarchar(40) NOT NULL CONSTRAINT DF_Orders_FulfillmentStatus DEFAULT N'Unfulfilled';
GO

IF OBJECT_ID(N'Shipments', N'U') IS NULL
BEGIN
    CREATE TABLE Shipments (
        Id int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        OrderId int NOT NULL,
        Carrier nvarchar(100) NOT NULL DEFAULT N'',
        Service nvarchar(100) NOT NULL DEFAULT N'Standard',
        TrackingNumber nvarchar(120) NOT NULL DEFAULT N'',
        Status nvarchar(40) NOT NULL DEFAULT N'Shipped',
        PackageWeight decimal(18,2) NOT NULL DEFAULT 0,
        PackageDimensions nvarchar(80) NOT NULL DEFAULT N'',
        ShippingCost decimal(18,2) NOT NULL DEFAULT 0,
        ShippedAt datetime2 NULL,
        EstimatedDeliveryAt datetime2 NULL,
        DeliveredAt datetime2 NULL,
        Notes nvarchar(500) NOT NULL DEFAULT N'',
        CustomerNotified bit NOT NULL DEFAULT 0,
        CreatedAt datetime2 NOT NULL DEFAULT GETUTCDATE(),
        CreatedBy nvarchar(120) NOT NULL DEFAULT N'System',
        CONSTRAINT FK_Shipments_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE
    );
    CREATE INDEX IX_Shipments_OrderId ON Shipments (OrderId);
END
GO

IF OBJECT_ID(N'EmailLogs', N'U') IS NULL
BEGIN
    CREATE TABLE EmailLogs (
        Id int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        OrderId int NULL,
        Recipient nvarchar(250) NOT NULL,
        Subject nvarchar(250) NOT NULL,
        TemplateName nvarchar(80) NOT NULL DEFAULT N'General',
        HtmlBody nvarchar(max) NOT NULL DEFAULT N'',
        TextBody nvarchar(max) NOT NULL DEFAULT N'',
        Status nvarchar(30) NOT NULL DEFAULT N'Sent',
        ErrorMessage nvarchar(500) NOT NULL DEFAULT N'',
        Provider nvarchar(60) NOT NULL DEFAULT N'',
        AttemptCount int NOT NULL DEFAULT 1,
        LastAttemptAt datetime2 NOT NULL DEFAULT GETUTCDATE(),
        CreatedAt datetime2 NOT NULL DEFAULT GETUTCDATE()
    );
    CREATE INDEX IX_EmailLogs_Status ON EmailLogs (Status);
END
GO
