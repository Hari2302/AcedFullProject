USE [Aced];
GO

/* Add student mode: ONLINE / OFFLINE */
IF COL_LENGTH('dbo.Student', 'StudyMode') IS NULL
BEGIN
  ALTER TABLE dbo.Student
    ADD StudyMode NVARCHAR(20) NOT NULL
      CONSTRAINT DF_Student_StudyMode DEFAULT ('OFFLINE');
END
GO

/* Add student language medium: ENGLISH / TAMIL */
IF COL_LENGTH('dbo.Student', 'Medium') IS NULL
BEGIN
  ALTER TABLE dbo.Student
    ADD Medium NVARCHAR(20) NOT NULL
      CONSTRAINT DF_Student_Medium DEFAULT ('ENGLISH');
END
GO

/* Normalize old/current data into allowed values */
UPDATE dbo.Student
SET StudyMode = CASE
  WHEN UPPER(LTRIM(RTRIM(ISNULL(StudyMode, '')))) = 'ONLINE' THEN 'ONLINE'
  ELSE 'OFFLINE'
END,
Medium = CASE
  WHEN UPPER(LTRIM(RTRIM(ISNULL(Medium, '')))) IN ('ENGLISH', 'EGLISH') THEN 'ENGLISH'
  WHEN UPPER(LTRIM(RTRIM(ISNULL(Medium, '')))) = 'TAMIL' THEN 'TAMIL'
  ELSE 'ENGLISH'
END;
GO

/* Allowed values for StudyMode */
IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_Student_StudyMode'
    AND parent_object_id = OBJECT_ID('dbo.Student')
)
BEGIN
  ALTER TABLE dbo.Student
    ADD CONSTRAINT CK_Student_StudyMode
      CHECK (StudyMode IN ('ONLINE', 'OFFLINE'));
END
GO

/* Allowed values for Medium */
IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_Student_Medium'
    AND parent_object_id = OBJECT_ID('dbo.Student')
)
BEGIN
  ALTER TABLE dbo.Student
    ADD CONSTRAINT CK_Student_Medium
      CHECK (Medium IN ('ENGLISH', 'TAMIL'));
END
GO

