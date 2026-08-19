const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./passwordResetToken.service");

const controller = createCrudController(service, "passwordResetToken");

module.exports = controller;
