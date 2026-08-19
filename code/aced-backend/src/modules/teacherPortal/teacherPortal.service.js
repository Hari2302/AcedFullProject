const repository = require("./teacherPortal.repository");
const { logActivity } = require("../common/services/loggingService");
const { generateToken } = require("../../config/jwt");
const {
  saveTeacherExamPdf,
  resolveStoredPdfPath,
} = require("../common/pdfStorage");
const fs = require("fs");

const normalizeQuestionTextLines = (questionsText) =>
  String(questionsText || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const normalizeQuestionType = (value) => {
  const type = String(value || "").trim().toLowerCase();
  return type === "mcq" ? "mcq" : "text";
};

const normalizeQuestionOptions = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }
  try {
    const parsed = JSON.parse(String(value || "[]"));
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item || "").trim()).filter(Boolean);
    }
  } catch (_err) {
    // ignore invalid JSON and fallback to comma separated values
  }
  return String(value || "")
    .split(/\r?\n|\||,/) 
    .map((part) => String(part || "").trim())
    .filter(Boolean);
};

const buildQuestionsFromPayload = (payload = {}) => {
  if (Array.isArray(payload.questions)) {
    return payload.questions
      .map((q, index) => {
        const questionType = normalizeQuestionType(
          q?.questionType || q?.QuestionType,
        );
        const options = questionType === "mcq"
          ? normalizeQuestionOptions(q?.options || q?.Options || q?.OptionsJson)
          : [];
        return {
          questionText: String(q?.questionText || q?.QuestionText || "").trim(),
          sortOrder: Number(q?.sortOrder || q?.SortOrder || index + 1),
          marks: Number(q?.marks || q?.Marks || 1),
          questionType,
          options,
          correctOption: String(q?.correctOption || q?.CorrectOption || "").trim() || null,
        };
      })
      .filter((q) => q.questionText);
  }

  const lines = normalizeQuestionTextLines(payload.questionsText);
  return lines.map((questionText, index) => ({
    questionText,
    sortOrder: index + 1,
    marks: 1,
    questionType: "text",
    options: [],
    correctOption: null,
  }));
};

const normalizeSqlTime = (value) => {
  const normalized = String(value || "").trim();
  if (!normalized) return null;

  const timeWithPeriod = normalized.match(
    /^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(am|pm)$/i,
  );
  if (timeWithPeriod) {
    let hours = Number(timeWithPeriod[1]);
    const minutes = Number(timeWithPeriod[2] || 0);
    const seconds = Number(timeWithPeriod[3] || 0);
    const period = timeWithPeriod[4].toLowerCase();
    if (hours >= 1 && hours <= 12 && minutes <= 59 && seconds <= 59) {
      if (period === "am" && hours === 12) hours = 0;
      if (period === "pm" && hours !== 12) hours += 12;
      return new Date(1970, 0, 1, hours, minutes, seconds);
    }
  }

  const time24Hour = normalized.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (time24Hour) {
    const hours = Number(time24Hour[1]);
    const minutes = Number(time24Hour[2]);
    const seconds = Number(time24Hour[3] || 0);
    if (hours <= 23 && minutes <= 59 && seconds <= 59) {
      return new Date(1970, 0, 1, hours, minutes, seconds);
    }
  }

  const err = new Error(
    "startTime and endTime must be in HH:mm, HH:mm:ss, or hh:mm AM/PM format",
  );
  err.statusCode = 400;
  throw err;
};

const ensureStartBeforeEnd = (startTime, endTime) => {
  if (!startTime || !endTime) return;
  if (startTime.getTime() >= endTime.getTime()) {
    const err = new Error("startTime must be earlier than endTime");
    err.statusCode = 400;
    throw err;
  }
};

const ensureTeacherContext = async (user = {}) => {
  const role = String(user.role || "").toLowerCase();
  if (role !== "teacher") {
    const err = new Error("Only teacher role can access teacher dashboard");
    err.statusCode = 403;
    throw err;
  }

  const teacher = await repository.findTeacherByUserIdentity({
    email: user.email,
    userName: user.userName,
  });
  if (!teacher) {
    const err = new Error("Teacher profile not found for this account");
    err.statusCode = 404;
    throw err;
  }
  if (!teacher.ClassId) {
    const err = new Error("No class assigned to this teacher. Contact admin.");
    err.statusCode = 400;
    throw err;
  }
  return teacher;
};

const getDashboard = async (user = {}) => {
  const teacher = await ensureTeacherContext(user);
  const [students, assignments, tests] = await Promise.all([
    repository.getStudentsByClassId(teacher.ClassId),
    repository.getAssignmentsByClassId(teacher.ClassId),
    repository.getExamsByClassId(teacher.ClassId),
  ]);

  return {
    teacher,
    students,
    assignments,
    tests,
  };
};

