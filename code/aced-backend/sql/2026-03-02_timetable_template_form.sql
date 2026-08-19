USE [Aced];
GO

IF OBJECT_ID('dbo.TimeTableTemplateHeader', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.TimeTableTemplateHeader
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    InstituteName NVARCHAR(200) NOT NULL,
    ProgramTitle NVARCHAR(300) NOT NULL,
    ReportTitle NVARCHAR(300) NOT NULL,
    CreatedBy NVARCHAR(150) NOT NULL,
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_TimeTableTemplateHeader_CreatedDate DEFAULT (GETDATE()),
    ModifiedDate DATETIME NOT NULL CONSTRAINT DF_TimeTableTemplateHeader_ModifiedDate DEFAULT (GETDATE()),
    IsActive BIT NOT NULL CONSTRAINT DF_TimeTableTemplateHeader_IsActive DEFAULT (1)
  );
END
GO

IF OBJECT_ID('dbo.TimeTableTemplateRow', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.TimeTableTemplateRow
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    TemplateHeaderId INT NOT NULL,
    RowOrder INT NOT NULL,
    TestName NVARCHAR(120) NOT NULL,
    TestTiming NVARCHAR(120) NOT NULL,
    ScheduleDate DATE NOT NULL,
    DayOfWeek NVARCHAR(20) NOT NULL,
    Subject NVARCHAR(150) NOT NULL,
    Portions NVARCHAR(2000) NOT NULL,
    NumberOfQuestions INT NOT NULL,
    Marks INT NOT NULL,
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_TimeTableTemplateRow_CreatedDate DEFAULT (GETDATE()),
    ModifiedDate DATETIME NOT NULL CONSTRAINT DF_TimeTableTemplateRow_ModifiedDate DEFAULT (GETDATE()),
    IsActive BIT NOT NULL CONSTRAINT DF_TimeTableTemplateRow_IsActive DEFAULT (1)
  );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_TimeTableTemplateRow_Header'
)
BEGIN
  ALTER TABLE dbo.TimeTableTemplateRow
    ADD CONSTRAINT FK_TimeTableTemplateRow_Header
    FOREIGN KEY (TemplateHeaderId) REFERENCES dbo.TimeTableTemplateHeader(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTableTemplateRow_DayOfWeek'
    AND parent_object_id = OBJECT_ID('dbo.TimeTableTemplateRow')
)
BEGIN
  ALTER TABLE dbo.TimeTableTemplateRow
    ADD CONSTRAINT CK_TimeTableTemplateRow_DayOfWeek
    CHECK (UPPER(LTRIM(RTRIM(DayOfWeek))) IN ('MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'));
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTableTemplateRow_RowOrder_Positive'
    AND parent_object_id = OBJECT_ID('dbo.TimeTableTemplateRow')
)
BEGIN
  ALTER TABLE dbo.TimeTableTemplateRow
    ADD CONSTRAINT CK_TimeTableTemplateRow_RowOrder_Positive
    CHECK (RowOrder > 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTableTemplateRow_NumberOfQuestions_NonNegative'
    AND parent_object_id = OBJECT_ID('dbo.TimeTableTemplateRow')
)
BEGIN
  ALTER TABLE dbo.TimeTableTemplateRow
    ADD CONSTRAINT CK_TimeTableTemplateRow_NumberOfQuestions_NonNegative
    CHECK (NumberOfQuestions >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTableTemplateRow_Marks_NonNegative'
    AND parent_object_id = OBJECT_ID('dbo.TimeTableTemplateRow')
)
BEGIN
  ALTER TABLE dbo.TimeTableTemplateRow
    ADD CONSTRAINT CK_TimeTableTemplateRow_Marks_NonNegative
    CHECK (Marks >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_TimeTableTemplateRow_Header_Order'
    AND object_id = OBJECT_ID('dbo.TimeTableTemplateRow')
)
BEGIN
  CREATE INDEX IX_TimeTableTemplateRow_Header_Order
    ON dbo.TimeTableTemplateRow(TemplateHeaderId, RowOrder, Id);
END
GO

CREATE OR ALTER TRIGGER dbo.trg_TimeTableTemplateHeader_ModifiedDate
ON dbo.TimeTableTemplateHeader
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE h
  SET ModifiedDate = GETDATE()
  FROM dbo.TimeTableTemplateHeader h
  INNER JOIN inserted i ON i.Id = h.Id;
END
GO

CREATE OR ALTER TRIGGER dbo.trg_TimeTableTemplateRow_ModifiedDate
ON dbo.TimeTableTemplateRow
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE r
  SET ModifiedDate = GETDATE()
  FROM dbo.TimeTableTemplateRow r
  INNER JOIN inserted i ON i.Id = r.Id;
END
GO
