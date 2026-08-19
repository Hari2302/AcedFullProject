const { createCrudRepository } = require("../common/crudRepositoryFactory");

const repository = createCrudRepository({
  tableName: "[Class]",
  idColumn: "Id",
  selectColumns: [
    "Id",
    "ClassName",
    "Section",
    "CreatedDate",
    "ModifiedDate",
    "IsActive",
  ],
  createColumns: ["ClassName", "Section", "IsActive"],
  updateColumns: ["ClassName", "Section", "ModifiedDate", "IsActive"],
  softDeleteColumn: "IsActive",
});

module.exports = repository;
