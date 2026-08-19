const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./exam.controller");

const router = createCrudRoutes(controller);

module.exports = router;
