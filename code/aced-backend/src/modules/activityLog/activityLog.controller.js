const service = require("./activityLog.service");

const isSuperAdminRole = (role) =>
  String(role || "").toLowerCase() === "superadmin";
const isTruthy = (value) =>
  ["1", "true", "yes"].includes(String(value || "").toLowerCase());

const hasPageQuery = (query) =>
  ["page", "pageSize", "search", "module", "action", "userName", "role"].some(
    (key) => query[key] !== undefined,
  );

const listRecentHandler = async (req, res, next) => {
  try {
    if (!isSuperAdminRole(req.user?.role)) {
      return res
        .status(403)
        .json({ message: "Only SuperAdmin can view activity logs" });
    }

    if (hasPageQuery(req.query)) {
      const data = await service.listPage({
        page: req.query.page,
        pageSize: req.query.pageSize,
        search: req.query.search,
        moduleName: req.query.module,
        action: req.query.action,
        userName: req.query.userName,
        role: req.query.role,
        excludeSuperadmin: isTruthy(req.query.excludeSuperadmin),
      });
      return res.json(data);
    }

    const limit = Number(req.query.limit || 200);
    const data = await service.listRecent({
      limit,
      excludeSuperadmin: isTruthy(req.query.excludeSuperadmin),
    });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listRecentHandler,
};
