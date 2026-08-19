const {
  loginStudent,
  getStudentDashboard,
  getStudentExamPdf,
  getSubmittedExamPdf,
  getExamQuestionsForStudent,
  submitStudentExamAttempt,
} = require("./studentPortal.service");
const {
  startRequestTracking,
  completeRequestTracking,
  failRequestTracking,
} = require("./studentPortal.repository");

const loginHandler = async (req, res, next) => {
  try {
    const data = await loginStudent(req.body || {});
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const dashboardHandler = async (req, res, next) => {
  try {
    const data = await getStudentDashboard(req.user || {});
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const examPdfHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const data = await getStudentExamPdf({ user: req.user || {}, examId });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${String(data.fileName).replace(/"/g, "")}"`,
    );
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.sendFile(data.filePath);
  } catch (err) {
    return next(err);
  }
};

const submittedExamPdfHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const data = await getSubmittedExamPdf({ user: req.user || {}, examId });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${String(data.fileName).replace(/"/g, "")}"`,
    );
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.sendFile(data.filePath);
  } catch (err) {
    return next(err);
  }
};

const examQuestionsHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const data = await getExamQuestionsForStudent({
      user: req.user || {},
      examId,
    });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const submitAttemptHandler = async (req, res, next) => {
  const examId = Number(req.params.id);
  const requestId = req.id || req.headers["x-request-id"];

  try {
    try {
      await startRequestTracking({
        requestId,
        httpMethod: req.method,
        endpoint: req.originalUrl,
        userEmail: req.user?.userName || req.user?.UserName || null,
        examId,
        studentId: req.user?.id || req.user?.Id || null,
      });
    } catch (trackingErr) {
      console.warn(
        `[${requestId}] RequestTracking start failed:`,
        trackingErr.message,
      );
    }

    const data = await submitStudentExamAttempt({
      user: req.user || {},
      examId,
      answers: req.body?.answers,
      markedPdfBase64: req.body?.markedPdfBase64,
      originalFileName: req.body?.originalFileName,
      requestId,
    });

    const statusCode = data?.duplicate ? 200 : 201;
    try {
      await completeRequestTracking({
        requestId,
        attemptId: data?.attempt?.id || null,
        statusCode,
      });
    } catch (trackingErr) {
      console.warn(
        `[${requestId}] RequestTracking complete failed:`,
        trackingErr.message,
      );
    }

    return res.status(statusCode).json(data);
  } catch (err) {
    try {
      await failRequestTracking({
        requestId,
        statusCode: err.statusCode || 500,
        errorMessage: err.message,
      });
    } catch (trackingErr) {
      console.warn(
        `[${requestId}] RequestTracking failure update failed:`,
        trackingErr.message,
      );
    }

    return next(err);
  }
};

module.exports = {
  loginHandler,
  dashboardHandler,
  examPdfHandler,
  submittedExamPdfHandler,
  examQuestionsHandler,
  submitAttemptHandler,
};
