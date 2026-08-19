const { pool, poolConnect, sql } = require("../../../config/db");
const fs = require("fs");
const path = require("path");

const logsDir = path.join(process.cwd(), "logs");
const errorFallbackFile = path.join(logsDir, "error-fallback.log");

const clip = (value, maxLength) => {
  const text = String(value ?? "");
  if (!maxLength || text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 3))}...`;
};

const writeFallbackErrorLog = async (payload) => {
  try {
    await fs.promises.mkdir(logsDir, { recursive: true });
    const line = `${new Date().toISOString()} ${JSON.stringify(payload)}\n`;
    await fs.promises.appendFile(errorFallbackFile, line, "utf8");
  } catch (_err) {
    // final fallback: avoid throwing from logger
  }
};

const normalizeRole = (value) => {
  const roleValue = String(value || "")
    .trim()
    .toLowerCase();
  if (!roleValue) return "system";
  if (["student", "students"].includes(roleValue)) return "students";
  if (["teacher", "teachers"].includes(roleValue)) return "teacher";
  if (["superadmin", "super admin"].includes(roleValue)) return "superadmin";
  if (["admin", "admins"].includes(roleValue)) return "admin";
  return roleValue;
};

const normalizeUserName = (value) => {
  const userValue = String(value || "").trim();
  if (!userValue) return "system";
  return userValue.replace(/\s+/g, " ").slice(0, 150);
};

const normalizeAction = (value) => {
  const actionValue = String(value || "")
    .trim()
    .toLowerCase();
  if (!actionValue) return "unknown";

  if (actionValue.includes("login")) return "login";
  if (actionValue.includes("logout")) return "logout";
  if (actionValue.includes("create")) return "create";
  if (actionValue.includes("update")) return "update";
  if (actionValue.includes("delete") || actionValue.includes("remove"))
    return "delete";
  if (
    actionValue.includes("reset_password") ||
    actionValue.includes("password_reset") ||
    actionValue.includes("password")
  ) {
    return "password reset";
  }

  return actionValue.replace(/[_-]+/g, " ").replace(/\s+/g, " ").slice(0, 100);
};

const normalizeModule = (value) => {
  const moduleValue = String(value || "")
    .trim()
    .toLowerCase();
  if (!moduleValue) return "system";
  return (
    moduleValue
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 100) || "system"
  );
};

const normalizeReferenceId = (value) => {
  if (value === undefined || value === null) return null;
  const ref = String(value).trim();
  return ref ? ref.slice(0, 100) : null;
};

const normalizeActorId = (value) => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const logActivity = async (
  userName,
  action,
  module,
  referenceId = null,
  role = null,
  actorId = null,
) => {
  await poolConnect;

  await pool
    .request()
    .input("Role", sql.NVarChar(30), normalizeRole(role))
    .input("UserName", sql.NVarChar(150), normalizeUserName(userName))
    .input("Action", sql.NVarChar(100), normalizeAction(action))
    .input("Module", sql.NVarChar(100), normalizeModule(module))
    .input("ReferenceId", sql.NVarChar(100), normalizeReferenceId(referenceId))
    .input("ActorId", sql.Int, normalizeActorId(actorId)).query(`
      INSERT INTO ActivityLog (Role, UserName, Action, Module, ReferenceId, ActorId, ActionDate)
      VALUES (@Role, @UserName, @Action, @Module, @ReferenceId, @ActorId, SYSUTCDATETIME())
    `);
};

const logError = async (message, stack, source = null) => {
  const payload = {
    message: clip(message, 4000),
    stack: clip(stack, 20000),
    source: clip(source, 200),
  };

  try {
    await poolConnect;
    await pool
      .request()
      .input("ErrorMessage", sql.NVarChar(sql.MAX), payload.message)
      .input("StackTrace", sql.NVarChar(sql.MAX), payload.stack)
      .input("Source", sql.NVarChar(200), payload.source).query(`
        INSERT INTO ErrorLog (ErrorMessage, StackTrace, Source, ErrorDate)
        VALUES (@ErrorMessage, @StackTrace, @Source, GETDATE())
      `);
  } catch (err) {
    await writeFallbackErrorLog({
      ...payload,
      dbLogFailure: err?.message || "unknown-db-log-failure",
    });
    throw err;
  }
};

module.exports = { logActivity, logError };
