const express = require("express");
const {
  loginHandler,
  forgotPasswordHandler,
  resetPasswordHandler,
} = require("./auth.controller");

const router = express.Router();
router.post("/login", loginHandler);
router.post("/forgot-password", forgotPasswordHandler);
router.post("/reset-password", resetPasswordHandler);

module.exports = router;
