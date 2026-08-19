USE [Aced];
GO

IF OBJECT_ID('dbo.ExamQuestion', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ExamQuestion
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    ExamId INT NOT NULL,
    QuestionText NVARCHAR(MAX) NOT NULL,
    SortOrder INT NOT NULL CONSTRAINT DF_ExamQuestion_SortOrder DEFAULT (1),
    Marks DECIMAL(10,2) NOT NULL CONSTRAINT DF_ExamQuestion_Marks DEFAULT (1),
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_ExamQuestion_CreatedDate DEFAULT (GETDATE()),
    ModifiedDate DATETIME NOT NULL CONSTRAINT DF_ExamQuestion_ModifiedDate DEFAULT (GETDATE()),
    IsActive BIT NOT NULL CONSTRAINT DF_ExamQuestion_IsActive DEFAULT (1)
  );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_ExamQuestion_Exam'
)
BEGIN
  ALTER TABLE dbo.ExamQuestion
    ADD CONSTRAINT FK_ExamQuestion_Exam
    FOREIGN KEY (ExamId) REFERENCES dbo.Exam(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_ExamQuestion_SortOrder'
    AND parent_object_id = OBJECT_ID('dbo.ExamQuestion')
)
BEGIN
  ALTER TABLE dbo.ExamQuestion
    ADD CONSTRAINT CK_ExamQuestion_SortOrder
    CHECK (SortOrder >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_ExamQuestion_Marks'
    AND parent_object_id = OBJECT_ID('dbo.ExamQuestion')
)
BEGIN
  ALTER TABLE dbo.ExamQuestion
    ADD CONSTRAINT CK_ExamQuestion_Marks
    CHECK (Marks >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_ExamQuestion_Exam_SortOrder'
    AND object_id = OBJECT_ID('dbo.ExamQuestion')
)
BEGIN
  CREATE INDEX IX_ExamQuestion_Exam_SortOrder
    ON dbo.ExamQuestion(ExamId, IsActive, SortOrder, Id);
END
GO

CREATE OR ALTER TRIGGER dbo.trg_ExamQuestion_ModifiedDate
ON dbo.ExamQuestion
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE q
  SET ModifiedDate = GETDATE()
  FROM dbo.ExamQuestion q
  INNER JOIN inserted i ON i.Id = q.Id;
END
GO

IF OBJECT_ID('dbo.StudentExamAttempt', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.StudentExamAttempt
  (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    ExamId INT NOT NULL,
    StudentId INT NOT NULL,
    AnswersJson NVARCHAR(MAX) NOT NULL,
    AttemptedCount INT NOT NULL CONSTRAINT DF_StudentExamAttempt_AttemptedCount DEFAULT (0),
    AttemptedDate DATETIME NOT NULL CONSTRAINT DF_StudentExamAttempt_AttemptedDate DEFAULT (GETDATE()),
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_StudentExamAttempt_CreatedDate DEFAULT (GETDATE()),
    ModifiedDate DATETIME NOT NULL CONSTRAINT DF_StudentExamAttempt_ModifiedDate DEFAULT (GETDATE())
  );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_StudentExamAttempt_Exam'
)
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
    ADD CONSTRAINT FK_StudentExamAttempt_Exam
    FOREIGN KEY (ExamId) REFERENCES dbo.Exam(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.foreign_keys
  WHERE name = 'FK_StudentExamAttempt_Student'
)
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
    ADD CONSTRAINT FK_StudentExamAttempt_Student
    FOREIGN KEY (StudentId) REFERENCES dbo.Student(Id);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_StudentExamAttempt_AttemptedCount'
    AND parent_object_id = OBJECT_ID('dbo.StudentExamAttempt')
)
BEGIN
  ALTER TABLE dbo.StudentExamAttempt
    ADD CONSTRAINT CK_StudentExamAttempt_AttemptedCount
    CHECK (AttemptedCount >= 0);
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'UX_StudentExamAttempt_Exam_Student'
    AND object_id = OBJECT_ID('dbo.StudentExamAttempt')
)
BEGIN
  CREATE UNIQUE INDEX UX_StudentExamAttempt_Exam_Student
    ON dbo.StudentExamAttempt(ExamId, StudentId);
END
GO

CREATE OR ALTER TRIGGER dbo.trg_StudentExamAttempt_ModifiedDate
ON dbo.StudentExamAttempt
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL() > 1 RETURN;

  UPDATE a
  SET ModifiedDate = GETDATE()
  FROM dbo.StudentExamAttempt a
  INNER JOIN inserted i ON i.Id = a.Id;
END
GO
