USE [Aced];
GO

IF OBJECT_ID('dbo.TimeTable', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.TimeTable
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Title NVARCHAR(200) NOT NULL,
    ClassId INT NOT NULL,
    TestType NVARCHAR(100) NOT NULL,
    TestTiming NVARCHAR(100) NULL,
    DayOfWeek NVARCHAR(20) NOT NULL,
    ScheduleDate DATE NULL,
    StartTime TIME(0) NULL,
    EndTime TIME(0) NULL,
    Subject NVARCHAR(150) NOT NULL,
    Portions NVARCHAR(2000) NOT NULL,
    NumberOfQuestions INT NOT NULL CONSTRAINT DF_TimeTable_NumberOfQuestions DEFAULT (0),
    Marks INT NOT NULL CONSTRAINT DF_TimeTable_Marks DEFAULT (0),
    TeacherId INT NULL,
    RoomNumber NVARCHAR(50) NULL,
    Notes NVARCHAR(1000) NULL,
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_TimeTable_CreatedDate DEFAULT (GETDATE()),
    ModifiedDate DATETIME NOT NULL CONSTRAINT DF_TimeTable_ModifiedDate DEFAULT (GETDATE()),
    IsActive BIT NOT NULL CONSTRAINT DF_TimeTable_IsActive DEFAULT (1)
  );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_TimeTable_Class'
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT FK_TimeTable_Class
    FOREIGN KEY (ClassId) REFERENCES dbo.Class(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_TimeTable_Teacher'
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT FK_TimeTable_Teacher
    FOREIGN KEY (TeacherId) REFERENCES dbo.Teacher(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTable_DayOfWeek'
    AND parent_object_id = OBJECT_ID('dbo.TimeTable')
)
BEGIN
  UPDATE dbo.TimeTable
  SET DayOfWeek = UPPER(LTRIM(RTRIM(DayOfWeek)))
  WHERE DayOfWeek IS NOT NULL;

  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT CK_TimeTable_DayOfWeek
    CHECK (UPPER(LTRIM(RTRIM(DayOfWeek))) IN ('MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'));
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTable_TimeRange'
    AND parent_object_id = OBJECT_ID('dbo.TimeTable')
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT CK_TimeTable_TimeRange
    CHECK (StartTime < EndTime);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTable_NumberOfQuestions_NonNegative'
    AND parent_object_id = OBJECT_ID('dbo.TimeTable')
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT CK_TimeTable_NumberOfQuestions_NonNegative
    CHECK (NumberOfQuestions >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTable_Marks_NonNegative'
    AND parent_object_id = OBJECT_ID('dbo.TimeTable')
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT CK_TimeTable_Marks_NonNegative
    CHECK (Marks >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_TimeTable_Class_Day_Start'
    AND object_id = OBJECT_ID('dbo.TimeTable')
)
BEGIN
  CREATE INDEX IX_TimeTable_Class_Day_Start
    ON dbo.TimeTable(ClassId, DayOfWeek, StartTime);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_TimeTable_Teacher_Day_Start'
    AND object_id = OBJECT_ID('dbo.TimeTable')
)
BEGIN
  CREATE INDEX IX_TimeTable_Teacher_Day_Start
    ON dbo.TimeTable(TeacherId, DayOfWeek, StartTime);
END
GO

CREATE OR ALTER TRIGGER dbo.trg_TimeTable_ModifiedDate
ON dbo.TimeTable
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE t
  SET ModifiedDate = GETDATE()
  FROM dbo.TimeTable t
  INNER JOIN inserted i ON i.Id = t.Id;
END
GO
