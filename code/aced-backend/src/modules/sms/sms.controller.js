const { requestOtp, verifyOtp, sendNotificationSms } = require("./sms.service");

const requestOtpHandler = async (req, res, next) => {
  try {
    const result = await requestOtp(req.body || {});
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

const verifyOtpHandler = async (req, res, next) => {
  try {
    const result = await verifyOtp(req.body || {});
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

const isAdminRole = (role) => String(role || "").toLowerCase() === "admin";
const sendNotificationHandler = async (req, res, next) => {
  try {
    if (!isAdminRole(req.user?.role)) {
      return res
        .status(403)
        .json({ message: "Only admin users can send SMS notifications" });
    }
    const result = await sendNotificationSms(
      req.body || {},
      req.user?.userName || "SYSTEM",
    );
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  requestOtpHandler,
  verifyOtpHandler,
  sendNotificationHandler,
};
