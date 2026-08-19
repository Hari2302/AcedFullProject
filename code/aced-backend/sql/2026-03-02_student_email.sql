USE [Aced];
GO

/* Add student email column */
IF COL_LENGTH('dbo.Student', 'Email') IS NULL
BEGIN
  ALTER TABLE dbo.Student
    ADD Email NVARCHAR(255) NULL;
END
GO
