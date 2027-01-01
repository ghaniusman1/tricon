SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF COL_LENGTH(N'dbo.Products', N'IsHot') IS NULL
    ALTER TABLE dbo.Products ADD IsHot bit NOT NULL CONSTRAINT DF_Products_IsHot DEFAULT 0;
GO

IF COL_LENGTH(N'dbo.Products', N'IsFeatured') IS NULL
    ALTER TABLE dbo.Products ADD IsFeatured bit NOT NULL CONSTRAINT DF_Products_IsFeatured DEFAULT 0;
GO

IF COL_LENGTH(N'dbo.Products', N'IsNew') IS NULL
    ALTER TABLE dbo.Products ADD IsNew bit NOT NULL CONSTRAINT DF_Products_IsNew DEFAULT 0;
GO
