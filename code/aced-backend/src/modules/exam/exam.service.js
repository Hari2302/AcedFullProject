const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./exam.repository");

const baseService = createCrudService(repository);
const questionRoot =
  process.env.QUESTION_FILES_ROOT || "C:\\Hari\\Personal\\Question";

const ensureDir = async (targetDir) => {
  await fs.promises.mkdir(targetDir, { recursive: true });
};

const parsePdfBase64 = (pdfBase64) => {
  const raw = String(pdfBase64 || "");
  const marker = "base64,";
  const markerIndex = raw.indexOf(marker);
  if (markerIndex < 0) return null;
  return raw.slice(markerIndex + marker.length);
};

const saveExamPdf = async (pdfBase64) => {
  const parsedBase64 = parsePdfBase64(pdfBase64);
  if (!parsedBase64) return null;

  const fileBuffer = Buffer.from(parsedBase64, "base64");
  const isPdfMagicNumber =
    fileBuffer.length >= 4 &&
    fileBuffer[0] === 0x25 &&
    fileBuffer[1] === 0x50 &&
    fileBuffer[2] === 0x44 &&
    fileBuffer[3] === 0x46;

  if (!isPdfMagicNumber) {
    const err = new Error("Only PDF files are allowed");
    err.statusCode = 400;
    throw err;
  }

  const now = new Date();
  const dateFolder = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const dynamicFolder = path.join(questionRoot, dateFolder);
  await ensureDir(dynamicFolder);

  const safeName = `${Date.now()}-${crypto.randomBytes(5).toString("hex")}.pdf`;
  const absoluteFilePath = path.join(dynamicFolder, safeName);
  await fs.promises.writeFile(absoluteFilePath, fileBuffer);

  const relativePath = path
    .relative(questionRoot, absoluteFilePath)
    .split(path.sep)
    .join("/");
  const encodedRelative = relativePath
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return {
    pdfUrl: `/question-files/${encodedRelative}`,
    pdfPath: absoluteFilePath,
  };
};

const normalizeExamPayload = async (payload = {}) => {
  const normalized = { ...payload };

  if (Object.prototype.hasOwnProperty.call(normalized, "TotalMark")) {
    normalized.TotalMark = Number(normalized.TotalMark || 0);
  }
  if (Object.prototype.hasOwnProperty.call(normalized, "TimeTakeMinutes")) {
    normalized.TimeTakeMinutes = Number(normalized.TimeTakeMinutes || 0);
  }

  if (normalized.pdfBase64) {
    const stored = await saveExamPdf(normalized.pdfBase64);
    normalized.PdfUrl = stored.pdfUrl;
    normalized.PdfPath = stored.pdfPath;
  }

  if (Object.prototype.hasOwnProperty.call(normalized, "originalFileName")) {
    normalized.OriginalFileName =
      String(normalized.originalFileName || "").trim() || null;
  }

  delete normalized.pdfBase64;
  delete normalized.originalFileName;

  return normalized;
};

const service = {
  ...baseService,
  create: async (payload) => {
    try {
      const normalized = await normalizeExamPayload(payload);
      return baseService.create(normalized);
    } catch (err) {
      if (
        String(err?.message || "").includes("Invalid column name 'PdfPath'")
      ) {
        err.message =
          "DB migration missing: run 2026-03-04_exam_pdf_fields.sql before uploading exam PDFs.";
        err.statusCode = 500;
      } else if (err?.code === "EACCES" || err?.code === "EPERM") {
        err.message = `No write permission for PDF folder: ${questionRoot}`;
        err.statusCode = 500;
      } else if (err?.code === "ENOENT") {
        err.message = `PDF folder path not found: ${questionRoot}`;
        err.statusCode = 500;
      }
      throw err;
    }
  },
  update: async (id, payload) => {
    try {
      const normalized = await normalizeExamPayload(payload);
      return baseService.update(id, normalized);
    } catch (err) {
      if (
        String(err?.message || "").includes("Invalid column name 'PdfPath'")
      ) {
        err.message =
          "DB migration missing: run 2026-03-04_exam_pdf_fields.sql before uploading exam PDFs.";
        err.statusCode = 500;
      } else if (err?.code === "EACCES" || err?.code === "EPERM") {
        err.message = `No write permission for PDF folder: ${questionRoot}`;
        err.statusCode = 500;
      } else if (err?.code === "ENOENT") {
        err.message = `PDF folder path not found: ${questionRoot}`;
        err.statusCode = 500;
      }
      throw err;
    }
  },
};

module.exports = service;