const createAssignment = async (user = {}, payload = {}) => {
  const teacher = await ensureTeacherContext(user);
  const title = String(payload.title || "").trim();
  const description = String(payload.description || "").trim();
  const deadlineDate = String(
    payload.deadlineDate || payload.dueDate || "",
  ).trim();
  if (!title || !description || !deadlineDate) {
    const err = new Error("title, description and deadlineDate are required");
    err.statusCode = 400;
    throw err;
  }

  const created = await repository.createAssignmentForTeacher({
    title,
    description,
    classId: teacher.ClassId,
    teacherId: teacher.Id,
    deadlineDate,
  });

  await logActivity(
    teacher.TeacherName || teacher.Email || "teacher",
    "TEACHER_ASSIGNMENT_CREATED",
    "ASSIGNMENT",
    created?.Id || null,
    "Teacher",
    teacher.Id,
  );
  return created;
};

const createTest = async (user = {}, payload = {}) => {
  const teacher = await ensureTeacherContext(user);
  const examName = String(payload.examName || "").trim();
  const examDate = String(payload.examDate || "").trim();
  const portion = String(payload.portion || "").trim();
  const totalMark = Number(payload.totalMark || 0);
  const timeTakeMinutes = Number(payload.timeTakeMinutes || 0);
  const startTime = normalizeSqlTime(payload.startTime);
  const endTime = normalizeSqlTime(payload.endTime);
  ensureStartBeforeEnd(startTime, endTime);

  if (!examName || !examDate || totalMark <= 0 || timeTakeMinutes <= 0) {
    const err = new Error(
      "examName, examDate, totalMark and timeTakeMinutes are required",
    );
    err.statusCode = 400;
    throw err;
  }

  const created = await repository.createExamForTeacher({
    examName,
    classId: teacher.ClassId,
    examDate,
    portion,
    totalMark,
    timeTakeMinutes,
    startTime,
    endTime,
  });

  let result = created;
  if (payload.pdfBase64) {
    const storedPdf = await saveTeacherExamPdf({
      examId: created.Id,
      examName,
      originalFileName: payload.originalFileName,
      pdfBase64: payload.pdfBase64,
    });
    result = await repository.updateExamForTeacher({
      id: created.Id,
      classId: teacher.ClassId,
      examName,
      examDate,
      portion,
      totalMark,
      timeTakeMinutes,
      startTime,
      endTime,
      pdfUrl: storedPdf.pdfUrl,
      pdfPath: storedPdf.pdfPath,
      originalFileName: storedPdf.originalFileName,
    });
  }

  const questions = buildQuestionsFromPayload(payload);
  if (questions.length > 0) {
    await repository.replaceExamQuestions({
      examId: result.Id,
      questions,
    });
  }

  await logActivity(
    teacher.TeacherName || teacher.Email || "teacher",
    "TEACHER_TEST_CREATED",
    "EXAM",
    result?.Id || null,
    "Teacher",
    teacher.Id,
  );
  return result;
};

const updateAssignment = async (user = {}, assignmentId, payload = {}) => {
  const teacher = await ensureTeacherContext(user);
  const title = String(payload.title || "").trim();
  const description = String(payload.description || "").trim();
  const deadlineDate = String(
    payload.deadlineDate || payload.dueDate || "",
  ).trim();
  if (!title || !description || !deadlineDate) {
    const err = new Error("title, description and deadlineDate are required");
    err.statusCode = 400;
    throw err;
  }

  const updated = await repository.updateAssignmentForTeacher({
    id: assignmentId,
    classId: teacher.ClassId,
    title,
    description,
    deadlineDate,
  });

  if (!updated) {
    const err = new Error("Assignment not found for your class");
    err.statusCode = 404;
    throw err;
  }

  await logActivity(
    teacher.TeacherName || teacher.Email || "teacher",
    "TEACHER_ASSIGNMENT_UPDATED",
    "ASSIGNMENT",
    updated.Id,
    "Teacher",
    teacher.Id,
  );
  return updated;
};

const deleteAssignment = async (user = {}, assignmentId) => {
  const teacher = await ensureTeacherContext(user);
  const deleted = await repository.softDeleteAssignmentForTeacher({
    id: assignmentId,
    classId: teacher.ClassId,
  });

  if (!deleted) {
    const err = new Error("Assignment not found for your class");
    err.statusCode = 404;
    throw err;
  }

  await logActivity(
    teacher.TeacherName || teacher.Email || "teacher",
    "TEACHER_ASSIGNMENT_DELETED",
    "ASSIGNMENT",
    deleted.Id,
    "Teacher",
    teacher.Id,
  );
  return deleted;
};

