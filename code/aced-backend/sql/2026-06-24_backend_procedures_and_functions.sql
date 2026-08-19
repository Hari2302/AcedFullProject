SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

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
GO

IF COL_LENGTH('dbo.StudentExamAttempt', 'RequestId') IS NULL
BEGIN
  ALTER TABLE dbo.StudentExamAttempt ADD RequestId NVARCHAR(100) NULL;
END;
GO
IF COL_LENGTH('dbo.RequestTracking', 'RequestId') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD RequestId NVARCHAR(100) NULL;
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'HttpMethod') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD HttpMethod NVARCHAR(20) NULL;
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'Endpoint') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD Endpoint NVARCHAR(300) NULL;
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'UserEmail') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD UserEmail NVARCHAR(255) NULL;
END;
GO


IF COL_LENGTH('dbo.RequestTracking', 'ExamId') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD ExamId INT NULL;
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'StudentId') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD StudentId INT NULL;
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'AttemptId') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD AttemptId INT NULL;
END;
GO
IF COL_LENGTH('dbo.RequestTracking', 'StartedAt') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD StartedAt DATETIME2 NOT NULL CONSTRAINT DF_RequestTracking_StartedAt_ProcedureScript DEFAULT (SYSDATETIME());
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'CompletedAt') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD CompletedAt DATETIME2 NULL;
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'Status') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD Status NVARCHAR(50) NOT NULL CONSTRAINT DF_RequestTracking_Status_ProcedureScript DEFAULT ('Started');
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'StatusCode') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD StatusCode INT NULL;
END;
GO

IF COL_LENGTH('dbo.RequestTracking', 'ErrorMessage') IS NULL
BEGIN
  ALTER TABLE dbo.RequestTracking ADD ErrorMessage NVARCHAR(MAX) NULL;
END;
GO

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
GO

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
GO
CREATE OR ALTER FUNCTION dbo.fn_NormalizePhoneNumber
(
  @PhoneNumber NVARCHAR(50)
)
RETURNS NVARCHAR(50)
AS
BEGIN
  DECLARE @Normalized NVARCHAR(50) = LTRIM(RTRIM(ISNULL(@PhoneNumber, '')));

  SET @Normalized = REPLACE(@Normalized, ' ', '');
  SET @Normalized = REPLACE(@Normalized, '-', '');
  SET @Normalized = REPLACE(@Normalized, '+', '');
  SET @Normalized = REPLACE(@Normalized, '(', '');
  SET @Normalized = REPLACE(@Normalized, ')', '');

  RETURN @Normalized;
END;
GO

CREATE OR ALTER FUNCTION dbo.fn_ExamQuestionSummary
(
  @ExamId INT
)
RETURNS NVARCHAR(MAX)
AS
BEGIN
  DECLARE @Summary NVARCHAR(MAX);

  SELECT @Summary =
    STUFF((
      SELECT CHAR(10) + CONVERT(VARCHAR(10), q.SortOrder) + '. ' + q.QuestionText
      FROM dbo.ExamQuestion q
      WHERE q.ExamId = @ExamId
        AND q.IsActive = 1
      ORDER BY q.SortOrder ASC, q.Id ASC
      FOR XML PATH(''), TYPE
    ).value('.', 'NVARCHAR(MAX)'), 1, 1, '');

  RETURN @Summary;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TeacherPortal_FindTeacherByEmailAndPhone
  @Email NVARCHAR(200),
  @PhoneNumber NVARCHAR(30)
AS
BEGIN
  SET NOCOUNT ON;

  DECLARE @NormalizedPhone NVARCHAR(50) = dbo.fn_NormalizePhoneNumber(@PhoneNumber);

  SELECT TOP 1
    t.Id,
    t.TeacherName,
    t.Email,
    t.PhoneNumber,
    t.Subject,
    t.ClassId,
    c.ClassName,
    c.Section
  FROM dbo.Teacher t
  LEFT JOIN dbo.[Class] c ON c.Id = t.ClassId
  WHERE t.IsActive = 1
    AND LOWER(LTRIM(RTRIM(ISNULL(t.Email, '')))) = LOWER(LTRIM(RTRIM(@Email)))
    AND (
      dbo.fn_NormalizePhoneNumber(t.PhoneNumber) = @NormalizedPhone
      OR RIGHT(dbo.fn_NormalizePhoneNumber(t.PhoneNumber), 10) = RIGHT(@NormalizedPhone, 10)
    )
  ORDER BY t.Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_StudentPortal_GetDashboardData
  @StudentId INT
