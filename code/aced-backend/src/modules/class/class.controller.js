const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./class.service");

const controller = createCrudController(service, "class");

module.exports = controller;
