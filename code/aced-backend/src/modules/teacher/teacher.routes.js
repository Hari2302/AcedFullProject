const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./teacher.controller");

const router = createCrudRoutes(controller);

module.exports = router;
