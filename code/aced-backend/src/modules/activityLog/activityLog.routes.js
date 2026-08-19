const express = require("express");
const { protect } = require("../../middleware/authMiddleware");
const { listRecentHandler } = require("./activityLog.controller");

const router = express.Router();
router.use(protect);
router.get("/", listRecentHandler);

module.exports = router;