const updateTest = async (user = {}, examId, payload = {}) => {
  const teacher = await ensureTeacherContext(user);
  const attemptCount = await repository.getExamAttemptCount({
    examId,
    classId: teacher.ClassId,
  });
  if (attemptCount > 0) {
    const err = new Error(
      "Cannot edit this test because students have already submitted answers",
    );
    err.statusCode = 409;
    throw err;
  }

  const examName = String(payload.examName || "").trim();
  const examDate = String(payload.examDate || "").trim();
  const portion = String(payload.portion || "").trim();
  const totalMark = Number(payload.totalMark || 0);
  const timeTakeMinutes = Number(payload.timeTakeMinutes || 0);
  const startTime = normalizeSqlTime(payload.startTime);
  const endTime = normalizeSqlTime(payload.endTime);
  ensureStartBeforeEnd(startTime, endTime);

  if (!examName || !examDate || totalMark <= 0 || timeTakeMinutes <= 0) {
    const err = new Error(
      "examName, examDate, totalMark and timeTakeMinutes are required",
    );
    err.statusCode = 400;
    throw err;
  }

  let pdfFields = {};
  if (payload.pdfBase64) {
    const storedPdf = await saveTeacherExamPdf({
      examId,
      examName,
      originalFileName: payload.originalFileName,
      pdfBase64: payload.pdfBase64,
    });
    pdfFields = {
      pdfUrl: storedPdf.pdfUrl,
      pdfPath: storedPdf.pdfPath,
      originalFileName: storedPdf.originalFileName,
    };
  }

  const updated = await repository.updateExamForTeacher({
    id: examId,
    classId: teacher.ClassId,
    examName,
    examDate,
    portion,
    totalMark,
    timeTakeMinutes,
    startTime,
    endTime,
    ...pdfFields,
  });

  if (!updated) {
    const err = new Error("Test not found for your class");
    err.statusCode = 404;
    throw err;
  }

  const questions = buildQuestionsFromPayload(payload);
  if (
    questions.length > 0 ||
    Object.prototype.hasOwnProperty.call(payload, "questionsText") ||
    Array.isArray(payload.questions)
  ) {
    await repository.replaceExamQuestions({
      examId: updated.Id,
      questions,
    });
  }

  await logActivity(
    teacher.TeacherName || teacher.Email || "teacher",
    "TEACHER_TEST_UPDATED",
    "EXAM",
    updated.Id,
    "Teacher",
    teacher.Id,
  );
  return updated;
};

const deleteTest = async (user = {}, examId) => {
  const teacher = await ensureTeacherContext(user);
  const attemptCount = await repository.getExamAttemptCount({
    examId,
    classId: teacher.ClassId,
  });
  if (attemptCount > 0) {
    const err = new Error(
      "Cannot delete this test because students have already submitted answers",
    );
    err.statusCode = 409;
    throw err;
  }

  const deleted = await repository.softDeleteExamForTeacher({
    id: examId,
    classId: teacher.ClassId,
  });

  if (!deleted) {
    const err = new Error("Test not found for your class");
    err.statusCode = 404;
    throw err;
  }

  await logActivity(
    teacher.TeacherName || teacher.Email || "teacher",
    "TEACHER_TEST_DELETED",
    "EXAM",
    deleted.Id,
    "Teacher",
    teacher.Id,
  );
  return deleted;
};

