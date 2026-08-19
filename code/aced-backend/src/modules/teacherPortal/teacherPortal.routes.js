const express = require("express");
const { protect } = require("../../middleware/authMiddleware");
const {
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
} = require("./teacherPortal.controller");

const router = express.Router();
router.post("/login", loginTeacherHandler);
router.use(protect);
router.get("/dashboard", dashboardHandler);
router.post("/assignments", createAssignmentHandler);
router.put("/assignments/:id", updateAssignmentHandler);
router.delete("/assignments/:id", deleteAssignmentHandler);
router.post("/tests", createTestHandler);
router.put("/tests/:id", updateTestHandler);
router.delete("/tests/:id", deleteTestHandler);
router.get("/tests/:id/pdf", testPdfHandler);
router.get("/tests/:id/attempts", testAttemptsHandler);
router.get("/tests/:id/attempts/:attemptId/pdf", submittedAttemptPdfHandler);
router.put("/tests/:id/attempts/:attemptId/grade", gradeTestAttemptHandler);

module.exports = router;
