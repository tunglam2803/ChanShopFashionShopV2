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
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::dbo TO chanshop_app;
GO
