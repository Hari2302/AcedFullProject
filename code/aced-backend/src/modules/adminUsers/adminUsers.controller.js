const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./adminUsers.service");

const controller = createCrudController(service, "adminUsers");

module.exports = controller;
