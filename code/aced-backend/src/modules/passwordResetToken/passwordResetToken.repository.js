const { createCrudRepository } = require("../common/crudRepositoryFactory");

const repository = createCrudRepository({
  tableName: "PasswordResetToken",
  idColumn: "Id",
  selectColumns: ["Id", "AdminUserId", "Token", "ExpiryDate", "IsUsed"],
  createColumns: ["AdminUserId", "Token", "ExpiryDate", "IsUsed"],
  updateColumns: ["AdminUserId", "Token", "ExpiryDate", "IsUsed"],
  softDeleteColumn: null,
});

module.exports = repository;
