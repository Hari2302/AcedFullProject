const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./class.controller");

const router = createCrudRoutes(controller);

module.exports = router;
