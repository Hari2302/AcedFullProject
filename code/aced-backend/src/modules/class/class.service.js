const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./class.repository");

const service = createCrudService(repository);

module.exports = service;
