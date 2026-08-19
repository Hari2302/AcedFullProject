const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./emailDeliverySettings.service");

const baseController = createCrudController(service, "email-delivery-settings");

const isAdminRole = (role) => String(role || "").toLowerCase() === "admin";
const ensureAdmin = (req, res) => {
  if (!isAdminRole(req.user?.role)) {
    res
      .status(403)
      .json({ message: "Only admin users can manage email delivery settings" });
    return false;
  }
  return true;
};

const list = async (req, res, next) => {
  if (!ensureAdmin(req, res)) return;
  return baseController.list(req, res, next);
};

const getById = async (req, res, next) => {
  if (!ensureAdmin(req, res)) return;
  return baseController.getById(req, res, next);
};

const create = async (req, res, next) => {
  if (!ensureAdmin(req, res)) return;
  return baseController.create(req, res, next);
};

const update = async (req, res, next) => {
  if (!ensureAdmin(req, res)) return;
  return baseController.update(req, res, next);
};

const remove = async (req, res, next) => {
  if (!ensureAdmin(req, res)) return;
  return baseController.remove(req, res, next);
};

module.exports = {
  ...baseController,
  list,
  getById,
  create,
  update,
  remove,
};
