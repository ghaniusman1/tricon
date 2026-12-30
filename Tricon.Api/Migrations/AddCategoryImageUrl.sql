IF COL_LENGTH('Categories', 'ImageUrl') IS NULL
    ALTER TABLE Categories ADD ImageUrl nvarchar(500) NOT NULL CONSTRAINT DF_Categories_ImageUrl DEFAULT N'';
GO
