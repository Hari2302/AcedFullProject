const { createCrudController } = require("../common/crudControllerFactory");
const service = require("./users.service");

const controller = createCrudController(service, "users");

module.exports = controller;
