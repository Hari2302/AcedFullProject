const express = require("express");
const { protect } = require("../../middleware/authMiddleware");
const {
  requestOtpHandler,
  verifyOtpHandler,
  sendNotificationHandler,
} = require("./sms.controller");

const router = express.Router();

router.post("/otp/request", requestOtpHandler);
router.post("/otp/verify", verifyOtpHandler);
router.post("/notify", protect, sendNotificationHandler);

module.exports = router;
