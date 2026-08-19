const { logActivity } = require("./services/loggingService");

const createCrudController = (service, entityLabel) => {
  const moduleName = String(entityLabel || "UNKNOWN").toUpperCase();
  const resolveUserName = (req) =>
    req.user?.displayName ||
    req.user?.userName ||
    req.user?.UserName ||
    "SYSTEM";
  const resolveRole = (req) => req.user?.role || req.user?.Role || null;
  const resolveActorId = (req) => req.user?.id || req.user?.Id || null;
  const resolveReferenceId = (item, fallbackId = null) =>
    item?.Id ?? item?.id ?? fallbackId;
  const isSuperAdminReadOnly = (req) =>
    String(req.user?.role || "").toLowerCase() === "superadmin";

  const safeLogActivity = async (req, action, referenceId) => {
    try {
      await logActivity(
        resolveUserName(req),
        action,
        moduleName,
        referenceId,
        resolveRole(req),
        resolveActorId(req),
      );
    } catch (logErr) {
      console.error("Failed to persist activity log:", logErr.message);
    }
  };

  const list = async (req, res, next) => {
    try {
      const data = await service.list();
      return res.json(data);
    } catch (err) {
      return next(err);
    }
  };

  const getById = async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const item = await service.getById(id);
      if (!item)
        return res.status(404).json({ message: `${entityLabel} not found` });
      return res.json(item);
    } catch (err) {
      return next(err);
    }
  };

  const create = async (req, res, next) => {
    try {
      if (isSuperAdminReadOnly(req)) {
        return res
          .status(403)
          .json({
            message: "SuperAdmin is read-only and cannot create records",
          });
      }
      const created = await service.create(req.body);
      await safeLogActivity(req, "CREATE", resolveReferenceId(created));
      return res.status(201).json(created);
    } catch (err) {
      return next(err);
    }
  };

  const update = async (req, res, next) => {
    try {
      if (isSuperAdminReadOnly(req)) {
        return res
          .status(403)
          .json({
            message: "SuperAdmin is read-only and cannot update records",
          });
      }
      const id = Number(req.params.id);
      const updated = await service.update(id, req.body);
      if (!updated)
        return res
          .status(404)
          .json({ message: `${entityLabel} not found or no fields to update` });
      await safeLogActivity(req, "UPDATE", resolveReferenceId(updated, id));
      return res.json(updated);
    } catch (err) {
      return next(err);
    }
  };

  const remove = async (req, res, next) => {
    try {
      if (isSuperAdminReadOnly(req)) {
        return res
          .status(403)
          .json({
            message: "SuperAdmin is read-only and cannot delete records",
          });
      }
      const id = Number(req.params.id);
      const removed = await service.remove(id);
      if (!removed)
        return res.status(404).json({ message: `${entityLabel} not found` });
      await safeLogActivity(req, "DELETE", resolveReferenceId(removed, id));
      return res.json({ message: `${entityLabel} deleted`, data: removed });
    } catch (err) {
      return next(err);
    }
  };

  return { list, getById, create, update, remove };
};

module.exports = { createCrudController };
