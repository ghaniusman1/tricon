SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('Products', 'VariantPricesJson') IS NULL
    ALTER TABLE Products ADD VariantPricesJson nvarchar(max) NOT NULL CONSTRAINT DF_Products_VariantPricesJson DEFAULT N'[]';

IF COL_LENGTH('ProductReviews', 'ImageUrl') IS NULL
    ALTER TABLE ProductReviews ADD ImageUrl nvarchar(500) NOT NULL CONSTRAINT DF_ProductReviews_ImageUrl DEFAULT N'';

IF COL_LENGTH('ProductReviews', 'IsApproved') IS NULL
    ALTER TABLE ProductReviews ADD IsApproved bit NOT NULL CONSTRAINT DF_ProductReviews_IsApproved DEFAULT 1;

IF NOT EXISTS (SELECT 1 FROM AspNetRoles WHERE NormalizedName = N'EDITOR')
    INSERT INTO AspNetRoles (Id, Name, NormalizedName, ConcurrencyStamp)
    VALUES (LOWER(NEWID()), N'Editor', N'EDITOR', LOWER(NEWID()));
GO
