const { pool, poolConnect, sql } = require("../../config/db");

const findTeacherByUserIdentity = async ({ email, userName }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Email", sql.NVarChar(200), String(email || "").trim())
    .input("UserName", sql.NVarChar(200), String(userName || "").trim()).query(`
      SELECT TOP 1
        t.Id,
        t.TeacherName,
        t.Email,
        t.Subject,
        t.ClassId,
        c.ClassName,
        c.Section
      FROM dbo.Teacher t
      LEFT JOIN dbo.[Class] c ON c.Id = t.ClassId
      WHERE t.IsActive = 1
        AND (
          LOWER(LTRIM(RTRIM(ISNULL(t.Email, '')))) = LOWER(LTRIM(RTRIM(@Email)))
          OR LOWER(LTRIM(RTRIM(ISNULL(t.Email, '')))) = LOWER(LTRIM(RTRIM(@UserName)))
        )
      ORDER BY t.Id DESC
    `);
  return result.recordset[0] || null;
};

const findTeacherByEmailAndPhone = async ({ email, phoneNumber }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Email", sql.NVarChar(200), String(email || "").trim())
    .input("PhoneNumber", sql.NVarChar(30), String(phoneNumber || "").trim())
    .execute("dbo.sp_TeacherPortal_FindTeacherByEmailAndPhone");
  return result.recordset[0] || null;
};

const getStudentsByClassId = async (classId) => {
  await poolConnect;
  const result = await pool.request().input("ClassId", sql.Int, Number(classId))
    .query(`
      SELECT
        s.Id,
        s.StudentName,
        s.MobileNumber,
        s.Email,
        s.StudyMode,
        s.Medium
      FROM dbo.Student s
      WHERE s.IsActive = 1
        AND s.ClassId = @ClassId
      ORDER BY s.StudentName ASC, s.Id DESC
    `);
  return result.recordset;
};

const getAssignmentsByClassId = async (classId) => {
  await poolConnect;
  const result = await pool.request().input("ClassId", sql.Int, Number(classId))
    .query(`
        SELECT
          a.Id,
          a.Title,
          a.Description,
          a.ClassId,
          a.AssignedByTeacherId,
          a.DeadlineDate,
          a.CreatedDate,
          a.IsActive
        FROM dbo.Assignment a
        WHERE a.IsActive = 1
          AND a.ClassId = @ClassId
        ORDER BY a.DeadlineDate ASC, a.Id DESC
      `);
  return result.recordset;
};

const getExamsByClassId = async (classId) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("ClassId", sql.Int, Number(classId))
    .execute("dbo.sp_TeacherPortal_GetExamsByClassId");
  return result.recordset;
};

const createAssignmentForTeacher = async ({
  title,
  description,
  classId,
  teacherId,
  deadlineDate,
}) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Title", sql.NVarChar(150), title)
    .input("Description", sql.NVarChar(sql.MAX), description || null)
    .input("ClassId", sql.Int, Number(classId))
    .input("AssignedByTeacherId", sql.Int, Number(teacherId))
    .input("DeadlineDate", sql.Date, deadlineDate).query(`
      INSERT INTO dbo.Assignment
      (
        Title,
        Description,
        ClassId,
        AssignedByTeacherId,
        DeadlineDate,
        IsActive
      )
      OUTPUT INSERTED.*
      VALUES
      (
        @Title,
        @Description,
        @ClassId,
        @AssignedByTeacherId,
        @DeadlineDate,
        1
      )
    `);
  return result.recordset[0] || null;
};

const createExamForTeacher = async ({
  examName,
  classId,
  examDate,
  portion,
  totalMark,
  timeTakeMinutes,
  startTime,
  endTime,
  pdfUrl,
  pdfPath,
  originalFileName,
}) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("ExamName", sql.NVarChar(200), examName)
    .input("ClassId", sql.Int, Number(classId))
    .input("ExamDate", sql.Date, examDate)
    .input("Portion", sql.NVarChar(2000), portion || null)
    .input("TotalMark", sql.Int, Number(totalMark))
    .input("TimeTakeMinutes", sql.Int, Number(timeTakeMinutes))
    .input("StartTime", sql.Time, startTime || null)
    .input("EndTime", sql.Time, endTime || null)
    .input("PdfUrl", sql.NVarChar(1000), pdfUrl || null)
    .input("PdfPath", sql.NVarChar(2000), pdfPath || null)
    .input("OriginalFileName", sql.NVarChar(255), originalFileName || null)
    .query(`
      INSERT INTO dbo.Exam
      (
        ExamName,
        ClassId,
        ExamDate,
        Portion,
        TotalMark,
        TimeTakeMinutes,
        StartTime,
        EndTime,
        PdfUrl,
        PdfPath,
        OriginalFileName,
        IsActive
      )
      OUTPUT INSERTED.*
      VALUES
      (
        @ExamName,
        @ClassId,
        @ExamDate,
        @Portion,
        @TotalMark,
        @TimeTakeMinutes,
        @StartTime,
        @EndTime,
        @PdfUrl,
        @PdfPath,
        @OriginalFileName,
        1
      )
    `);
  return result.recordset[0] || null;
};

