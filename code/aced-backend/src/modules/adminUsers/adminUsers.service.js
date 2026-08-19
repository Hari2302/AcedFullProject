const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./adminUsers.repository");

const service = createCrudService(repository);

module.exports = service;
