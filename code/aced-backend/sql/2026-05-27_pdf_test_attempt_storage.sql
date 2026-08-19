IF COL_LENGTH('dbo.Exam', 'PdfUrl') IS NULL
BEGIN
  ALTER TABLE dbo.Exam ADD PdfUrl NVARCHAR(1000) NULL;
END;

IF COL_LENGTH('dbo.Exam', 'PdfPath') IS NULL
BEGIN
  ALTER TABLE dbo.Exam ADD PdfPath NVARCHAR(2000) NULL;
END;

IF COL_LENGTH('dbo.Exam', 'OriginalFileName') IS NULL
BEGIN
  ALTER TABLE dbo.Exam ADD OriginalFileName NVARCHAR(255) NULL;
END;

IF COL_LENGTH('dbo.StudentExamAttempt', 'SubmittedPdfUrl') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt ADD SubmittedPdfUrl NVARCHAR(1000) NULL;
END;

IF COL_LENGTH('dbo.StudentExamAttempt', 'SubmittedPdfPath') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt ADD SubmittedPdfPath NVARCHAR(2000) NULL;
END;

IF COL_LENGTH('dbo.StudentExamAttempt', 'SubmittedPdfOriginalFileName') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt ADD SubmittedPdfOriginalFileName NVARCHAR(255) NULL;
END;
