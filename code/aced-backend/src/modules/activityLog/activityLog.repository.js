const { pool, poolConnect } = require("../../config/db");

const listRecent = async ({ limit = 200, excludeSuperadmin = false } = {}) => {
  await poolConnect;
  const safeLimit = Number.isInteger(Number(limit))
    ? Math.max(1, Math.min(1000, Number(limit)))
    : 200;
  const whereClause = excludeSuperadmin
    ? "WHERE LOWER(ISNULL(Role, '')) <> 'superadmin'"
    : "";
  const result = await pool.request().query(`
    SELECT TOP (${safeLimit})
      Id,
      Role,
      UserName,
      Action,
      Module,
      ReferenceId,
      ActorId,
      ActionDate
    FROM dbo.ActivityLog
    ${whereClause}
    ORDER BY ActionDate DESC, Id DESC
  `);
  return result.recordset;
};

const listPage = async ({
  page = 1,
  pageSize = 25,
  search = "",
  moduleName = "",
  action = "",
  userName = "",
  role = "",
  excludeSuperadmin = false,
} = {}) => {
  await poolConnect;

  const safePage = Number.isInteger(Number(page))
    ? Math.max(1, Number(page))
    : 1;
  const safePageSize = Number.isInteger(Number(pageSize))
    ? Math.max(10, Math.min(100, Number(pageSize)))
    : 25;
  const offset = (safePage - 1) * safePageSize;
  const searchText = String(search || "").trim();
  const actionText = String(action || "").trim();
  const moduleText = String(moduleName || "").trim();
  const userText = String(userName || "").trim();
  const roleText = String(role || "").trim();

  const request = pool.request();
  request.input("offset", offset);
  request.input("pageSize", safePageSize);
  request.input("search", `%${searchText}%`);
  request.input("moduleName", `%${moduleText}%`);
  request.input("action", `%${actionText}%`);
  request.input("userName", `%${userText}%`);
  request.input("role", `%${roleText}%`);
  request.input("excludeSuperadmin", excludeSuperadmin ? 1 : 0);

  const result = await request.query(`
    ;WITH FilteredActivityLog AS (
      SELECT
        Id,
        Role,
        UserName,
        Action,
        Module,
        ReferenceId,
        ActorId,
        ActionDate
      FROM dbo.ActivityLog
      WHERE (@search = '%%' OR Role LIKE @search OR UserName LIKE @search OR Action LIKE @search OR Module LIKE @search OR CAST(ReferenceId AS NVARCHAR(50)) LIKE @search)
        AND (@moduleName = '%%' OR Module LIKE @moduleName)
        AND (@action = '%%' OR Action LIKE @action)
        AND (@userName = '%%' OR UserName LIKE @userName)
        AND (@role = '%%' OR Role LIKE @role)
        AND (@excludeSuperadmin = 0 OR LOWER(ISNULL(Role, '')) <> 'superadmin')
    )
    SELECT COUNT(1) AS TotalCount
    FROM FilteredActivityLog;

    ;WITH FilteredActivityLog AS (
      SELECT
        Id,
        Role,
        UserName,
        Action,
        Module,
        ReferenceId,
        ActorId,
        ActionDate
      FROM dbo.ActivityLog
      WHERE (@search = '%%' OR Role LIKE @search OR UserName LIKE @search OR Action LIKE @search OR Module LIKE @search OR CAST(ReferenceId AS NVARCHAR(50)) LIKE @search)
        AND (@moduleName = '%%' OR Module LIKE @moduleName)
        AND (@action = '%%' OR Action LIKE @action)
        AND (@userName = '%%' OR UserName LIKE @userName)
        AND (@role = '%%' OR Role LIKE @role)
        AND (@excludeSuperadmin = 0 OR LOWER(ISNULL(Role, '')) <> 'superadmin')
    )
    SELECT
      Id,
      Role,
      UserName,
      Action,
      Module,
      ReferenceId,
      ActorId,
      ActionDate
    FROM FilteredActivityLog
    ORDER BY ActionDate DESC, Id DESC
    OFFSET @offset ROWS
    FETCH NEXT @pageSize ROWS ONLY;
  `);

  const total = Number(result.recordsets?.[0]?.[0]?.TotalCount || 0);
  const rows = Array.isArray(result.recordsets?.[1])
    ? result.recordsets[1]
    : [];
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));

  return {
    rows,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages,
    },
  };
};

module.exports = {
  listRecent,
  listPage,
};