AS
BEGIN
  SET NOCOUNT ON;

  DECLARE @ClassId INT;

  SELECT TOP 1
    s.Id,
    s.StudentName,
    s.Email,
    s.MobileNumber,
    s.ClassId,
    c.ClassName,
    c.Section,
    s.StudyMode,
    s.Medium
  FROM dbo.Student s
  LEFT JOIN dbo.[Class] c ON c.Id = s.ClassId
  WHERE s.Id = @StudentId
    AND s.IsActive = 1;

  SELECT @ClassId = s.ClassId
  FROM dbo.Student s
  WHERE s.Id = @StudentId
    AND s.IsActive = 1;

  IF @ClassId IS NULL
  BEGIN
    SELECT TOP 0
      a.Id,
      a.Title,
      a.Description,
      a.DeadlineDate
    FROM dbo.Assignment a;

    SELECT TOP 0
      e.Id,
      e.ExamName,
      e.ClassId,
      CAST(NULL AS NVARCHAR(150)) AS ClassName,
      e.ExamDate,
      e.TotalMark,
      e.TimeTakeMinutes,
      e.PdfUrl,
      e.PdfPath,
      e.OriginalFileName,
      e.IsActive,
      CAST(NULL AS INT) AS AttemptId,
      CAST(NULL AS INT) AS AttemptedCount,
      CAST(NULL AS DATETIME) AS AttemptedDate,
      CAST(NULL AS NVARCHAR(1000)) AS SubmittedPdfUrl,
      CAST(NULL AS NVARCHAR(2000)) AS SubmittedPdfPath,
      CAST(NULL AS NVARCHAR(255)) AS SubmittedPdfOriginalFileName,
      CAST(NULL AS DECIMAL(10,2)) AS MarkAwarded,
      CAST(NULL AS NVARCHAR(MAX)) AS TeacherFeedback,
      CAST(NULL AS DATETIME) AS GradedDate
    FROM dbo.Exam e;

    SELECT TOP 0
      t.Id,
      t.Title,
      t.Subject,
      t.DayOfWeek,
      t.ScheduleDate,
      t.StartTime,
      t.EndTime,
      t.TestType,
      CAST(NULL AS NVARCHAR(MAX)) AS HtmlBody
    FROM dbo.TimeTable t;

    RETURN;
  END;

  SELECT TOP 8
    a.Id,
    a.Title,
    a.Description,
    a.DeadlineDate
  FROM dbo.Assignment a
  WHERE a.IsActive = 1
    AND a.ClassId = @ClassId
  ORDER BY a.DeadlineDate ASC, a.Id DESC;

  SELECT TOP 8
    e.Id,
    e.ExamName,
    e.ClassId,
    c.ClassName,
    e.ExamDate,
    e.TotalMark,
    e.TimeTakeMinutes,
    e.PdfUrl,
    e.PdfPath,
    e.OriginalFileName,
    e.IsActive,
    a.Id AS AttemptId,
    a.AttemptedCount,
    a.AttemptedDate,
    a.SubmittedPdfUrl,
    a.SubmittedPdfPath,
    a.SubmittedPdfOriginalFileName,
    a.MarkAwarded,
    a.TeacherFeedback,
    a.GradedDate
  FROM dbo.Exam e
  LEFT JOIN dbo.[Class] c ON c.Id = e.ClassId
  LEFT JOIN dbo.StudentExamAttempt a ON a.ExamId = e.Id
    AND a.StudentId = @StudentId
  WHERE e.IsActive = 1
    AND e.ClassId = @ClassId
  ORDER BY e.ExamDate DESC, e.Id DESC;

  SELECT TOP 12
    t.Id,
    t.Title,
    t.Subject,
    t.DayOfWeek,
    t.ScheduleDate,
    t.StartTime,
    t.EndTime,
    t.TestType,
    COALESCE(t.HtmlBody, et.HtmlBody) AS HtmlBody
  FROM dbo.TimeTable t
  LEFT JOIN dbo.EmailTemplate et ON et.Id = t.EmailTemplateId
  WHERE t.IsActive = 1
    AND t.ClassId = @ClassId
  ORDER BY t.ScheduleDate ASC, t.StartTime ASC, t.Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_StudentExamAttempt_Upsert
  @ExamId INT,
  @StudentId INT,
  @AnswersJson NVARCHAR(MAX),
  @AttemptedCount INT,
  @SubmittedPdfUrl NVARCHAR(1000) = NULL,
  @SubmittedPdfPath NVARCHAR(2000) = NULL,
  @SubmittedPdfOriginalFileName NVARCHAR(255) = NULL,
  @RequestId NVARCHAR(100) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  BEGIN TRANSACTION;

  UPDATE dbo.StudentExamAttempt
  SET
    AnswersJson = @AnswersJson,
    AttemptedCount = @AttemptedCount,
    SubmittedPdfUrl = COALESCE(@SubmittedPdfUrl, SubmittedPdfUrl),
    SubmittedPdfPath = COALESCE(@SubmittedPdfPath, SubmittedPdfPath),
    SubmittedPdfOriginalFileName = COALESCE(@SubmittedPdfOriginalFileName, SubmittedPdfOriginalFileName),
    RequestId = COALESCE(RequestId, @RequestId),
    AttemptedDate = GETDATE(),
    ModifiedDate = GETDATE()
  WHERE ExamId = @ExamId
    AND StudentId = @StudentId;

  IF @@ROWCOUNT = 0
  BEGIN
    INSERT INTO dbo.StudentExamAttempt
    (
      ExamId,
      StudentId,
      AnswersJson,
      AttemptedCount,
      SubmittedPdfUrl,
      SubmittedPdfPath,
      SubmittedPdfOriginalFileName,
      RequestId,
      AttemptedDate
    )
    VALUES
    (
      @ExamId,
      @StudentId,
      @AnswersJson,
      @AttemptedCount,
      @SubmittedPdfUrl,
      @SubmittedPdfPath,
      @SubmittedPdfOriginalFileName,
      @RequestId,
      GETDATE()
    );
  END;

  COMMIT TRANSACTION;

  SELECT TOP 1 *
  FROM dbo.StudentExamAttempt
  WHERE ExamId = @ExamId
    AND StudentId = @StudentId
  ORDER BY AttemptedDate DESC, Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RequestTracking_Start
  @RequestId NVARCHAR(100),
  @HttpMethod NVARCHAR(20) = NULL,
  @Endpoint NVARCHAR(300) = NULL,
  @UserEmail NVARCHAR(255) = NULL,
  @ExamId INT = NULL,
  @StudentId INT = NULL
