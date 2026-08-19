const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./teacher.repository");

const service = createCrudService(repository);

module.exports = service;
