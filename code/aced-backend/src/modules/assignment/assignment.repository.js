const { createCrudRepository } = require("../common/crudRepositoryFactory");

const repository = createCrudRepository({
  tableName: "Assignment",
  idColumn: "Id",
  selectColumns: [
    "Id",
    "Title",
    "Description",
    "ClassId",
    "AssignedByTeacherId",
    "DeadlineDate",
    "CreatedDate",
    "ModifiedDate",
    "IsActive",
  ],
  createColumns: [
    "Title",
    "Description",
    "ClassId",
    "AssignedByTeacherId",
    "DeadlineDate",
    "IsActive",
  ],
  updateColumns: [
    "Title",
    "Description",
    "ClassId",
    "AssignedByTeacherId",
    "DeadlineDate",
    "ModifiedDate",
    "IsActive",
  ],
  softDeleteColumn: "IsActive",
});

module.exports = repository;
