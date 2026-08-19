const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./modules/auth/auth.routes");
const studentRoutes = require("./modules/student/student.routes");
const classRoutes = require("./modules/class/class.routes");
const teacherRoutes = require("./modules/teacher/teacher.routes");
const assignmentRoutes = require("./modules/assignment/assignment.routes");
const examRoutes = require("./modules/exam/exam.routes");
const adminUsersRoutes = require("./modules/adminUsers/adminUsers.routes");
const usersRoutes = require("./modules/users/users.routes");
const passwordResetTokenRoutes = require("./modules/passwordResetToken/passwordResetToken.routes");
const timetableRoutes = require("./modules/timetable/timetable.routes");
const emailDeliverySettingsRoutes = require("./modules/emailDeliverySettings/emailDeliverySettings.routes");
const studentPortalRoutes = require("./modules/studentPortal/studentPortal.routes");
const smsRoutes = require("./modules/sms/sms.routes");
const activityLogRoutes = require("./modules/activityLog/activityLog.routes");
const teacherPortalRoutes = require("./modules/teacherPortal/teacherPortal.routes");
const teacherPaymentRoutes = require("./modules/teacherPayment/teacherPayment.routes");
const { errorHandler } = require("./middleware/errorMiddleware");
const { notFoundHandler } = require("./middleware/notFoundMiddleware");
const { rateLimiter } = require("./middleware/rateLimitMiddleware");
const { requestId } = require("./middleware/requestIdMiddleware");
const { requestLogger } = require("./middleware/requestLoggerMiddleware");
const { securityHeaders } = require("./middleware/securityMiddleware");

const app = express();
const questionFilesRoot =
  process.env.QUESTION_FILES_ROOT || "C:\\Hari\\Personal\\Question";

app.disable("x-powered-by");
app.use(requestId);
app.use(securityHeaders);
app.use(cors());
app.use(rateLimiter());
app.use(requestLogger);
app.use(express.json({ limit: "80mb", verify: (req, res, buffer) => { req.rawBody = buffer; } }));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use("/question-files", express.static(questionFilesRoot));

app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/admin-users", adminUsersRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/password-reset-tokens", passwordResetTokenRoutes);
app.use("/api/timetables", timetableRoutes);
app.use("/api/email-delivery-settings", emailDeliverySettingsRoutes);
app.use("/api/student-portal", studentPortalRoutes);
app.use("/api/sms", smsRoutes);
app.use("/api/activity-logs", activityLogRoutes);
app.use("/api/teacher-portal", teacherPortalRoutes);
app.use("/api/teacher-payments", teacherPaymentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;


