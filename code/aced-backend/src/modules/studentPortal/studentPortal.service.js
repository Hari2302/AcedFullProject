const fs = require("fs");
const path = require("path");
const { generateToken } = require("../../config/jwt");
const { logActivity } = require("../common/services/loggingService");
const {
  saveStudentMarkedPdf,
  resolveStoredPdfPath,
} = require("../common/pdfStorage");
const {
  findStudentByEmailAndPhone,
  findStudentExamPdfMeta,
  getStudentDashboardData,
  getStudentExamForAttempt,
  getExamQuestionsByExamId,
  upsertStudentExamAttempt,
  findStudentExamAttemptByRequestId,
  getStudentExamAttempt,
} = require("./studentPortal.repository");

const loginStudent = async ({ email, mobileNumber }) => {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();
  const normalizedMobile = String(mobileNumber || "").trim();

  if (!normalizedEmail || !normalizedMobile) {
    const err = new Error("Email and phone number are required");
    err.statusCode = 400;
    throw err;
  }

  const student = await findStudentByEmailAndPhone({
    email: normalizedEmail,
    mobileNumber: normalizedMobile,
  });

  if (!student) {
    const err = new Error("Invalid email or phone number");
    err.statusCode = 401;
    throw err;
  }

  const token = generateToken({
    Id: student.Id,
    UserName: student.Email,
    Role: "Student",
  });

  await logActivity(
    student.StudentName || student.Email || "student",
    "LOGIN",
    "STUDENT_PORTAL",
    student.Id,
    "Student",
    student.Id,
  );

  return {
    token,
    student: {
      id: student.Id,
      studentName: student.StudentName,
      email: student.Email,
      mobileNumber: student.MobileNumber,
      classId: student.ClassId,
      studyMode: student.StudyMode,
      medium: student.Medium,
    },
  };
};

const getStudentDashboard = async ({ id, role }) => {
  if (String(role || "").toUpperCase() !== "STUDENT") {
    const err = new Error("Only student accounts can access this dashboard");
    err.statusCode = 403;
    throw err;
  }

  const dashboardData = await getStudentDashboardData(id);
  if (!dashboardData) {
    const err = new Error("Student not found");
    err.statusCode = 404;
    throw err;
  }

  return dashboardData;
};

const getStudentExamPdf = async ({ user, examId }) => {
  if (String(user?.role || "").toUpperCase() !== "STUDENT") {
    const err = new Error("Only student accounts can access this PDF");
    err.statusCode = 403;
    throw err;
  }

  const pdfMeta = await findStudentExamPdfMeta({
    studentId: Number(user.id),
    examId: Number(examId),
  });

  if (!pdfMeta) {
    const err = new Error("PDF not found for this exam");
    err.statusCode = 404;
    throw err;
  }

  const normalizedFile = path.normalize(
    String(pdfMeta.PdfPath || "").trim() ||
      path.join(
        process.cwd(),
        String(pdfMeta.PdfUrl || "").replace(/^\/+/, ""),
      ),
  );
  const allowedRoots = [
    path.normalize(path.join(process.cwd(), "uploads")),
    path.normalize(
      process.env.QUESTION_FILES_ROOT || "C:\\Hari\\Personal\\Question",
    ),
    path.normalize(process.env.TEACHER_PDF_ROOT || "C:\\Hari\\Personal\\Pdf\\Teachers"),
  ];
  const isInsideAllowedRoot = allowedRoots.some((root) =>
    normalizedFile.startsWith(root),
  );

  if (!isInsideAllowedRoot) {
    const err = new Error("Invalid file path");
    err.statusCode = 400;
    throw err;
  }

  const exists = fs.existsSync(normalizedFile);
  if (!exists) {
    const err = new Error("PDF file not found");
    err.statusCode = 404;
    throw err;
  }

  return {
    filePath: normalizedFile,
    fileName: pdfMeta.OriginalFileName || "exam-paper.pdf",
  };
};

