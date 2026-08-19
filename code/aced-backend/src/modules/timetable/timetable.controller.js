const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./timetable.service");

const baseController = createCrudController(service, "timetable");

const isAdminRole = (role) => String(role || "").toLowerCase() === "admin";
const ensureAdmin = (req, res) => {
  if (!isAdminRole(req.user?.role)) {
    res
      .status(403)
      .json({ message: "Only admin users can manage timetable entries" });
    return false;
  }
  return true;
};

const create = async (req, res, next) => {
  try {
    if (!ensureAdmin(req, res)) return;

    const created = await service.createAndNotify(
      req.body,
      req.user?.userName || "SYSTEM",
    );
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
};

const createTemplateForm = async (req, res, next) => {
  try {
    if (!ensureAdmin(req, res)) return;

    const created = await service.createTemplateFormAndNotify(
      req.body,
      req.user?.userName || "SYSTEM",
    );
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
};

const getTemplateFormById = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = await service.getTemplateFormById(id);
    if (!data)
      return res.status(404).json({ message: "timetable template not found" });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

const update = async (req, res, next) => {
  try {
    if (!ensureAdmin(req, res)) return;

    const id = Number(req.params.id);
    const updated = await service.updateAndNotify(
      id,
      req.body,
      req.user?.userName || "SYSTEM",
    );
    if (!updated)
      return res
        .status(404)
        .json({ message: "timetable not found or no fields to update" });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
};

const remove = async (req, res, next) => {
  if (!ensureAdmin(req, res)) return;
  return baseController.remove(req, res, next);
};

module.exports = {
  ...baseController,
  create,
  createTemplateForm,
  getTemplateFormById,
  update,
  remove,
};
