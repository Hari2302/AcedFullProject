const repository = require("./activityLog.repository");

const listRecent = async ({ limit, excludeSuperadmin } = {}) =>
  repository.listRecent({ limit, excludeSuperadmin });
const listPage = async ({
  page,
  pageSize,
  search,
  moduleName,
  action,
  userName,
  role,
  excludeSuperadmin,
} = {}) =>
  repository.listPage({
    page,
    pageSize,
    search,
    moduleName,
    action,
    userName,
    role,
    excludeSuperadmin,
  });

module.exports = {
  listRecent,
  listPage,
};
