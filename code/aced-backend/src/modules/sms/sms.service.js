const { generateToken } = require("../../config/jwt");
const { logActivity } = require("../common/services/loggingService");
const {
  sendSms,
  buildOtpMessage,
  normalizeMobile,
} = require("../common/services/smsService");
const {
  createOtp,
  invalidateOtpByMobileAndPurpose,
  findValidOtp,
  markOtpUsed,
  findActiveStudentByMobile,
} = require("./sms.repository");

const PURPOSES = new Set(["STUDENT_LOGIN", "PASSWORD_RESET"]);

const normalizePurpose = (value) => {
  const p = String(value || "")
    .trim()
    .toUpperCase();
  return PURPOSES.has(p) ? p : "STUDENT_LOGIN";
};

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const requestOtp = async ({ mobileNumber, purpose }) => {
  const normalizedMobile = normalizeMobile(mobileNumber);
  const normalizedPurpose = normalizePurpose(purpose);

  if (!normalizedMobile) {
    const err = new Error("mobileNumber is required");
    err.statusCode = 400;
    throw err;
  }

  if (normalizedPurpose === "STUDENT_LOGIN") {
    const student = await findActiveStudentByMobile({
      mobileNumber: normalizedMobile,
    });
    if (!student) {
      const err = new Error("No active student found for this mobile number");
      err.statusCode = 404;
      throw err;
    }
  }

  const otp = generateOtp();
  const expiryDate = new Date(Date.now() + 10 * 60 * 1000);

  await invalidateOtpByMobileAndPurpose({
    mobileNumber: normalizedMobile,
    purpose: normalizedPurpose,
  });
  await createOtp({
    mobileNumber: normalizedMobile,
    purpose: normalizedPurpose,
    otpCode: otp,
    expiryDate,
  });

  const smsResult = await sendSms({
    to: normalizedMobile,
    message: buildOtpMessage({ otp, purpose: normalizedPurpose }),
  });

  await logActivity(
    normalizedPurpose === "STUDENT_LOGIN" ? "student" : "admin",
    normalizedPurpose === "STUDENT_LOGIN"
      ? "STUDENT_LOGIN_OTP_SENT"
      : "PASSWORD_RESET_OTP_SMS_SENT",
    "SMS",
    null,
    normalizedPurpose === "STUDENT_LOGIN" ? "Student" : "Admin",
  );

  return {
    message: "OTP sent to mobile number.",
    purpose: normalizedPurpose,
    expiresInSeconds: 600,
    delivery: smsResult,
  };
};

const verifyOtp = async ({ mobileNumber, otp, purpose }) => {
  const normalizedMobile = normalizeMobile(mobileNumber);
  const normalizedOtp = String(otp || "").trim();
  const normalizedPurpose = normalizePurpose(purpose);

  if (!normalizedMobile || !normalizedOtp) {
    const err = new Error("mobileNumber and otp are required");
    err.statusCode = 400;
    throw err;
  }

  const valid = await findValidOtp({
    mobileNumber: normalizedMobile,
    purpose: normalizedPurpose,
    otpCode: normalizedOtp,
  });

  if (!valid) {
    const err = new Error("Invalid or expired OTP");
    err.statusCode = 400;
    throw err;
  }

  await markOtpUsed(valid.Id);

  if (normalizedPurpose === "STUDENT_LOGIN") {
    const student = await findActiveStudentByMobile({
      mobileNumber: normalizedMobile,
    });
    if (!student) {
      const err = new Error("Student account not found");
      err.statusCode = 404;
      throw err;
    }

    const token = generateToken({
      Id: student.Id,
      UserName: student.Email || student.MobileNumber,
      Role: "Student",
    });

    await logActivity(
      student.StudentName || student.Email || "student",
      "STUDENT_LOGIN_OTP_VERIFIED",
      "SMS",
      student.Id,
      "Student",
      student.Id,
    );

    return {
      verified: true,
      token,
      user: {
        id: student.Id,
        role: "Student",
        studentName: student.StudentName,
        email: student.Email,
        mobileNumber: student.MobileNumber,
        classId: student.ClassId,
        studyMode: student.StudyMode,
        medium: student.Medium,
      },
    };
  }

  await logActivity(
    "admin",
    "PASSWORD_RESET_OTP_SMS_VERIFIED",
    "SMS",
    null,
    "Admin",
  );
  return {
    verified: true,
    purpose: normalizedPurpose,
    message: "OTP verified successfully.",
  };
};

const sendNotificationSms = async (
  { mobileNumber, message },
  actorUserName = "SYSTEM",
) => {
  const normalizedMobile = normalizeMobile(mobileNumber);
  const normalizedMessage = String(message || "").trim();

  if (!normalizedMobile || !normalizedMessage) {
    const err = new Error("mobileNumber and message are required");
    err.statusCode = 400;
    throw err;
  }

  const smsResult = await sendSms({
    to: normalizedMobile,
    message: normalizedMessage,
  });

  await logActivity(
    actorUserName,
    "SMS_NOTIFICATION_SENT",
    "SMS",
    null,
    "Admin",
  );
  return {
    message: "SMS notification sent.",
    delivery: smsResult,
  };
};

module.exports = {
  requestOtp,
  verifyOtp,
  sendNotificationSms,
};