const parseAnswersJson = (answersJson) => {
  try {
    const parsed = JSON.parse(String(answersJson || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    return [];
  }
};

const getTestAttempts = async (user = {}, examId) => {
  const teacher = await ensureTeacherContext(user);
  const exam = await repository.getExamByIdAndClassId({
    examId,
    classId: teacher.ClassId,
  });

  if (!exam) {
    const err = new Error("Test not found for your class");
    err.statusCode = 404;
    throw err;
  }

  const attempts = await repository.getExamAttemptsForTeacher({
    examId,
    classId: teacher.ClassId,
  });
  const questions = await repository.getExamQuestionsByExamId(Number(examId));
  const questionById = new Map(
    questions.map((question, index) => [
      Number(question.Id),
      {
        questionText: question.QuestionText,
        sortOrder: Number(question.SortOrder || index + 1),
        marks: Number(question.Marks || 1),
      },
    ]),
  );

  return {
    exam,
    attempts: attempts.map((attempt) => ({
      ...attempt,
      Id: attempt.AttemptId,
      answers: parseAnswersJson(attempt.AnswersJson).map((answer, index) => {
        const question = questionById.get(Number(answer.questionId || 0));
        return {
          ...answer,
          questionText: question?.questionText || "",
          sortOrder: question?.sortOrder || index + 1,
          marks: question?.marks ?? null,
        };
      }),
      MarkAwarded:
        attempt.MarkAwarded === null || attempt.MarkAwarded === undefined
          ? null
          : Number(attempt.MarkAwarded),
    })),
  };
};

const getTestPdf = async (user = {}, examId) => {
  const teacher = await ensureTeacherContext(user);
  const exam = await repository.getExamByIdAndClassId({
    examId,
    classId: teacher.ClassId,
  });

  if (!exam?.PdfPath) {
    const err = new Error("PDF not found for this test");
    err.statusCode = 404;
    throw err;
  }

  const filePath = resolveStoredPdfPath(exam.PdfPath, "teacher");
  if (!fs.existsSync(filePath)) {
    const err = new Error("PDF file not found");
    err.statusCode = 404;
    throw err;
  }

  return {
    filePath,
    fileName: exam.OriginalFileName || "test-paper.pdf",
  };
};

const gradeTestAttempt = async (user = {}, examId, attemptId, payload = {}) => {
  const teacher = await ensureTeacherContext(user);
  const exam = await repository.getExamByIdAndClassId({
    examId,
    classId: teacher.ClassId,
  });

  if (!exam) {
    const err = new Error("Test not found for your class");
    err.statusCode = 404;
    throw err;
  }

  const markAwarded = Number(payload.markAwarded ?? payload.MarkAwarded);
  if (
    Number.isNaN(markAwarded) ||
    markAwarded < 0 ||
    markAwarded > Number(exam.TotalMark || 0)
  ) {
    const err = new Error(
      `markAwarded must be between 0 and ${Number(exam.TotalMark || 0)}`,
    );
    err.statusCode = 400;
    throw err;
  }

  const updated = await repository.gradeStudentExamAttempt({
    attemptId,
    examId,
    classId: teacher.ClassId,
    teacherId: teacher.Id,
    markAwarded,
    teacherFeedback: String(
      payload.teacherFeedback || payload.TeacherFeedback || "",
    ).trim(),
  });

  if (!updated) {
    const err = new Error("Attempt not found for this test");
    err.statusCode = 404;
    throw err;
  }

  await logActivity(
    teacher.TeacherName || teacher.Email || "teacher",
    "TEACHER_TEST_ATTEMPT_GRADED",
    "EXAM_ATTEMPT",
    Number(attemptId),
    "Teacher",
    teacher.Id,
  );
  return {
    ...updated,
    answers: parseAnswersJson(updated.AnswersJson),
    MarkAwarded:
      updated.MarkAwarded === null || updated.MarkAwarded === undefined
        ? null
        : Number(updated.MarkAwarded),
  };
};

const getSubmittedAttemptPdf = async (user = {}, examId, attemptId) => {
  const teacher = await ensureTeacherContext(user);
  const attempt = await repository.getSubmittedAttemptPdfForTeacher({
    examId,
    attemptId,
    classId: teacher.ClassId,
  });

  if (!attempt?.SubmittedPdfPath) {
    const err = new Error("Submitted PDF not found for this attempt");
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
  loginTeacher: async ({ email, phoneNumber, userName, password }) => {
    const normalizedEmail = String(email || userName || "")
      .trim()
      .toLowerCase();
    const normalizedPhone = String(phoneNumber || password || "").trim();
    if (!normalizedEmail || !normalizedPhone) {
      const err = new Error(
        "email/phoneNumber (or userName/password) are required",
      );
      err.statusCode = 400;
      throw err;
    }

    const teacher = await repository.findTeacherByEmailAndPhone({
      email: normalizedEmail,
      phoneNumber: normalizedPhone,
    });

    if (!teacher) {
      const err = new Error("Invalid email or phone number");
      err.statusCode = 401;
      throw err;
    }

    if (!teacher.ClassId) {
      const err = new Error(
        "No class assigned to this teacher. Contact admin.",
      );
      err.statusCode = 400;
      throw err;
    }

    const token = generateToken({
      Id: teacher.Id,
      UserName: teacher.Email,
      Role: "Teacher",
      Email: teacher.Email,
    });

    await logActivity(
      teacher.TeacherName || teacher.Email || "teacher",
      "TEACHER_LOGIN",
      "TEACHER_PORTAL",
      teacher.Id,
      "Teacher",
      teacher.Id,
    );

    return {
      token,
      teacher,
    };
  },
  getDashboard,
  createAssignment,
  createTest,
  updateAssignment,
  deleteAssignment,
  updateTest,
  deleteTest,
  getTestPdf,
  getTestAttempts,
  getSubmittedAttemptPdf,
  gradeTestAttempt,
};