AS
BEGIN
  SET NOCOUNT ON;

  MERGE dbo.RequestTracking WITH (HOLDLOCK) AS target
  USING (SELECT @RequestId AS RequestId) AS source
  ON target.RequestId = source.RequestId
  WHEN MATCHED THEN
    UPDATE SET
      HttpMethod = COALESCE(target.HttpMethod, @HttpMethod),
      Endpoint = COALESCE(target.Endpoint, @Endpoint),
      UserEmail = COALESCE(target.UserEmail, @UserEmail),
      ExamId = COALESCE(target.ExamId, @ExamId),
      StudentId = COALESCE(target.StudentId, @StudentId)
  WHEN NOT MATCHED THEN
    INSERT (RequestId, HttpMethod, Endpoint, UserEmail, ExamId, StudentId, StartedAt, Status)
    VALUES (@RequestId, @HttpMethod, @Endpoint, @UserEmail, @ExamId, @StudentId, SYSDATETIME(), 'Started');
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RequestTracking_Complete
  @RequestId NVARCHAR(100),
  @AttemptId INT = NULL,
  @StatusCode INT = 201
AS
BEGIN
  SET NOCOUNT ON;

  UPDATE dbo.RequestTracking
  SET
    AttemptId = COALESCE(@AttemptId, AttemptId),
    CompletedAt = SYSDATETIME(),
    Status = 'Success',
    StatusCode = @StatusCode,
    ErrorMessage = NULL
  WHERE RequestId = @RequestId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RequestTracking_Fail
  @RequestId NVARCHAR(100),
  @StatusCode INT = 500,
  @ErrorMessage NVARCHAR(MAX) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  UPDATE dbo.RequestTracking
  SET
    CompletedAt = SYSDATETIME(),
    Status = 'Failed',
    StatusCode = @StatusCode,
    ErrorMessage = @ErrorMessage
  WHERE RequestId = @RequestId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TeacherPortal_GetExamsByClassId
  @ClassId INT
