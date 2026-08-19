const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./adminUsers.controller");

const router = createCrudRoutes(controller);

module.exports = router;
