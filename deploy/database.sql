-- Run from the repository root in sqlcmd as a migration administrator.
:ON ERROR EXIT
USE master;
GO
IF SUSER_ID(N'chanshop_app') IS NULL
  THROW 50001, 'Provision the chanshop_app login first', 1;
GO
IF DB_ID(N'ChanShopProd') IS NULL
  CREATE DATABASE ChanShopProd;
GO
USE ChanShopProd;
GO
:r ChanShopBE/database/schema.sql
GO
:r ChanShopBE/database/seed.sql
GO
IF USER_ID(N'chanshop_app') IS NULL
  CREATE USER chanshop_app FOR LOGIN chanshop_app;
REVOKE SELECT, INSERT, UPDATE, DELETE ON SCHEMA::dbo FROM chanshop_app;
GRANT SELECT ON dbo.Roles TO chanshop_app;
GRANT SELECT ON dbo.Categories TO chanshop_app;
GRANT SELECT, INSERT ON dbo.SecurityEvents TO chanshop_app;
GRANT DELETE ON dbo.CartItems TO chanshop_app;
DECLARE @grants nvarchar(max) = N'';
SELECT @grants += N'GRANT SELECT, INSERT, UPDATE ON dbo.' + QUOTENAME(name) + N' TO chanshop_app;'
FROM sys.tables WHERE schema_id=SCHEMA_ID('dbo') AND name IN
('Products','Users','Carts','CartItems','Orders','OrderItems','OrderPayments','PayOSOrders','Messages','Conversations','Reviews','AccountCodes','AuthSessions');
EXEC sp_executesql @grants;
GO
