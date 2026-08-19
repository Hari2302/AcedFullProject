const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./passwordResetToken.repository");

const service = createCrudService(repository);

module.exports = service;
