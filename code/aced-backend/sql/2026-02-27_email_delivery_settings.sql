USE [Aced];
GO

IF OBJECT_ID('dbo.EmailDeliverySettings', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.EmailDeliverySettings
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    SenderName NVARCHAR(120) NULL,
    ProviderService NVARCHAR(50) NULL,
    SmtpHost NVARCHAR(200) NULL,
    SmtpPort INT NULL,
    IsSecure BIT NOT NULL CONSTRAINT DF_EmailDeliverySettings_IsSecure DEFAULT (0),
    SmtpUser NVARCHAR(200) NOT NULL,
    SmtpPass NVARCHAR(500) NOT NULL,
    Priority INT NOT NULL CONSTRAINT DF_EmailDeliverySettings_Priority DEFAULT (1),
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_EmailDeliverySettings_CreatedDate DEFAULT (GETDATE()),
    ModifiedDate DATETIME NOT NULL CONSTRAINT DF_EmailDeliverySettings_ModifiedDate DEFAULT (GETDATE()),
    IsActive BIT NOT NULL CONSTRAINT DF_EmailDeliverySettings_IsActive DEFAULT (1)
  );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_EmailDeliverySettings_Config'
    AND parent_object_id = OBJECT_ID('dbo.EmailDeliverySettings')
)
BEGIN
  ALTER TABLE dbo.EmailDeliverySettings
    ADD CONSTRAINT CK_EmailDeliverySettings_Config
    CHECK (
      (ProviderService IS NOT NULL AND LTRIM(RTRIM(ProviderService)) <> '')
      OR
      (SmtpHost IS NOT NULL AND LTRIM(RTRIM(SmtpHost)) <> '')
    );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_EmailDeliverySettings_Priority'
    AND parent_object_id = OBJECT_ID('dbo.EmailDeliverySettings')
)
BEGIN
  ALTER TABLE dbo.EmailDeliverySettings
    ADD CONSTRAINT CK_EmailDeliverySettings_Priority
    CHECK (Priority >= 1);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_EmailDeliverySettings_ActivePriority'
    AND object_id = OBJECT_ID('dbo.EmailDeliverySettings')
)
BEGIN
  CREATE INDEX IX_EmailDeliverySettings_ActivePriority
    ON dbo.EmailDeliverySettings(IsActive, Priority, Id);
END
GO

CREATE OR ALTER TRIGGER dbo.trg_EmailDeliverySettings_ModifiedDate
ON dbo.EmailDeliverySettings
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE e
  SET ModifiedDate = GETDATE()
  FROM dbo.EmailDeliverySettings e
  INNER JOIN inserted i ON i.Id = e.Id;
END
GO

