const { createCrudRepository } = require("../common/crudRepositoryFactory");

const repository = createCrudRepository({
  tableName: "[EmailDeliverySettings]",
  idColumn: "Id",
  selectColumns: [
    "Id",
    "SenderName",
    "ProviderService",
    "SmtpHost",
    "SmtpPort",
    "IsSecure",
    "SmtpUser",
    "Priority",
    "CreatedDate",
    "ModifiedDate",
    "IsActive",
  ],
  createColumns: [
    "SenderName",
    "ProviderService",
    "SmtpHost",
    "SmtpPort",
    "IsSecure",
    "SmtpUser",
    "SmtpPass",
    "Priority",
    "IsActive",
  ],
  updateColumns: [
    "SenderName",
    "ProviderService",
    "SmtpHost",
    "SmtpPort",
    "IsSecure",
    "SmtpUser",
    "SmtpPass",
    "Priority",
    "ModifiedDate",
    "IsActive",
  ],
  softDeleteColumn: "IsActive",
});

module.exports = repository;
