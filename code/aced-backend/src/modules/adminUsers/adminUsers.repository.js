const { createCrudRepository } = require("../common/crudRepositoryFactory");

const repository = createCrudRepository({
  tableName: "AdminUsers",
  idColumn: "Id",
  selectColumns: [
    "Id",
    "UserName",
    "FullName",
    "Role",
    "CreatedDate",
    "ModifiedDate",
    "IsActive",
    "Email",
    "MobileNumber",
  ],
  createColumns: [
    "UserName",
    "FullName",
    "PasswordHash",
    "Role",
    "IsActive",
    "Email",
    "MobileNumber",
  ],
  updateColumns: [
    "UserName",
    "FullName",
    "PasswordHash",
    "Role",
    "ModifiedDate",
    "IsActive",
    "Email",
    "MobileNumber",
  ],
  softDeleteColumn: "IsActive",
});

module.exports = repository;
