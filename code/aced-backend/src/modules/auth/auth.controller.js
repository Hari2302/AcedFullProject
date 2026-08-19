const {
  login,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
} = require("./auth.service");

const loginHandler = async (req, res, next) => {
  try {
    const result = await login(req.body);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

const forgotPasswordHandler = async (req, res, next) => {
  try {
    const result = await requestPasswordResetOtp(req.body);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

const resetPasswordHandler = async (req, res, next) => {
  try {
    const result = await resetPasswordWithOtp(req.body);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

module.exports = { loginHandler, forgotPasswordHandler, resetPasswordHandler };
