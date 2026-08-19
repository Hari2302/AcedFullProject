const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./student.service");

const controller = createCrudController(service, "student");

module.exports = controller;
