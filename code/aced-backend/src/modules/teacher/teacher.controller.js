const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./teacher.service");

const controller = createCrudController(service, "teacher");

module.exports = controller;