const updateAssignmentForTeacher = async ({
  id,
  classId,
  title,
  description,
  deadlineDate,
}) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Id", sql.Int, Number(id))
    .input("ClassId", sql.Int, Number(classId))
    .input("Title", sql.NVarChar(150), title)
    .input("Description", sql.NVarChar(sql.MAX), description || null)
    .input("DeadlineDate", sql.Date, deadlineDate).query(`
      UPDATE dbo.Assignment
      SET
        Title = @Title,
        Description = @Description,
        DeadlineDate = @DeadlineDate,
        ModifiedDate = GETDATE()
      OUTPUT INSERTED.*
      WHERE Id = @Id
        AND ClassId = @ClassId
        AND IsActive = 1
    `);
  return result.recordset[0] || null;
};

const softDeleteAssignmentForTeacher = async ({ id, classId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Id", sql.Int, Number(id))
    .input("ClassId", sql.Int, Number(classId)).query(`
      UPDATE dbo.Assignment
      SET
        IsActive = 0,
        ModifiedDate = GETDATE()
      OUTPUT INSERTED.*
      WHERE Id = @Id
        AND ClassId = @ClassId
        AND IsActive = 1
    `);
  return result.recordset[0] || null;
};

const updateExamForTeacher = async ({
  id,
  classId,
  examName,
  examDate,
  portion,
  totalMark,
  timeTakeMinutes,
  startTime,
  endTime,
  pdfUrl,
  pdfPath,
  originalFileName,
}) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Id", sql.Int, Number(id))
    .input("ClassId", sql.Int, Number(classId))
    .input("ExamName", sql.NVarChar(200), examName)
    .input("ExamDate", sql.Date, examDate)
    .input("Portion", sql.NVarChar(2000), portion || null)
    .input("TotalMark", sql.Int, Number(totalMark))
    .input("TimeTakeMinutes", sql.Int, Number(timeTakeMinutes))
    .input("StartTime", sql.Time, startTime || null)
    .input("EndTime", sql.Time, endTime || null)
    .input("PdfUrl", sql.NVarChar(1000), pdfUrl || null)
    .input("PdfPath", sql.NVarChar(2000), pdfPath || null)
    .input("OriginalFileName", sql.NVarChar(255), originalFileName || null)
    .query(`
      UPDATE dbo.Exam
      SET
        ExamName = @ExamName,
        ExamDate = @ExamDate,
        Portion = @Portion,
        TotalMark = @TotalMark,
        TimeTakeMinutes = @TimeTakeMinutes,
        StartTime = @StartTime,
        EndTime = @EndTime,
        PdfUrl = COALESCE(@PdfUrl, PdfUrl),
        PdfPath = COALESCE(@PdfPath, PdfPath),
        OriginalFileName = COALESCE(@OriginalFileName, OriginalFileName),
        ModifiedDate = GETDATE()
      OUTPUT INSERTED.*
      WHERE Id = @Id
        AND ClassId = @ClassId
        AND IsActive = 1
    `);
  return result.recordset[0] || null;
};

