USE [Aced];
GO

IF COL_LENGTH('dbo.ExamQuestion', 'QuestionType') IS NULL
BEGIN
  ALTER TABLE dbo.ExamQuestion
    ADD QuestionType NVARCHAR(50) NOT NULL CONSTRAINT DF_ExamQuestion_QuestionType DEFAULT ('text');
END
GO

IF COL_LENGTH('dbo.ExamQuestion', 'OptionsJson') IS NULL
BEGIN
  ALTER TABLE dbo.ExamQuestion
    ADD OptionsJson NVARCHAR(MAX) NULL;
END
GO

IF COL_LENGTH('dbo.ExamQuestion', 'CorrectOption') IS NULL
BEGIN
  ALTER TABLE dbo.ExamQuestion
    ADD CorrectOption NVARCHAR(MAX) NULL;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_ExamQuestion_QuestionType'
    AND parent_object_id = OBJECT_ID('dbo.ExamQuestion')
)
BEGIN
  ALTER TABLE dbo.ExamQuestion
    ADD CONSTRAINT CK_ExamQuestion_QuestionType
    CHECK (QuestionType IN ('text', 'mcq'));
END
GO
