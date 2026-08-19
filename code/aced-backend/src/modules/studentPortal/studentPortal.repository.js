const { pool, poolConnect, sql } = require("../../config/db");

const findStudentByEmailAndPhone = async ({ email, mobileNumber }) => {
  await poolConnect;

  const result = await pool
    .request()
    .input("Email", sql.NVarChar(255), email)
    .input("MobileNumber", sql.NVarChar(30), mobileNumber).query(`
      SELECT TOP 1
        s.Id,
        s.StudentName,
        s.Email,
        s.MobileNumber,
        s.ClassId,
        s.StudyMode,
        s.Medium,
        s.IsActive
      FROM dbo.Student s
      WHERE s.IsActive = 1
        AND LOWER(LTRIM(RTRIM(ISNULL(s.Email, '')))) = LOWER(LTRIM(RTRIM(@Email)))
        AND LTRIM(RTRIM(ISNULL(s.MobileNumber, ''))) = LTRIM(RTRIM(@MobileNumber))
    `);

  return result.recordset[0] || null;
};

const findStudentExamPdfMeta = async ({ studentId, examId }) => {
  await poolConnect;

  const result = await pool.request().input("ExamId", sql.Int, Number(examId))
    .query(`
      SELECT TOP 1
        e.Id,
        e.PdfUrl,
        e.PdfPath,
        e.OriginalFileName
      FROM dbo.Exam e
      WHERE e.Id = @ExamId
        AND e.IsActive = 1
        AND (
          (e.PdfPath IS NOT NULL AND LTRIM(RTRIM(e.PdfPath)) <> '')
          OR
          (e.PdfUrl IS NOT NULL AND LTRIM(RTRIM(e.PdfUrl)) <> '')
        )
    `);

  return result.recordset[0] || null;
};

const getStudentDashboardData = async (studentId) => {
  await poolConnect;

  const result = await pool
    .request()
    .input("StudentId", sql.Int, Number(studentId))
    .execute("dbo.sp_StudentPortal_GetDashboardData");

  const recordsets = result.recordsets || [];
  const student = recordsets[0]?.[0] || null;
  if (!student) return null;

  return {
    student,
    assignments: recordsets[1] || [],
    exams: recordsets[2] || [],
    timetable: recordsets[3] || [],
  };
};