const getExamQuestionsForStudent = async ({ user, examId }) => {
  if (String(user?.role || "").toUpperCase() !== "STUDENT") {
    const err = new Error("Only student accounts can access test questions");
    err.statusCode = 403;
    throw err;
  }

  const exam = await getStudentExamForAttempt({
    studentId: Number(user.id),
    examId: Number(examId),
  });

  if (!exam) {
    const err = new Error("Exam not found for this student");
    err.statusCode = 404;
    throw err;
  }

  const questions = await getExamQuestionsByExamId(Number(examId));
  const parseOptions = (value) => {
    if (!value) return [];
    try {
      const parsed = JSON.parse(String(value));
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item || "").trim()).filter(Boolean);
      }
    } catch (_err) {
      return String(value || "")
        .split(/\r?\n|\||,/) 
        .map((item) => String(item || "").trim())
        .filter(Boolean);
    }
    return [];
  };

  const safeQuestions = questions.map((q) => ({
    id: q.Id,
    questionText: q.QuestionText,
    marks: Number(q.Marks || 1),
    sortOrder: Number(q.SortOrder || 0),
    questionType: String(q.QuestionType || "text").trim().toLowerCase() === "mcq"
      ? "mcq"
      : "text",
    options: parseOptions(q.OptionsJson),
    correctOption: String(q.CorrectOption || "").trim() || null,
  }));

  const fallbackQuestions = safeQuestions.length
    ? safeQuestions
    : String(exam.Portion || "").trim()
      ? [
          {
            id: 0,
            questionText: String(exam.Portion || "").trim(),
            marks: Number(exam.TotalMark || 1),
            sortOrder: 1,
            questionType: "text",
            options: [],
            correctOption: null,
          },
        ]
      : [];

  const lastAttempt = await getStudentExamAttempt({
    examId: Number(examId),
    studentId: Number(user.id),
  });

  return {
    exam: {
      id: exam.Id,
      examName: exam.ExamName,
      examDate: exam.ExamDate,
      totalMark: Number(exam.TotalMark || 0),
      timeTakeMinutes: Number(exam.TimeTakeMinutes || 0),
      pdfUrl: exam.PdfUrl || "",
      originalFileName: exam.OriginalFileName || "",
    },
    questions: fallbackQuestions,
    lastAttempt: lastAttempt
      ? {
          id: lastAttempt.Id,
          attemptedCount: Number(lastAttempt.AttemptedCount || 0),
          attemptedDate: lastAttempt.AttemptedDate,
          markAwarded:
            lastAttempt.MarkAwarded === null ||
            lastAttempt.MarkAwarded === undefined
              ? null
              : Number(lastAttempt.MarkAwarded),
          teacherFeedback: lastAttempt.TeacherFeedback || "",
          gradedDate: lastAttempt.GradedDate,
        }
      : null,
  };
};

