const express = require("express");
const { protect } = require("../../middleware/authMiddleware");
const controller = require("./timetable.controller");

const router = express.Router();
router.use(protect);

router.post("/template-form", controller.createTemplateForm);
router.get("/template-form/:id", controller.getTemplateFormById);
router.get("/", controller.list);
router.get("/:id", controller.getById);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.remove);

module.exports = router;
