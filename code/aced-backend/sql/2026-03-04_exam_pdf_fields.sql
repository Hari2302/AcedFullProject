USE [Aced];
GO

IF COL_LENGTH('dbo.Exam', 'TotalMark') IS NULL
BEGIN
  ALTER TABLE dbo.Exam
    ADD TotalMark INT NOT NULL
      CONSTRAINT DF_Exam_TotalMark DEFAULT (0);
END
GO

IF COL_LENGTH('dbo.Exam', 'TimeTakeMinutes') IS NULL
BEGIN
  ALTER TABLE dbo.Exam
    ADD TimeTakeMinutes INT NOT NULL
      CONSTRAINT DF_Exam_TimeTakeMinutes DEFAULT (0);
END
GO

IF COL_LENGTH('dbo.Exam', 'PdfUrl') IS NULL
BEGIN
  ALTER TABLE dbo.Exam
    ADD PdfUrl NVARCHAR(500) NULL;
END
GO

IF COL_LENGTH('dbo.Exam', 'PdfPath') IS NULL
BEGIN
  ALTER TABLE dbo.Exam
    ADD PdfPath NVARCHAR(1000) NULL;
END
GO

IF COL_LENGTH('dbo.Exam', 'OriginalFileName') IS NULL
BEGIN
  ALTER TABLE dbo.Exam
    ADD OriginalFileName NVARCHAR(255) NULL;
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_Exam_TotalMark_Positive'
    AND parent_object_id = OBJECT_ID('dbo.Exam')
)
BEGIN
  ALTER TABLE dbo.Exam
    ADD CONSTRAINT CK_Exam_TotalMark_Positive
      CHECK (TotalMark >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_Exam_TimeTakeMinutes_Positive'
    AND parent_object_id = OBJECT_ID('dbo.Exam')
)
BEGIN
  ALTER TABLE dbo.Exam
    ADD CONSTRAINT CK_Exam_TimeTakeMinutes_Positive
      CHECK (TimeTakeMinutes >= 0);
END
GO
