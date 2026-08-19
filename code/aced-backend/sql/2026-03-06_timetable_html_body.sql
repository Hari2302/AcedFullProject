USE [Aced];
GO

IF COL_LENGTH('dbo.TimeTable', 'HtmlBody') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD HtmlBody NVARCHAR(MAX) NULL;
END
GO

/* Optional backfill from EmailTemplate relation */
UPDATE t
SET t.HtmlBody = et.HtmlBody
FROM dbo.TimeTable t
INNER JOIN dbo.EmailTemplate et ON et.Id = t.EmailTemplateId
WHERE t.HtmlBody IS NULL
  AND et.HtmlBody IS NOT NULL;
GO
