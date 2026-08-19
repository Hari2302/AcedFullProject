const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./emailDeliverySettings.repository");

const service = createCrudService(repository);

module.exports = service;
