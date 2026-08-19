const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./student.repository");

const baseService = createCrudService(repository);

const normalizeStudyMode = (value) => {
  const raw = String(value || "")
    .trim()
    .toUpperCase();
  if (raw === "ONLINE") return "ONLINE";
  if (raw === "OFFLINE") return "OFFLINE";
  return null;
};

const normalizeMedium = (value) => {
  const raw = String(value || "")
    .trim()
    .toUpperCase();
  if (raw === "ENGLISH" || raw === "ENGLISH MEDIUM" || raw === "EGLISH")
    return "ENGLISH";
  if (raw === "TAMIL" || raw === "TAMIL MEDIUM") return "TAMIL";
  return null;
};

const normalizeStudentPayload = (payload = {}) => {
  const normalized = { ...payload };

  if (Object.prototype.hasOwnProperty.call(normalized, "LearningMode")) {
    normalized.StudyMode =
      normalizeStudyMode(normalized.LearningMode) ||
      normalized.StudyMode ||
      null;
    delete normalized.LearningMode;
  }

  if (Object.prototype.hasOwnProperty.call(normalized, "StudyMode")) {
    normalized.StudyMode = normalizeStudyMode(normalized.StudyMode);
  }

  if (Object.prototype.hasOwnProperty.call(normalized, "Medium")) {
    normalized.Medium = normalizeMedium(normalized.Medium);
  }

  return normalized;
};

const service = {
  ...baseService,
  create: (payload) => baseService.create(normalizeStudentPayload(payload)),
  update: (id, payload) =>
    baseService.update(id, normalizeStudentPayload(payload)),
};

module.exports = service;