const submitStudentExamAttempt = async ({
  user,
  examId,
  answers,
  markedPdfBase64,
  originalFileName,
  requestId,
}) => {
  if (String(user?.role || "").toUpperCase() !== "STUDENT") {
    const err = new Error("Only student accounts can submit test attempts");
    err.statusCode = 403;
    throw err;
  }

  const exam = await getStudentExamForAttempt({
    studentId: Number(user.id),
    examId: Number(examId),
  });

  if (!exam) {
    const err = new Error("Exam not found for this student");
    err.statusCode = 404;
    throw err;
  }

  const existingAttempt = await getStudentExamAttempt({
    examId: Number(examId),
    studentId: Number(user.id),
  });

  if (existingAttempt) {
    if (requestId && existingAttempt.RequestId === requestId) {
      return {
        message: "Test attempt submitted successfully",
        attempt: {
          id: existingAttempt.Id || null,
          examId: Number(examId),
          studentId: Number(user.id),
          attemptedCount: Number(existingAttempt.AttemptedCount || 0),
          attemptedDate: existingAttempt.AttemptedDate || new Date().toISOString(),
          submittedPdfUrl: existingAttempt.SubmittedPdfUrl || "",
          requestId,
        },
        duplicate: true,
      };
    }

    const err = new Error("You have already submitted this test");
    err.statusCode = 409;
    throw err;
  }

  const requestAttempt = await findStudentExamAttemptByRequestId({ requestId });
  if (requestAttempt) {
    return {
      message: "Test attempt submitted successfully",
      attempt: {
        id: requestAttempt.Id || null,
        examId: Number(requestAttempt.ExamId || examId),
        studentId: Number(requestAttempt.StudentId || user.id),
        attemptedCount: Number(requestAttempt.AttemptedCount || 0),
        attemptedDate: requestAttempt.AttemptedDate || new Date().toISOString(),
        submittedPdfUrl: requestAttempt.SubmittedPdfUrl || "",
        requestId,
      },
      duplicate: true,
    };
  }

  const normalizedAnswers = Array.isArray(answers)
    ? answers
        .map((item) => ({
          questionId: Number(item?.questionId || 0),
          answerText: String(item?.answerText || "").trim(),
        }))
        .filter((item) => item.questionId >= 0 && item.answerText)
    : [];

  let submittedPdf = null;
  if (markedPdfBase64) {
    submittedPdf = await saveStudentMarkedPdf({
      examId: Number(examId),
      examName: exam.ExamName,
      studentId: Number(user.id),
      originalFileName,
      pdfBase64: markedPdfBase64,
    });
  }

  if (normalizedAnswers.length === 0 && !submittedPdf) {
    const err = new Error("At least one answer or marked PDF is required");
    err.statusCode = 400;
    throw err;
  }

  const saved = await upsertStudentExamAttempt({
    examId: Number(examId),
    studentId: Number(user.id),
    answersJson: JSON.stringify(normalizedAnswers),
    attemptedCount: normalizedAnswers.length,
    submittedPdfUrl: submittedPdf?.pdfUrl || null,
    submittedPdfPath: submittedPdf?.pdfPath || null,
    submittedPdfOriginalFileName: submittedPdf?.originalFileName || null,
    requestId,
  });

  await logActivity(
    user.userName || "student",
    "STUDENT_TEST_ATTEMPTED",
    "EXAM_ATTEMPT",
    Number(examId),
    "Student",
    user.id,
  );

  return {
    message: "Test attempt submitted successfully",
    attempt: {
      id: saved?.Id || null,
      examId: Number(examId),
      studentId: Number(user.id),
      attemptedCount: normalizedAnswers.length,
      attemptedDate: saved?.AttemptedDate || new Date().toISOString(),
      submittedPdfUrl: submittedPdf?.pdfUrl || saved?.SubmittedPdfUrl || "",
      requestId,
    },
  };
};

const getSubmittedExamPdf = async ({ user, examId }) => {
  if (String(user?.role || "").toUpperCase() !== "STUDENT") {
    const err = new Error("Only student accounts can access this PDF");
    err.statusCode = 403;
    throw err;
  }

  const attempt = await getStudentExamAttempt({
    examId: Number(examId),
    studentId: Number(user.id),
  });

  if (!attempt?.SubmittedPdfPath) {
    const err = new Error("Submitted PDF not found");
    err.statusCode = 404;
    throw err;
  }

  const filePath = resolveStoredPdfPath(attempt.SubmittedPdfPath, "student");
  if (!fs.existsSync(filePath)) {
    const err = new Error("Submitted PDF file not found");
    err.statusCode = 404;
    throw err;
  }

  return {
    filePath,
    fileName: attempt.SubmittedPdfOriginalFileName || "submitted-test.pdf",
  };
};

module.exports = {
  loginStudent,
  getStudentDashboard,
  getStudentExamPdf,
  getSubmittedExamPdf,
  getExamQuestionsForStudent,
  submitStudentExamAttempt,
};
