USE [Aced];
GO

IF OBJECT_ID('dbo.EmailTemplate', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.EmailTemplate
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    TemplateName NVARCHAR(200) NOT NULL,
    Subject NVARCHAR(300) NOT NULL,
    HtmlBody NVARCHAR(MAX) NOT NULL,
    CreatedBy NVARCHAR(150) NOT NULL,
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_EmailTemplate_CreatedDate DEFAULT (GETDATE()),
    ModifiedDate DATETIME NOT NULL CONSTRAINT DF_EmailTemplate_ModifiedDate DEFAULT (GETDATE()),
    IsActive BIT NOT NULL CONSTRAINT DF_EmailTemplate_IsActive DEFAULT (1)
  );
END
GO

IF OBJECT_ID('dbo.EmailTemplateDispatchLog', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.EmailTemplateDispatchLog
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    EmailTemplateId INT NULL,
    TotalRecipients INT NOT NULL,
    RecipientEmails NVARCHAR(MAX) NOT NULL,
    SentBy NVARCHAR(150) NOT NULL,
    SentDate DATETIME NOT NULL CONSTRAINT DF_EmailTemplateDispatchLog_SentDate DEFAULT (GETDATE())
  );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_EmailTemplateDispatchLog_EmailTemplate'
)
BEGIN
  ALTER TABLE dbo.EmailTemplateDispatchLog
    ADD CONSTRAINT FK_EmailTemplateDispatchLog_EmailTemplate
    FOREIGN KEY (EmailTemplateId) REFERENCES dbo.EmailTemplate(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_EmailTemplateDispatchLog_TotalRecipients_NonNegative'
    AND parent_object_id = OBJECT_ID('dbo.EmailTemplateDispatchLog')
)
BEGIN
  ALTER TABLE dbo.EmailTemplateDispatchLog
    ADD CONSTRAINT CK_EmailTemplateDispatchLog_TotalRecipients_NonNegative
    CHECK (TotalRecipients >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_EmailTemplate_CreatedDate'
    AND object_id = OBJECT_ID('dbo.EmailTemplate')
)
BEGIN
  CREATE INDEX IX_EmailTemplate_CreatedDate
    ON dbo.EmailTemplate(CreatedDate DESC, Id DESC);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_EmailTemplateDispatchLog_SentDate'
    AND object_id = OBJECT_ID('dbo.EmailTemplateDispatchLog')
)
BEGIN
  CREATE INDEX IX_EmailTemplateDispatchLog_SentDate
    ON dbo.EmailTemplateDispatchLog(SentDate DESC, Id DESC);
END
GO

CREATE OR ALTER TRIGGER dbo.trg_EmailTemplate_ModifiedDate
ON dbo.EmailTemplate
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE t
  SET ModifiedDate = GETDATE()
  FROM dbo.EmailTemplate t
  INNER JOIN inserted i ON i.Id = t.Id;
END
GO