const getExamAttemptCount = async ({ examId, classId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("ExamId", sql.Int, Number(examId))
    .input("ClassId", sql.Int, Number(classId)).query(`
      SELECT COUNT(1) AS AttemptCount
      FROM dbo.StudentExamAttempt a
      INNER JOIN dbo.Exam e ON e.Id = a.ExamId
      WHERE a.ExamId = @ExamId
        AND e.ClassId = @ClassId
        AND e.IsActive = 1
    `);
  return Number(result.recordset[0]?.AttemptCount || 0);
};

const softDeleteExamForTeacher = async ({ id, classId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Id", sql.Int, Number(id))
    .input("ClassId", sql.Int, Number(classId)).query(`
      UPDATE dbo.Exam
      SET
        IsActive = 0,
        ModifiedDate = GETDATE()
      OUTPUT INSERTED.*
      WHERE Id = @Id
        AND ClassId = @ClassId
        AND IsActive = 1
    `);
  return result.recordset[0] || null;
};

const replaceExamQuestions = async ({ examId, questions = [] }) => {
  await poolConnect;

  const questionsJson = JSON.stringify(
    questions.map((question) => ({
      questionText: String(question.questionText || "").trim(),
      sortOrder: Number(question.sortOrder || 0),
      marks: Number(question.marks || 1),
      questionType: String(question.questionType || "text").trim().toLowerCase(),
      optionsJson: Array.isArray(question.options)
        ? JSON.stringify(question.options.filter(Boolean))
        : null,
      correctOption: String(question.correctOption || "").trim() || null,
    })),
  );

  await pool
    .request()
    .input("ExamId", sql.Int, Number(examId))
    .input("QuestionsJson", sql.NVarChar(sql.MAX), questionsJson)
    .execute("dbo.sp_TeacherPortal_ReplaceExamQuestions");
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

const getExamByIdAndClassId = async ({ examId, classId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("ExamId", sql.Int, Number(examId))
    .input("ClassId", sql.Int, Number(classId)).query(`
      SELECT TOP 1
        e.Id,
        e.ExamName,
        e.ClassId,
        e.ExamDate,
        e.TotalMark,
        e.PdfUrl,
        e.PdfPath,
        e.OriginalFileName
      FROM dbo.Exam e
      WHERE e.Id = @ExamId
        AND e.ClassId = @ClassId
        AND e.IsActive = 1
    `);
  return result.recordset[0] || null;
};

const getExamAttemptsForTeacher = async ({ examId, classId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("ExamId", sql.Int, Number(examId))
    .input("ClassId", sql.Int, Number(classId)).query(`
      SELECT
        a.Id AS AttemptId,
        @ExamId AS ExamId,
        s.Id AS StudentId,
        s.StudentName,
        s.Email,
        s.MobileNumber,
        a.AnswersJson,
        a.AttemptedCount,
        a.AttemptedDate,
        a.MarkAwarded,
        a.TeacherFeedback,
        a.SubmittedPdfUrl,
        a.SubmittedPdfPath,
        a.SubmittedPdfOriginalFileName,
        a.GradedDate,
        a.GradedByTeacherId
      FROM dbo.Student s
      INNER JOIN dbo.Exam e ON e.Id = @ExamId
        AND e.ClassId = s.ClassId
      LEFT JOIN dbo.StudentExamAttempt a ON a.StudentId = s.Id
        AND a.ExamId = e.Id
      WHERE s.ClassId = @ClassId
        AND s.IsActive = 1
        AND e.IsActive = 1
      ORDER BY
        CASE WHEN a.Id IS NULL THEN 1 ELSE 0 END,
        a.AttemptedDate DESC,
        s.StudentName ASC
    `);
  return result.recordset;
};

const gradeStudentExamAttempt = async ({
  attemptId,
  examId,
  classId,
  teacherId,
  markAwarded,
  teacherFeedback,
}) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("AttemptId", sql.Int, Number(attemptId))
    .input("ExamId", sql.Int, Number(examId))
    .input("ClassId", sql.Int, Number(classId))
    .input("TeacherId", sql.Int, Number(teacherId))
    .input("MarkAwarded", sql.Decimal(10, 2), markAwarded)
    .input("TeacherFeedback", sql.NVarChar(sql.MAX), teacherFeedback || null)
    .query(`
      UPDATE a
      SET
        MarkAwarded = @MarkAwarded,
        TeacherFeedback = @TeacherFeedback,
        GradedByTeacherId = @TeacherId,
        GradedDate = GETDATE(),
        ModifiedDate = GETDATE()
      FROM dbo.StudentExamAttempt a
      INNER JOIN dbo.Exam e ON e.Id = a.ExamId
      WHERE a.Id = @AttemptId
        AND a.ExamId = @ExamId
        AND e.ClassId = @ClassId
        AND e.IsActive = 1

      SELECT TOP 1
        a.Id,
        a.ExamId,
        a.StudentId,
        s.StudentName,
        a.AnswersJson,
        a.AttemptedCount,
        a.AttemptedDate,
        a.MarkAwarded,
        a.TeacherFeedback,
        a.GradedDate,
        a.GradedByTeacherId
      FROM dbo.StudentExamAttempt a
      INNER JOIN dbo.Student s ON s.Id = a.StudentId
      WHERE a.Id = @AttemptId
        AND a.ExamId = @ExamId
    `);
  return result.recordset[0] || null;
};

const getSubmittedAttemptPdfForTeacher = async ({ examId, attemptId, classId }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("ExamId", sql.Int, Number(examId))
    .input("AttemptId", sql.Int, Number(attemptId))
    .input("ClassId", sql.Int, Number(classId)).query(`
      SELECT TOP 1
        a.Id,
        a.SubmittedPdfPath,
        a.SubmittedPdfOriginalFileName
      FROM dbo.StudentExamAttempt a
      INNER JOIN dbo.Exam e ON e.Id = a.ExamId
      WHERE a.Id = @AttemptId
        AND a.ExamId = @ExamId
        AND e.ClassId = @ClassId
        AND e.IsActive = 1
    `);
  return result.recordset[0] || null;
};

module.exports = {
  findTeacherByUserIdentity,
  findTeacherByEmailAndPhone,
  getStudentsByClassId,
  getAssignmentsByClassId,
  getExamsByClassId,
  createAssignmentForTeacher,
  createExamForTeacher,
  updateAssignmentForTeacher,
  getExamAttemptCount,
  softDeleteAssignmentForTeacher,
  updateExamForTeacher,
  softDeleteExamForTeacher,
  replaceExamQuestions,
  getExamQuestionsByExamId,
  getExamByIdAndClassId,
  getExamAttemptsForTeacher,
  getSubmittedAttemptPdfForTeacher,
  gradeStudentExamAttempt,
};

