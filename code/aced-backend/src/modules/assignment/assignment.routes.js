const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./assignment.controller");

const router = createCrudRoutes(controller);

module.exports = router;
