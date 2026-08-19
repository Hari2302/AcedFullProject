const { createCrudRepository } = require("../common/crudRepositoryFactory");

const repository = createCrudRepository({
  tableName: "Teacher",
  idColumn: "Id",
  selectColumns: [
    "Id",
    "TeacherName",
    "Email",
    "PhoneNumber",
    "Subject",
    "ClassId",
    "BloodGroup",
    "Address",
    "Salary",
    "IsSalaryCredited",
    "CreatedDate",
    "ModifiedDate",
    "IsActive",
  ],
  createColumns: [
    "TeacherName",
    "Email",
    "PhoneNumber",
    "Subject",
    "ClassId",
    "BloodGroup",
    "Address",
    "Salary",
    "IsSalaryCredited",
    "IsActive",
  ],
  updateColumns: [
    "TeacherName",
    "Email",
    "PhoneNumber",
    "Subject",
    "ClassId",
    "BloodGroup",
    "Address",
    "Salary",
    "IsSalaryCredited",
    "ModifiedDate",
    "IsActive",
  ],
  softDeleteColumn: "IsActive",
});

module.exports = repository;
