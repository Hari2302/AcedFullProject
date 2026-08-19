const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./exam.service");

const controller = createCrudController(service, "exam");

module.exports = controller;
