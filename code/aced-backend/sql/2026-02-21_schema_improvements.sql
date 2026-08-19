USE [Aced];
GO

/* 1) Teacher: add Email + PhoneNumber (idempotent) */
IF COL_LENGTH('dbo.Teacher', 'Email') IS NULL
BEGIN
  ALTER TABLE dbo.Teacher ADD Email NVARCHAR(200) NULL;
END
GO

IF COL_LENGTH('dbo.Teacher', 'PhoneNumber') IS NULL
BEGIN
  ALTER TABLE dbo.Teacher ADD PhoneNumber NVARCHAR(20) NULL;
END
GO

/* 2) ErrorLog: ensure Source column exists for API route context */
IF COL_LENGTH('dbo.ErrorLog', 'Source') IS NULL
BEGIN
  ALTER TABLE dbo.ErrorLog ADD Source NVARCHAR(200) NULL;
END
GO

/* 3) Useful indexes for operational logs */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_ActivityLog_ActionDate'
    AND object_id = OBJECT_ID('dbo.ActivityLog')
)
BEGIN
  CREATE INDEX IX_ActivityLog_ActionDate ON dbo.ActivityLog(ActionDate DESC);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_ErrorLog_ErrorDate'
    AND object_id = OBJECT_ID('dbo.ErrorLog')
)
BEGIN
  CREATE INDEX IX_ErrorLog_ErrorDate ON dbo.ErrorLog(ErrorDate DESC);
END
GO

/* 4) DB-level ModifiedDate auto update for all main transactional tables */
CREATE OR ALTER TRIGGER dbo.trg_AdminUsers_ModifiedDate
ON dbo.AdminUsers
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE a
  SET ModifiedDate = GETDATE()
  FROM dbo.AdminUsers a
  INNER JOIN inserted i ON i.Id = a.Id;
END
GO

CREATE OR ALTER TRIGGER dbo.trg_Class_ModifiedDate
ON dbo.Class
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE c
  SET ModifiedDate = GETDATE()
  FROM dbo.Class c
  INNER JOIN inserted i ON i.Id = c.Id;
END
GO

CREATE OR ALTER TRIGGER dbo.trg_Teacher_ModifiedDate
ON dbo.Teacher
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE t
  SET ModifiedDate = GETDATE()
  FROM dbo.Teacher t
  INNER JOIN inserted i ON i.Id = t.Id;
END
GO

CREATE OR ALTER TRIGGER dbo.trg_Student_ModifiedDate
ON dbo.Student
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE s
  SET ModifiedDate = GETDATE()
  FROM dbo.Student s
  INNER JOIN inserted i ON i.Id = s.Id;
END
GO

CREATE OR ALTER TRIGGER dbo.trg_Assignment_ModifiedDate
ON dbo.Assignment
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE a
  SET ModifiedDate = GETDATE()
  FROM dbo.Assignment a
  INNER JOIN inserted i ON i.Id = a.Id;
END
GO

CREATE OR ALTER TRIGGER dbo.trg_Exam_ModifiedDate
ON dbo.Exam
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE e
  SET ModifiedDate = GETDATE()
  FROM dbo.Exam e
  INNER JOIN inserted i ON i.Id = e.Id;
END
GO

