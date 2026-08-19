SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.TimeTable', 'StartDate') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD StartDate DATE NULL;
END
GO

IF COL_LENGTH('dbo.TimeTable', 'EndDate') IS NULL
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD EndDate DATE NULL;
END
GO

UPDATE dbo.TimeTable
SET StartDate = CAST(ScheduleDate AS DATE)
WHERE StartDate IS NULL
  AND ScheduleDate IS NOT NULL;
GO

UPDATE dbo.TimeTable
SET EndDate = CAST(ScheduleDate AS DATE)
WHERE EndDate IS NULL
  AND ScheduleDate IS NOT NULL;
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_TimeTable_StartEndDate'
    AND parent_object_id = OBJECT_ID('dbo.TimeTable')
)
BEGIN
  ALTER TABLE dbo.TimeTable
    ADD CONSTRAINT CK_TimeTable_StartEndDate
    CHECK (
      StartDate IS NULL
      OR EndDate IS NULL
      OR StartDate <= EndDate
    );
END
GO
