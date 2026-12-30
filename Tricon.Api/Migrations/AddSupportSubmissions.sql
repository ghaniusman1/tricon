IF OBJECT_ID('dbo.SupportSubmissions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.SupportSubmissions (
        Id         INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Type       NVARCHAR(40)   NOT NULL, -- dispute | contact | seller_application
        Name       NVARCHAR(150)  NOT NULL DEFAULT '',
        Email      NVARCHAR(200)  NOT NULL,
        OrderRef   NVARCHAR(60)   NULL,
        Reason     NVARCHAR(150)  NULL,
        Message    NVARCHAR(2000) NOT NULL DEFAULT '',
        Status     NVARCHAR(40)   NOT NULL DEFAULT 'Open', -- Open | InReview | Resolved | Closed
        AdminNotes NVARCHAR(1000) NULL,
        CreatedAt  DATETIME2      NOT NULL DEFAULT GETUTCDATE(),
        UpdatedAt  DATETIME2      NULL
    );
    CREATE INDEX IX_SupportSubmissions_TypeStatus ON dbo.SupportSubmissions(Type, Status, CreatedAt DESC);
END
GO
