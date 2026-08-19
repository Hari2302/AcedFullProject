SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.AdminUsers', 'MobileNumber') IS NULL
BEGIN
  ALTER TABLE dbo.AdminUsers
    ADD MobileNumber NVARCHAR(30) NULL;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_AdminUsers_MobileNumber'
    AND object_id = OBJECT_ID('dbo.AdminUsers')
)
BEGIN
  CREATE INDEX IX_AdminUsers_MobileNumber
    ON dbo.AdminUsers (MobileNumber)
    WHERE MobileNumber IS NOT NULL;
END
GO

