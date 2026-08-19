const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./users.controller");

const router = createCrudRoutes(controller);

module.exports = router;
