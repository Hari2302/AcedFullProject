const bcrypt = require("bcryptjs");
const { generateToken } = require("../../config/jwt");
const { logActivity } = require("../common/services/loggingService");
const { sendOtpMail } = require("../common/services/mailService");
const { requestOtp: requestSmsOtp } = require("../sms/sms.service");
const {
  findAdminByIdentifier,
  findUserByEmail,
  findStudentProfileByIdentifier,
  findResetEligibleAccountByEmail,
  findTeacherByEmailAndPhone,
  invalidateExistingResetTokens,
  createPasswordResetToken,
  findValidPasswordResetToken,
  markPasswordResetTokenUsed,
  updateAdminPasswordById,
} = require("./auth.repository");

const normalizeRole = (roleValue) => {
  const normalized = String(roleValue || "")
    .trim()
    .toLowerCase();
  if (normalized === "superadmin") return "SuperAdmin";
  if (normalized === "admin") return "Admin";
  if (normalized === "teacher") return "Teacher";
  if (normalized === "student") return "Student";
  return String(roleValue || "").trim();
};

const login = async ({ userName, email, password }) => {
  const identifier = (userName || email || "").trim();
  if (!identifier || !password) {
    const err = new Error("userName/email and password are required");
    err.statusCode = 400;
    throw err;
  }

  let user = await findAdminByIdentifier(identifier);
  if (!user) {
    const baseUser = await findUserByEmail(identifier);
    if (baseUser) {
      const studentProfile = await findStudentProfileByIdentifier(identifier);
      user = {
        Id: baseUser.UserId,
        UserName: baseUser.Email,
        Role: "Student",
        IsActive: 1,
        PasswordHash: baseUser.PasswordHash,
        StudyMode: studentProfile?.StudyMode || null,
        Medium: studentProfile?.Medium || null,
      };
    }
  }

  if (!user) {
    const teacher = await findTeacherByEmailAndPhone({
      email: identifier,
      phoneNumber: password,
    });
    if (teacher) {
      if (teacher.IsActive === false || teacher.IsActive === 0) {
        const err = new Error("Account is inactive");
        err.statusCode = 403;
        throw err;
      }

      if (!teacher.ClassId) {
        const err = new Error(
          "No class assigned to this teacher. Contact admin.",
        );
        err.statusCode = 400;
        throw err;
      }

      user = {
        Id: teacher.Id,
        UserName: teacher.Email,
        Role: "Teacher",
        IsActive: teacher.IsActive,
        PasswordHash: null,
      };
    }
  }

  if (!user) {
    const err = new Error("Invalid credentials");
    err.statusCode = 401;
    throw err;
  }

  if (user.IsActive === false || user.IsActive === 0) {
    const err = new Error("Account is inactive");
    err.statusCode = 403;
    throw err;
  }

  user.Role = normalizeRole(user.Role);

  if (user.Role !== "Teacher") {
    const isPasswordValid = await bcrypt.compare(password, user.PasswordHash);
    if (!isPasswordValid) {
      const err = new Error("Invalid credentials");
      err.statusCode = 401;
      throw err;
    }
  }

  const token = generateToken(user);
  const displayName =
    user.FullName || user.TeacherName || user.StudentName || user.UserName;
  await logActivity(
    displayName,
    user.Role === "Teacher" ? "TEACHER_LOGIN" : "LOGIN",
    "AUTH",
    user.Id,
    user.Role,
    user.Id,
  );

  return {
    token,
    user: {
      id: user.Id,
      userName: user.UserName,
      displayName,
      role: user.Role,
      studyMode: user.StudyMode || null,
      medium: user.Medium || null,
    },
  };
};

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const requestPasswordResetOtp = async ({ email, mobileNumber }) => {
  const normalizedEmail = (email || "").trim().toLowerCase();
  const normalizedMobile = String(mobileNumber || "").trim();

  if (!normalizedEmail && !normalizedMobile) {
    const err = new Error("Email or mobileNumber is required");
    err.statusCode = 400;
    throw err;
  }

  if (!normalizedEmail && normalizedMobile) {
    await requestSmsOtp({
      mobileNumber: normalizedMobile,
      purpose: "PASSWORD_RESET",
    });
    return {
      message: "OTP sent to your mobile number.",
    };
  }

  const account = await findResetEligibleAccountByEmail(normalizedEmail);
  if (!account) {
    return {
      message: "If an account exists with this email, OTP has been sent.",
    };
  }

  if (account.IsActive === false || account.IsActive === 0) {
    return {
      message: "If an account exists with this email, OTP has been sent.",
    };
  }

  const otp = generateOtp();
  const expiryDate = new Date(Date.now() + 10 * 60 * 1000);

  await invalidateExistingResetTokens(account.Id);
  await createPasswordResetToken({
    adminUserId: account.Id,
    token: otp,
    expiryDate,
  });

  await sendOtpMail({
    to: normalizedEmail,
    otp,
  });

  return {
    message: "OTP sent to your email.",
  };
};

const resetPasswordWithOtp = async ({
  email,
  otp,
  newPassword,
  confirmPassword,
}) => {
  const normalizedEmail = (email || "").trim().toLowerCase();
  const normalizedOtp = (otp || "").trim();

  if (!normalizedEmail || !normalizedOtp || !newPassword || !confirmPassword) {
    const err = new Error(
      "email, otp, newPassword and confirmPassword are required",
    );
    err.statusCode = 400;
    throw err;
  }

  if (newPassword !== confirmPassword) {
    const err = new Error("New password and confirm password do not match");
    err.statusCode = 400;
    throw err;
  }

  if (newPassword.length < 6) {
    const err = new Error("Password must be at least 6 characters long");
    err.statusCode = 400;
    throw err;
  }

  const account = await findResetEligibleAccountByEmail(normalizedEmail);
  if (!account || account.IsActive === false || account.IsActive === 0) {
    const err = new Error("Invalid OTP or email");
    err.statusCode = 400;
    throw err;
  }

  const tokenRecord = await findValidPasswordResetToken({
    adminUserId: account.Id,
    token: normalizedOtp,
  });

  if (!tokenRecord) {
    const err = new Error("Invalid or expired OTP");
    err.statusCode = 400;
    throw err;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await updateAdminPasswordById({
    id: account.Id,
    passwordHash,
  });
  await markPasswordResetTokenUsed(tokenRecord.Id);
  await logActivity(
    account.FullName || account.UserName || normalizedEmail,
    "RESET_PASSWORD",
    "AUTH",
    account.Id,
    account.Role || "Admin",
    account.Id,
  );

  return {
    message: "Password reset successful",
  };
};

module.exports = { login, requestPasswordResetOtp, resetPasswordWithOtp };
