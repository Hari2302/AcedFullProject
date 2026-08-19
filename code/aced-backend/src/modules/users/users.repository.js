const { createCrudRepository } = require("../common/crudRepositoryFactory");

const repository = createCrudRepository({
  tableName: "Users",
  idColumn: "UserId",
  selectColumns: ["UserId", "FullName", "Email", "CreatedDate"],
  createColumns: ["FullName", "Email", "PasswordHash"],
  updateColumns: ["FullName", "Email", "PasswordHash"],
  softDeleteColumn: null,
});

module.exports = repository;
