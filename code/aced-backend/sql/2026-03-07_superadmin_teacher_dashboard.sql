SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* 1) Teacher: add assigned ClassId for class-based access */
IF COL_LENGTH('dbo.Teacher', 'ClassId') IS NULL
BEGIN
  ALTER TABLE dbo.Teacher
    ADD ClassId INT NULL;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_Teacher_Class'
)
BEGIN
  ALTER TABLE dbo.Teacher
    ADD CONSTRAINT FK_Teacher_Class
    FOREIGN KEY (ClassId) REFERENCES dbo.[Class](Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_Teacher_ClassId'
    AND object_id = OBJECT_ID('dbo.Teacher')
)
BEGIN
  CREATE INDEX IX_Teacher_ClassId ON dbo.Teacher(ClassId);
END
GO

/* 2) Exam: teacher test fields */
IF COL_LENGTH('dbo.Exam', 'Portion') IS NULL
BEGIN
  ALTER TABLE dbo.Exam ADD Portion NVARCHAR(2000) NULL;
END
GO

IF COL_LENGTH('dbo.Exam', 'StartTime') IS NULL
BEGIN
  ALTER TABLE dbo.Exam ADD StartTime TIME(0) NULL;
END
GO

IF COL_LENGTH('dbo.Exam', 'EndTime') IS NULL
BEGIN
  ALTER TABLE dbo.Exam ADD EndTime TIME(0) NULL;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_Exam_StartEndTime'
    AND parent_object_id = OBJECT_ID('dbo.Exam')
)
BEGIN
  ALTER TABLE dbo.Exam
    ADD CONSTRAINT CK_Exam_StartEndTime
    CHECK (
      StartTime IS NULL
      OR EndTime IS NULL
      OR StartTime < EndTime
    );
END
GO

/* 3) SuperAdmin role support (data-level). Replace username/email as needed. */
/* Example:
UPDATE dbo.AdminUsers
SET Role = 'SuperAdmin'
WHERE Email = 'superadmin@yourdomain.com';
*/
GO

