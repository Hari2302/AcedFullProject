USE [Aced];
GO

IF COL_LENGTH('dbo.StudentExamAttempt', 'MarkAwarded') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
  ADD MarkAwarded DECIMAL(10,2) NULL;
END
GO

IF COL_LENGTH('dbo.StudentExamAttempt', 'TeacherFeedback') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
  ADD TeacherFeedback NVARCHAR(MAX) NULL;
END
GO

IF COL_LENGTH('dbo.StudentExamAttempt', 'GradedDate') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
  ADD GradedDate DATETIME NULL;
END
GO

IF COL_LENGTH('dbo.StudentExamAttempt', 'GradedByTeacherId') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
  ADD GradedByTeacherId INT NULL;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_StudentExamAttempt_GradedByTeacher'
)
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
    ADD CONSTRAINT FK_StudentExamAttempt_GradedByTeacher
    FOREIGN KEY (GradedByTeacherId) REFERENCES dbo.Teacher(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_StudentExamAttempt_MarkAwarded'
    AND parent_object_id = OBJECT_ID('dbo.StudentExamAttempt')
)
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
    ADD CONSTRAINT CK_StudentExamAttempt_MarkAwarded
    CHECK (MarkAwarded IS NULL OR MarkAwarded >= 0);
END
GO