const getStudentExamForAttempt = async ({ studentId, examId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("StudentId", sql.Int, Number(studentId))
    .input("ExamId", sql.Int, Number(examId)).query(`
      SELECT TOP 1
        e.Id,
        e.ExamName,
        e.Portion,
        e.TotalMark,
        e.TimeTakeMinutes,
        e.ExamDate,
        e.ClassId,
        e.PdfUrl,
        e.PdfPath,
        e.OriginalFileName
      FROM dbo.Exam e
      INNER JOIN dbo.Student s ON s.ClassId = e.ClassId
      WHERE s.Id = @StudentId
        AND s.IsActive = 1
        AND e.Id = @ExamId
        AND e.IsActive = 1
      ORDER BY e.Id DESC
    `);

  return result.recordset[0] || null;
};

const getExamQuestionsByExamId = async (examId) => {
  await poolConnect;
  const result = await pool.request().input("ExamId", sql.Int, Number(examId))
    .query(`
      SELECT
        q.Id,
        q.ExamId,
        q.QuestionText,
        q.SortOrder,
        q.Marks,
        q.QuestionType,
        q.OptionsJson,
        q.CorrectOption
      FROM dbo.ExamQuestion q
      WHERE q.ExamId = @ExamId
        AND q.IsActive = 1
      ORDER BY q.SortOrder ASC, q.Id ASC
    `);
  return result.recordset;
};

const upsertStudentExamAttempt = async ({
  examId,
  studentId,
  answersJson,
  attemptedCount,
  submittedPdfUrl,
  submittedPdfPath,
  submittedPdfOriginalFileName,
  requestId,
}) => {
  await poolConnect;

  const result = await pool
    .request()
    .input("ExamId", sql.Int, Number(examId))
    .input("StudentId", sql.Int, Number(studentId))
    .input("AnswersJson", sql.NVarChar(sql.MAX), answersJson)
    .input("AttemptedCount", sql.Int, Number(attemptedCount))
    .input("SubmittedPdfUrl", sql.NVarChar(1000), submittedPdfUrl || null)
    .input("SubmittedPdfPath", sql.NVarChar(2000), submittedPdfPath || null)
    .input(
      "SubmittedPdfOriginalFileName",
      sql.NVarChar(255),
      submittedPdfOriginalFileName || null,
    )
    .input("RequestId", sql.NVarChar(100), requestId || null)
    .execute("dbo.sp_StudentExamAttempt_Upsert");

  return result.recordset[0] || null;
};

const findStudentExamAttemptByRequestId = async ({ requestId }) => {
  if (!requestId) return null;
  await poolConnect;

  const result = await pool
    .request()
    .input("RequestId", sql.NVarChar(100), requestId).query(`
      SELECT TOP 1
        a.Id,
        a.ExamId,
        a.StudentId,
        a.AnswersJson,
        a.AttemptedCount,
        a.AttemptedDate,
        a.SubmittedPdfUrl,
        a.SubmittedPdfPath,
        a.SubmittedPdfOriginalFileName,
        a.MarkAwarded,
        a.TeacherFeedback,
        a.GradedDate,
        a.RequestId
      FROM dbo.StudentExamAttempt a
      WHERE a.RequestId = @RequestId
      ORDER BY a.AttemptedDate DESC, a.Id DESC
    `);

  return result.recordset[0] || null;
};

const getStudentExamAttempt = async ({ examId, studentId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("ExamId", sql.Int, Number(examId))
    .input("StudentId", sql.Int, Number(studentId)).query(`
      SELECT TOP 1
        a.Id,
        a.ExamId,
        a.StudentId,
        a.AnswersJson,
        a.AttemptedCount,
        a.AttemptedDate,
        a.SubmittedPdfUrl,
        a.SubmittedPdfPath,
        a.SubmittedPdfOriginalFileName,
        a.MarkAwarded,
        a.TeacherFeedback,
        a.GradedDate,
        a.RequestId
      FROM dbo.StudentExamAttempt a
      WHERE a.ExamId = @ExamId
        AND a.StudentId = @StudentId
      ORDER BY a.AttemptedDate DESC, a.Id DESC
    `);
  return result.recordset[0] || null;
};

const startRequestTracking = async ({
  requestId,
  httpMethod,
  endpoint,
  userEmail,
  examId,
  studentId,
}) => {
  if (!requestId) return null;
  await poolConnect;

  await pool
    .request()
    .input("RequestId", sql.NVarChar(100), requestId)
    .input("HttpMethod", sql.NVarChar(20), httpMethod || null)
    .input("Endpoint", sql.NVarChar(300), endpoint || null)
    .input("UserEmail", sql.NVarChar(255), userEmail || null)
    .input("ExamId", sql.Int, Number(examId) || null)
    .input("StudentId", sql.Int, Number(studentId) || null)
    .execute("dbo.sp_RequestTracking_Start");

  return requestId;
};

const completeRequestTracking = async ({
  requestId,
  attemptId,
  statusCode = 201,
}) => {
  if (!requestId) return;
  await poolConnect;

  await pool
    .request()
    .input("RequestId", sql.NVarChar(100), requestId)
    .input("AttemptId", sql.Int, Number(attemptId) || null)
    .input("StatusCode", sql.Int, Number(statusCode) || 201)
    .execute("dbo.sp_RequestTracking_Complete");
};

const failRequestTracking = async ({
  requestId,
  statusCode = 500,
  errorMessage,
}) => {
  if (!requestId) return;
  await poolConnect;

  await pool
    .request()
    .input("RequestId", sql.NVarChar(100), requestId)
    .input("StatusCode", sql.Int, Number(statusCode) || 500)
    .input("ErrorMessage", sql.NVarChar(sql.MAX), errorMessage || null)
    .execute("dbo.sp_RequestTracking_Fail");
};

module.exports = {
  findStudentByEmailAndPhone,
  findStudentExamPdfMeta,
  getStudentDashboardData,
  getStudentExamForAttempt,
  getExamQuestionsByExamId,
  upsertStudentExamAttempt,
  findStudentExamAttemptByRequestId,
  getStudentExamAttempt,
  startRequestTracking,
  completeRequestTracking,
  failRequestTracking,
};

