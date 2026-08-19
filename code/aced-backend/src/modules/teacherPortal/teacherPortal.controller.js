const service = require("./teacherPortal.service");

const loginTeacherHandler = async (req, res, next) => {
  try {
    const data = await service.loginTeacher(req.body || {});
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const dashboardHandler = async (req, res, next) => {
  try {
    const data = await service.getDashboard(req.user || {});
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const createAssignmentHandler = async (req, res, next) => {
  try {
    const data = await service.createAssignment(req.user || {}, req.body || {});
    return res.status(201).json(data);
  } catch (err) {
    return next(err);
  }
};

const createTestHandler = async (req, res, next) => {
  try {
    const data = await service.createTest(req.user || {}, req.body || {});
    return res.status(201).json(data);
  } catch (err) {
    return next(err);
  }
};

const updateAssignmentHandler = async (req, res, next) => {
  try {
    const assignmentId = Number(req.params.id);
    const data = await service.updateAssignment(
      req.user || {},
      assignmentId,
      req.body || {},
    );
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const deleteAssignmentHandler = async (req, res, next) => {
  try {
    const assignmentId = Number(req.params.id);
    const data = await service.deleteAssignment(req.user || {}, assignmentId);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const updateTestHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const data = await service.updateTest(
      req.user || {},
      examId,
      req.body || {},
    );
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const deleteTestHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const data = await service.deleteTest(req.user || {}, examId);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const testAttemptsHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const data = await service.getTestAttempts(req.user || {}, examId);

  console.log("testAttemptsHandler data:", next); // Log the data for debugging
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const testPdfHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const data = await service.getTestPdf(req.user || {}, examId);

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

const gradeTestAttemptHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const attemptId = Number(req.params.attemptId);
    const data = await service.gradeTestAttempt(
      req.user || {},
      examId,
      attemptId,
      req.body || {},
    );
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const submittedAttemptPdfHandler = async (req, res, next) => {
  try {
    const examId = Number(req.params.id);
    const attemptId = Number(req.params.attemptId);
    const data = await service.getSubmittedAttemptPdf(
      req.user || {},
      examId,
      attemptId,
    );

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

module.exports = {
  loginTeacherHandler,
  dashboardHandler,
  createAssignmentHandler,
  createTestHandler,
  updateAssignmentHandler,
  deleteAssignmentHandler,
  updateTestHandler,
  deleteTestHandler,
  testPdfHandler,
  testAttemptsHandler,
  submittedAttemptPdfHandler,
  gradeTestAttemptHandler,
};
