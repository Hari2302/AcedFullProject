const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./student.controller");

const router = createCrudRoutes(controller);

module.exports = router;
