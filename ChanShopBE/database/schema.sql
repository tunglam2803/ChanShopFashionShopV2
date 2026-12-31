SET QUOTED_IDENTIFIER ON;
IF OBJECT_ID(N'dbo.Roles', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Roles (
    Id INT NOT NULL PRIMARY KEY,
    Name NVARCHAR(100) NOT NULL
  );
END;

IF OBJECT_ID(N'dbo.Categories', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Categories (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    Name NVARCHAR(255) NOT NULL
  );
END;

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Users (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    Username NVARCHAR(255) NOT NULL,
    Email NVARCHAR(255) NOT NULL,
    PasswordHash NVARCHAR(MAX) NOT NULL,
    RoleId INT NOT NULL,
    RefreshToken NVARCHAR(MAX) NULL,
    TokenExpires DATETIME2 NULL,
    CONSTRAINT FK_Users_Roles FOREIGN KEY (RoleId) REFERENCES dbo.Roles(Id)
  );
END;

IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Products (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    Name NVARCHAR(255) NOT NULL,
    Description NVARCHAR(MAX) NOT NULL,
    Price DECIMAL(18,2) NOT NULL,
    CategoryId INT NOT NULL,
    ImageUrl NVARCHAR(MAX) NULL,
    StockQuantity INT NOT NULL CONSTRAINT DF_Products_StockQuantity DEFAULT(0),
    CONSTRAINT FK_Products_Categories FOREIGN KEY (CategoryId) REFERENCES dbo.Categories(Id) ON DELETE CASCADE
  );
END;

IF OBJECT_ID(N'dbo.Carts', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Carts (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    UserId INT NOT NULL,
    CONSTRAINT FK_Carts_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
  );
END;

IF OBJECT_ID(N'dbo.CartItems', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.CartItems (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    CartId INT NOT NULL,
    ProductId INT NOT NULL,
    Quantity INT NOT NULL,
    CONSTRAINT FK_CartItems_Carts FOREIGN KEY (CartId) REFERENCES dbo.Carts(Id) ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE
  );
END;

IF OBJECT_ID(N'dbo.Orders', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Orders (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    UserId INT NOT NULL,
    OrderDate DATETIME2 NOT NULL,
    TotalAmount DECIMAL(18,2) NOT NULL,
    Status NVARCHAR(100) NOT NULL,
    PaymentMethod NVARCHAR(100) NULL,
    CustomerName NVARCHAR(255) NULL,
    CustomerEmail NVARCHAR(255) NULL,
    DeliveryAddress NVARCHAR(MAX) NULL,
    CONSTRAINT FK_Orders_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
  );
END;

IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.OrderItems (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    OrderId INT NOT NULL,
    ProductId INT NOT NULL,
    Quantity INT NOT NULL,
    PriceAtPurchase DECIMAL(18,2) NOT NULL,
    CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE
  );
END;

IF OBJECT_ID(N'dbo.Conversations', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Conversations (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    CustomerId INT NOT NULL,
    AdminId INT NULL,
    Status NVARCHAR(20) NOT NULL CONSTRAINT DF_Conversations_Status DEFAULT(N'Open'),
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Conversations_CreatedAt DEFAULT(SYSUTCDATETIME()),
    UpdatedAt DATETIME2 NOT NULL CONSTRAINT DF_Conversations_UpdatedAt DEFAULT(SYSUTCDATETIME()),
    LastMessageAt DATETIME2 NULL,
    LastMessagePreview NVARCHAR(255) NULL,
    CustomerUnreadCount INT NOT NULL CONSTRAINT DF_Conversations_CustomerUnreadCount DEFAULT(0),
    AdminUnreadCount INT NOT NULL CONSTRAINT DF_Conversations_AdminUnreadCount DEFAULT(0),
    CONSTRAINT FK_Conversations_Customer FOREIGN KEY (CustomerId) REFERENCES dbo.Users(Id) ON DELETE CASCADE,
    CONSTRAINT FK_Conversations_Admin FOREIGN KEY (AdminId) REFERENCES dbo.Users(Id)
  );
  CREATE UNIQUE INDEX UX_Conversations_Customer ON dbo.Conversations(CustomerId);
END;

IF OBJECT_ID(N'dbo.Messages', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Messages (
    Id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    ConversationId INT NOT NULL,
    SenderId INT NOT NULL,
    Content NVARCHAR(2000) NULL,
    ImageUrl NVARCHAR(MAX) NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Messages_CreatedAt DEFAULT(SYSUTCDATETIME()),
    IsRead BIT NOT NULL CONSTRAINT DF_Messages_IsRead DEFAULT(0),
    CONSTRAINT FK_Messages_Conversation FOREIGN KEY (ConversationId) REFERENCES dbo.Conversations(Id) ON DELETE CASCADE,
    CONSTRAINT FK_Messages_Sender FOREIGN KEY (SenderId) REFERENCES dbo.Users(Id),
    CONSTRAINT CK_Messages_ContentOrImage CHECK (LEN(LTRIM(COALESCE(Content, N''))) > 0 OR LEN(COALESCE(ImageUrl, N'')) > 0)
  );
  CREATE INDEX IX_Messages_Conversation_CreatedAt ON dbo.Messages(ConversationId, CreatedAt DESC);
END;

IF COL_LENGTH('dbo.Orders', 'PaymentMethod') IS NULL
  ALTER TABLE dbo.Orders ADD PaymentMethod NVARCHAR(100) NULL;
IF COL_LENGTH('dbo.Orders', 'CustomerName') IS NULL
  ALTER TABLE dbo.Orders ADD CustomerName NVARCHAR(255) NULL;
IF COL_LENGTH('dbo.Orders', 'CustomerEmail') IS NULL
  ALTER TABLE dbo.Orders ADD CustomerEmail NVARCHAR(255) NULL;
IF COL_LENGTH('dbo.Orders', 'DeliveryAddress') IS NULL
  ALTER TABLE dbo.Orders ADD DeliveryAddress NVARCHAR(MAX) NULL;

IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE Id = 1)
  INSERT INTO dbo.Roles (Id, Name) VALUES (1, N'Admin');
IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE Id = 2)
  INSERT INTO dbo.Roles (Id, Name) VALUES (2, N'User');

IF NOT EXISTS (SELECT 1 FROM dbo.Categories WHERE Id = 1)
  SET IDENTITY_INSERT dbo.Categories ON;
IF NOT EXISTS (SELECT 1 FROM dbo.Categories WHERE Id = 1)
  INSERT INTO dbo.Categories (Id, Name) VALUES (1, N'Áo Nam');
IF EXISTS (SELECT 1 FROM dbo.Categories WHERE Id = 1) AND OBJECTPROPERTY(OBJECT_ID('dbo.Categories'), 'TableHasIdentity') = 1
  SET IDENTITY_INSERT dbo.Categories OFF;

IF COL_LENGTH('dbo.Products','StockQuantity') IS NULL
  ALTER TABLE dbo.Products ADD StockQuantity INT NOT NULL DEFAULT 0;
IF COL_LENGTH('dbo.Products','Archived') IS NULL
  ALTER TABLE dbo.Products ADD Archived BIT NOT NULL DEFAULT 0;
IF COL_LENGTH('dbo.Users','Phone') IS NULL
  ALTER TABLE dbo.Users ADD Phone NVARCHAR(20);
IF COL_LENGTH('dbo.Users','Address') IS NULL
  ALTER TABLE dbo.Users ADD Address NVARCHAR(500);
IF COL_LENGTH('dbo.Users','FullName') IS NULL
  ALTER TABLE dbo.Users ADD FullName NVARCHAR(120);
IF COL_LENGTH('dbo.Orders','Phone') IS NULL
  ALTER TABLE dbo.Orders ADD Phone NVARCHAR(20);
IF COL_LENGTH('dbo.Orders','Note') IS NULL
  ALTER TABLE dbo.Orders ADD Note NVARCHAR(500);
IF COL_LENGTH('dbo.Orders','RequestKey') IS NULL
  ALTER TABLE dbo.Orders ADD RequestKey VARCHAR(64);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='UX_OrderRequest' AND object_id=OBJECT_ID('dbo.Orders'))
  EXEC('CREATE UNIQUE INDEX UX_OrderRequest ON dbo.Orders(UserId, RequestKey) WHERE RequestKey IS NOT NULL');
IF COL_LENGTH('dbo.OrderItems','Size') IS NULL
  ALTER TABLE dbo.OrderItems ADD Size NVARCHAR(12);
IF COL_LENGTH('dbo.OrderItems','ProductName') IS NULL
  ALTER TABLE dbo.OrderItems ADD ProductName NVARCHAR(255);

IF OBJECT_ID(N'dbo.Reviews', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Reviews (
    UserId INT NOT NULL REFERENCES dbo.Users(Id),
    ProductId INT NOT NULL REFERENCES dbo.Products(Id),
    Rating TINYINT NOT NULL CHECK (Rating BETWEEN 1 AND 5),
    Comment NVARCHAR(1000) NOT NULL,
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    PRIMARY KEY(ProductId, UserId)
  );
END;

-- Only prepaid orders have a payment record. COD and historical orders stay intact.
IF OBJECT_ID(N'dbo.OrderPayments',N'U') IS NULL
BEGIN
  CREATE TABLE dbo.OrderPayments (
    OrderId INT PRIMARY KEY REFERENCES dbo.Orders(Id),
    Reference VARCHAR(32) NOT NULL UNIQUE,
    PaidAt DATETIME2 NULL,
    TransactionId VARCHAR(80) NULL,
    ConfirmedBy INT NULL REFERENCES dbo.Users(Id),
    GatewayMode VARCHAR(12) NULL,
    Receiver NVARCHAR(500) NULL
  );
  CREATE UNIQUE INDEX UX_OrderPayments_Transaction ON dbo.OrderPayments(TransactionId)
    WHERE TransactionId IS NOT NULL;
END;

IF OBJECT_ID(N'dbo.PayOSOrders',N'U') IS NULL
BEGIN
  CREATE TABLE dbo.PayOSOrders (
    OrderId INT PRIMARY KEY REFERENCES dbo.OrderPayments(OrderId),
    OrderCode BIGINT NOT NULL UNIQUE,
    LinkId VARCHAR(60) NOT NULL UNIQUE,
    CheckoutUrl NVARCHAR(512) NOT NULL,
    QrCode NVARCHAR(2048) NOT NULL,
    ExpiresAt DATETIME2 NOT NULL,
    NextQueryAt DATETIME2 NOT NULL
  );
  CREATE INDEX IX_PayOSOrders_NextQueryAt ON dbo.PayOSOrders(NextQueryAt);
END;

IF COL_LENGTH('dbo.Users','SecurityVersion') IS NULL
 ALTER TABLE dbo.Users ADD SecurityVersion int NOT NULL DEFAULT 0,
 EmailVerified bit NOT NULL DEFAULT 0, LastOtp bigint NULL,
 Failures int NOT NULL DEFAULT 0, LockedUntil datetime2 NULL;
IF OBJECT_ID('dbo.AuthSessions') IS NULL
 CREATE TABLE dbo.AuthSessions(
 Sid varchar(36) PRIMARY KEY, UserId int NOT NULL REFERENCES Users(Id),
 Version int NOT NULL, RoleName nvarchar(100) NOT NULL,
 RefreshHash char(64) NOT NULL, CsrfHash char(64) NOT NULL,
 UntilUtc datetime2 NOT NULL, Revoked bit NOT NULL DEFAULT 0);
IF OBJECT_ID('dbo.AccountCodes') IS NULL
 CREATE TABLE dbo.AccountCodes(
 UserId int REFERENCES Users(Id), Purpose varchar(10), Digest char(64) NOT NULL,
 Version int NOT NULL, UntilUtc datetime2 NOT NULL, PRIMARY KEY(UserId,Purpose));
IF OBJECT_ID('dbo.SecurityEvents') IS NULL
BEGIN
 CREATE TABLE dbo.SecurityEvents(
 EventId bigint IDENTITY PRIMARY KEY, AtUtc datetime2 DEFAULT SYSUTCDATETIME(),
 UserId int, Action varchar(120), ResourceId int, Result int,
 CorrelationId varchar(36), Severity varchar(10), IpTag varchar(16));
 CREATE INDEX IX_EventTime ON dbo.SecurityEvents(AtUtc DESC);
END;