AS
BEGIN
  SET NOCOUNT ON;

  SELECT
    e.Id,
    e.ExamName,
    e.ClassId,
    e.ExamDate,
    e.Portion,
    e.TotalMark,
    e.TimeTakeMinutes,
    e.StartTime,
    e.EndTime,
    e.PdfUrl,
    e.PdfPath,
    e.OriginalFileName,
    ISNULL(q.QuestionCount, 0) AS QuestionCount,
    ISNULL(a.AttemptCount, 0) AS AttemptCount,
    dbo.fn_ExamQuestionSummary(e.Id) AS QuestionsText,
    e.CreatedDate,
    e.IsActive
  FROM dbo.Exam e
  OUTER APPLY (
    SELECT COUNT(1) AS QuestionCount
    FROM dbo.ExamQuestion q
    WHERE q.ExamId = e.Id
      AND q.IsActive = 1
  ) q
  OUTER APPLY (
    SELECT COUNT(1) AS AttemptCount
    FROM dbo.StudentExamAttempt a
    WHERE a.ExamId = e.Id
  ) a
  WHERE e.IsActive = 1
    AND e.ClassId = @ClassId
  ORDER BY e.ExamDate ASC, e.Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TeacherPortal_ReplaceExamQuestions
  @ExamId INT,
  @QuestionsJson NVARCHAR(MAX)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  BEGIN TRANSACTION;

  DELETE FROM dbo.ExamQuestion
  WHERE ExamId = @ExamId;

  INSERT INTO dbo.ExamQuestion
  (
    ExamId,
    QuestionText,
    SortOrder,
    Marks,
    QuestionType,
    OptionsJson,
    CorrectOption,
    IsActive
  )
  SELECT
    @ExamId,
    LTRIM(RTRIM(ISNULL(j.QuestionText, ''))),
    ISNULL(j.SortOrder, 0),
    ISNULL(j.Marks, 1),
    LOWER(LTRIM(RTRIM(ISNULL(j.QuestionType, 'text')))),
    NULLIF(j.OptionsJson, ''),
    NULLIF(LTRIM(RTRIM(ISNULL(j.CorrectOption, ''))), ''),
    1
  FROM OPENJSON(@QuestionsJson)
  WITH
  (
    QuestionText NVARCHAR(MAX) '$.questionText',
    SortOrder INT '$.sortOrder',
    Marks DECIMAL(10,2) '$.marks',
    QuestionType NVARCHAR(50) '$.questionType',
    OptionsJson NVARCHAR(MAX) '$.optionsJson',
    CorrectOption NVARCHAR(MAX) '$.correctOption'
  ) j
  WHERE LTRIM(RTRIM(ISNULL(j.QuestionText, ''))) <> '';

  COMMIT TRANSACTION;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TimeTableTemplate_Create
  @InstituteName NVARCHAR(200),
  @ProgramTitle NVARCHAR(300),
  @ReportTitle NVARCHAR(300),
  @CreatedBy NVARCHAR(150) = 'SYSTEM',
  @RowsJson NVARCHAR(MAX)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  DECLARE @TemplateHeaderId INT;

  BEGIN TRANSACTION;

  INSERT INTO dbo.TimeTableTemplateHeader
  (
    InstituteName,
    ProgramTitle,
    ReportTitle,
    CreatedBy
  )
  VALUES
  (
    @InstituteName,
    @ProgramTitle,
    @ReportTitle,
    COALESCE(NULLIF(@CreatedBy, ''), 'SYSTEM')
  );

  SET @TemplateHeaderId = CAST(SCOPE_IDENTITY() AS INT);

  INSERT INTO dbo.TimeTableTemplateRow
  (
    TemplateHeaderId,
    RowOrder,
    TestName,
    TestTiming,
    ScheduleDate,
    DayOfWeek,
    Subject,
    Portions,
    NumberOfQuestions,
    Marks
  )
  SELECT
    @TemplateHeaderId,
    RowOrder,
    TestName,
    TestTiming,
    ScheduleDate,
    DayOfWeek,
    Subject,
    Portions,
    NumberOfQuestions,
    Marks
  FROM OPENJSON(@RowsJson)
  WITH
  (
    RowOrder INT '$.RowOrder',
    TestName NVARCHAR(120) '$.TestName',
    TestTiming NVARCHAR(120) '$.TestTiming',
    ScheduleDate DATE '$.ScheduleDate',
    DayOfWeek NVARCHAR(20) '$.DayOfWeek',
    Subject NVARCHAR(150) '$.Subject',
    Portions NVARCHAR(2000) '$.Portions',
    NumberOfQuestions INT '$.NumberOfQuestions',
    Marks INT '$.Marks'
  );

  COMMIT TRANSACTION;

  EXEC dbo.sp_TimeTableTemplate_GetById @Id = @TemplateHeaderId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TimeTableTemplate_GetById
  @Id INT
AS
BEGIN
  SET NOCOUNT ON;

  SELECT TOP 1
    Id,
    InstituteName,
    ProgramTitle,
    ReportTitle,
    CreatedBy,
    CreatedDate
  FROM dbo.TimeTableTemplateHeader
  WHERE Id = @Id
    AND IsActive = 1;

  SELECT
    Id,
    TemplateHeaderId,
    RowOrder,
    TestName,
    TestTiming,
    CONVERT(VARCHAR(10), ScheduleDate, 23) AS ScheduleDate,
    DayOfWeek,
    Subject,
    Portions,
    NumberOfQuestions,
    Marks
  FROM dbo.TimeTableTemplateRow
  WHERE TemplateHeaderId = @Id
    AND IsActive = 1
  ORDER BY RowOrder ASC, Id ASC;
END;
GO


