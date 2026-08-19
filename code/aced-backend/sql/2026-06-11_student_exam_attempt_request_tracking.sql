IF OBJECT_ID('dbo.RequestTracking', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.RequestTracking
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    RequestId NVARCHAR(100) NOT NULL,
    HttpMethod NVARCHAR(20) NULL,
    Endpoint NVARCHAR(300) NULL,
    UserEmail NVARCHAR(255) NULL,
    ExamId INT NULL,
    StudentId INT NULL,
    AttemptId INT NULL,
    StartedAt DATETIME2 NOT NULL CONSTRAINT DF_RequestTracking_StartedAt DEFAULT (SYSDATETIME()),
    CompletedAt DATETIME2 NULL,
    Status NVARCHAR(50) NOT NULL CONSTRAINT DF_RequestTracking_Status DEFAULT ('Started'),
    StatusCode INT NULL,
    ErrorMessage NVARCHAR(MAX) NULL
  );
END;

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'UX_RequestTracking_RequestId'
    AND object_id = OBJECT_ID('dbo.RequestTracking')
)
BEGIN
  CREATE UNIQUE INDEX UX_RequestTracking_RequestId
    ON dbo.RequestTracking(RequestId);
END;

IF COL_LENGTH('dbo.StudentExamAttempt', 'RequestId') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt ADD RequestId NVARCHAR(100) NULL;
END;

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_StudentExamAttempt_RequestId'
    AND object_id = OBJECT_ID('dbo.StudentExamAttempt')
)
BEGIN
  CREATE INDEX IX_StudentExamAttempt_RequestId
    ON dbo.StudentExamAttempt(RequestId)
    WHERE RequestId IS NOT NULL;
END;
