:ON ERROR EXIT
USE master;
GO
IF DB_ID(N'ChanShopProd') IS NULL
  CREATE DATABASE ChanShopProd;
GO
USE ChanShopProd;
GO
:r ChanShopBE/database/schema.sql
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM dbo.Products)
BEGIN
  SET IDENTITY_INSERT dbo.Categories ON;
  INSERT INTO dbo.Categories (Id, Name)
    SELECT Id, Name FROM ChanShopDev.dbo.Categories s
    WHERE NOT EXISTS (SELECT 1 FROM dbo.Categories d WHERE d.Id=s.Id);
  SET IDENTITY_INSERT dbo.Categories OFF;
  SET IDENTITY_INSERT dbo.Products ON;
  INSERT INTO dbo.Products (Id, Name, Description, Price, CategoryId, ImageUrl, StockQuantity, Archived)
    SELECT Id, Name, Description, Price, CategoryId, ImageUrl, StockQuantity, Archived
    FROM ChanShopDev.dbo.Products;
  SET IDENTITY_INSERT dbo.Products OFF;
END;
COMMIT;
SELECT COUNT(*) AS Products FROM dbo.Products;
GO
