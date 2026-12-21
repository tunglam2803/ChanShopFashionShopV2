IF NOT EXISTS (SELECT 1 FROM dbo.Categories WHERE Name = N'Áo Nam')
  INSERT INTO dbo.Categories (Name) VALUES (N'Áo Nam');

IF NOT EXISTS (SELECT 1 FROM dbo.Categories WHERE Name = N'Quần Nam')
  INSERT INTO dbo.Categories (Name) VALUES (N'Quần Nam');

IF NOT EXISTS (SELECT 1 FROM dbo.Categories WHERE Name = N'Phụ kiện')
  INSERT INTO dbo.Categories (Name) VALUES (N'Phụ kiện');
