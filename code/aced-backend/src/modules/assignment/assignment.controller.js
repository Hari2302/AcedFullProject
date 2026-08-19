const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./assignment.service");

const controller = createCrudController(service, "assignment");

module.exports = controller;
