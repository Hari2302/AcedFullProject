const express = require("express");
const { protect, requireRoles } = require("../../middleware/authMiddleware");
const controller = require("./teacherPayment.controller");
const router = express.Router();
router.use(protect, requireRoles("admin"));
router.get("/overview", controller.getOverview);
router.get("/payouts", controller.list);
router.post("/payouts", controller.create);
router.post("/payouts/:id/sync", controller.sync);
module.exports = router;


