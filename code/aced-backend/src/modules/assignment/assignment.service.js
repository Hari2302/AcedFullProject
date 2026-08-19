const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./assignment.repository");

const service = createCrudService(repository);

module.exports = service;
