const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./users.repository");

const service = createCrudService(repository);

module.exports = service;
