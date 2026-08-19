const { createCrudRoutes } = require("../common/crudRoutesFactory");
const controller = require("./passwordResetToken.controller");

const router = createCrudRoutes(controller);

module.exports = router;
