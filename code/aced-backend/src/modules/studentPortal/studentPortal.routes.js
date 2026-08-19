const express = require("express");
const { protect } = require("../../middleware/authMiddleware");
const {
  loginHandler,
  dashboardHandler,
  examPdfHandler,
  submittedExamPdfHandler,
  examQuestionsHandler,
  submitAttemptHandler,
} = require("./studentPortal.controller");

const router = express.Router();

router.post("/login", loginHandler);
router.get("/dashboard", protect, dashboardHandler);
router.get("/exams/:id/pdf", protect, examPdfHandler);
router.get("/exams/:id/submitted-pdf", protect, submittedExamPdfHandler);
router.get("/exams/:id/questions", protect, examQuestionsHandler);
router.post("/exams/:id/attempts", protect, submitAttemptHandler);

module.exports = router;
