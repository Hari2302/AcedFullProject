/* Professional assignment fields: title, description, deadline date */

IF COL_LENGTH('dbo.Assignment', 'Description') IS NULL
BEGIN
  ALTER TABLE dbo.Assignment
  ADD Description NVARCHAR(MAX) NULL;
END
GO

IF COL_LENGTH('dbo.Assignment', 'DeadlineDate') IS NULL
BEGIN
  ALTER TABLE dbo.Assignment
  ADD DeadlineDate DATE NULL;
END
GO

IF COL_LENGTH('dbo.Assignment', 'DueDate') IS NOT NULL
BEGIN
  UPDATE dbo.Assignment
  SET DeadlineDate = CAST(DueDate AS DATE)
  WHERE DeadlineDate IS NULL
    AND DueDate IS NOT NULL;
END
GO

IF COL_LENGTH('dbo.Assignment', 'DueDate') IS NOT NULL
BEGIN
  ALTER TABLE dbo.Assignment
  ALTER COLUMN DueDate DATE NULL;
END
GO

UPDATE dbo.Assignment
SET Description = COALESCE(NULLIF(LTRIM(RTRIM(Description)), ''), 'Assignment details pending.')
WHERE Description IS NULL OR LTRIM(RTRIM(Description)) = '';
GO

IF COL_LENGTH('dbo.Assignment', 'Description') IS NOT NULL
BEGIN
  ALTER TABLE dbo.Assignment
  ALTER COLUMN Description NVARCHAR(MAX) NOT NULL;
END
GO

IF COL_LENGTH('dbo.Assignment', 'DeadlineDate') IS NOT NULL
BEGIN
  ALTER TABLE dbo.Assignment
  ALTER COLUMN DeadlineDate DATE NOT NULL;
END
GO

/* Optional cleanup after code is deployed and verified.
ALTER TABLE dbo.Assignment DROP COLUMN DueDate;
GO
*/
