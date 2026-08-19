USE [Aced];
GO

IF COL_LENGTH('dbo.TimeTable', 'TestType') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable ADD TestType NVARCHAR(100) NULL;
END
GO

IF COL_LENGTH('dbo.TimeTable', 'TestTiming') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable ADD TestTiming NVARCHAR(100) NULL;
END
GO

IF COL_LENGTH('dbo.TimeTable', 'Portions') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable ADD Portions NVARCHAR(2000) NULL;
END
GO

IF COL_LENGTH('dbo.TimeTable', 'NumberOfQuestions') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable ADD NumberOfQuestions INT NULL;
END
GO

IF COL_LENGTH('dbo.TimeTable', 'Marks') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable ADD Marks INT NULL;
END
GO

IF EXISTS (
  SELECT 1
  FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.TimeTable')
    AND name = 'StartTime'
    AND is_nullable = 0
)
BEGIN
  ALTER TABLE dbo.TimeTable ALTER COLUMN StartTime TIME(0) NULL;
END
GO

IF EXISTS (
  SELECT 1
  FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.TimeTable')
    AND name = 'EndTime'
    AND is_nullable = 0
)
BEGIN
  ALTER TABLE dbo.TimeTable ALTER COLUMN EndTime TIME(0) NULL;
END
GO

UPDATE dbo.TimeTable
SET
  TestType = ISNULL(NULLIF(LTRIM(RTRIM(TestType)), ''), 'WEEKEND TEST'),
  Portions = ISNULL(NULLIF(LTRIM(RTRIM(Portions)), ''), ISNULL(NULLIF(LTRIM(RTRIM(Notes)), ''), 'NA')),
  NumberOfQuestions = ISNULL(NumberOfQuestions, 0),
  Marks = ISNULL(Marks, 0)
WHERE
  TestType IS NULL OR LTRIM(RTRIM(TestType)) = ''
  OR Portions IS NULL OR LTRIM(RTRIM(Portions)) = ''
  OR NumberOfQuestions IS NULL
  OR Marks IS NULL;
GO

IF EXISTS (
  SELECT 1
  FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.TimeTable')
    AND name = 'TestType'
    AND is_nullable = 1
)
BEGIN
  ALTER TABLE dbo.TimeTable ALTER COLUMN TestType NVARCHAR(100) NOT NULL;
END
GO

IF EXISTS (
  SELECT 1
  FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.TimeTable')
    AND name = 'Portions'
    AND is_nullable = 1
)
BEGIN
  ALTER TABLE dbo.TimeTable ALTER COLUMN Portions NVARCHAR(2000) NOT NULL;
END
GO

IF EXISTS (
  SELECT 1
  FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.TimeTable')
    AND name = 'NumberOfQuestions'
    AND is_nullable = 1
)
BEGIN
  ALTER TABLE dbo.TimeTable ALTER COLUMN NumberOfQuestions INT NOT NULL;
END
GO

IF EXISTS (
  SELECT 1
  FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.TimeTable')
    AND name = 'Marks'
    AND is_nullable = 1
)
BEGIN
  ALTER TABLE dbo.TimeTable ALTER COLUMN Marks INT NOT NULL;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.default_constraints
  WHERE name = 'DF_TimeTable_NumberOfQuestions'
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT DF_TimeTable_NumberOfQuestions DEFAULT (0) FOR NumberOfQuestions;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.default_constraints
  WHERE name = 'DF_TimeTable_Marks'
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT DF_TimeTable_Marks DEFAULT (0) FOR Marks;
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
    ADD CONSTRAINT CK_TimeTable_NumberOfQuestions_NonNegative CHECK (NumberOfQuestions >= 0);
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
    ADD CONSTRAINT CK_TimeTable_Marks_NonNegative CHECK (Marks >= 0);
END
GO
