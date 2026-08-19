const fs = require("fs");
const path = require("path");

const teacherPdfRoot =
  process.env.TEACHER_PDF_ROOT || "C:\\Hari\\Personal\\Pdf\\Teachers";
const studentPdfRoot =
  process.env.STUDENT_PDF_ROOT || "C:\\Hari\\Personal\\Pdf\\Students";

const parsePdfBase64 = (pdfBase64) => {
  const raw = String(pdfBase64 || "");
  const commaIndex = raw.indexOf(",");
  const base64 = commaIndex >= 0 ? raw.slice(commaIndex + 1) : raw;
  const buffer = Buffer.from(base64, "base64");
  const isPdf = buffer.slice(0, 4).toString("utf8") === "%PDF";

  if (!base64 || !buffer.length || !isPdf) {
    const err = new Error("Only valid PDF files are allowed");
    err.statusCode = 400;
    throw err;
  }

  return buffer;
};

const safePathName = (value, fallback = "file") => {
  const safe = String(value || "")
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  return safe || fallback;
};

const ensureInsideRoot = (root, target) => {
  const normalizedRoot = path.normalize(root);
  const normalizedTarget = path.normalize(target);
  if (!normalizedTarget.startsWith(normalizedRoot)) {
    const err = new Error("Invalid PDF path");
    err.statusCode = 400;
    throw err;
  }
};

const buildPdfUrl = (type, filePath) => {
  const root = type === "student" ? studentPdfRoot : teacherPdfRoot;
  const relative = path.relative(root, filePath).split(path.sep).join("/");
  return `/pdf/${type}/${relative
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/")}`;
};

const saveTeacherExamPdf = async ({ examId, examName, originalFileName, pdfBase64 }) => {
  const buffer = parsePdfBase64(pdfBase64);
  const fileName = `${Number(examId)}-${safePathName(
    examName,
    "test",
  )}.pdf`;
  const filePath = path.join(teacherPdfRoot, fileName);
  ensureInsideRoot(teacherPdfRoot, filePath);
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  await fs.promises.writeFile(filePath, buffer);

  return {
    pdfPath: filePath,
    pdfUrl: buildPdfUrl("teacher", filePath),
    originalFileName: safePathName(originalFileName, fileName),
  };
};

const saveStudentMarkedPdf = async ({
  examId,
  examName,
  studentId,
  originalFileName,
  pdfBase64,
}) => {
  const buffer = parsePdfBase64(pdfBase64);
  const folder = path.join(
    studentPdfRoot,
    String(Number(examId)),
    safePathName(examName, "test"),
  );
  const fileName = `student-${Number(studentId)}-${Date.now()}.pdf`;
  const filePath = path.join(folder, fileName);
  ensureInsideRoot(studentPdfRoot, filePath);
  await fs.promises.mkdir(folder, { recursive: true });
  await fs.promises.writeFile(filePath, buffer);

  return {
    pdfPath: filePath,
    pdfUrl: buildPdfUrl("student", filePath),
    originalFileName: safePathName(originalFileName, fileName),
  };
};

const resolveStoredPdfPath = (filePath, type) => {
  const root = type === "student" ? studentPdfRoot : teacherPdfRoot;
  const normalizedFile = path.normalize(String(filePath || "").trim());
  ensureInsideRoot(root, normalizedFile);
  return normalizedFile;
};

module.exports = {
  teacherPdfRoot,
  studentPdfRoot,
  saveTeacherExamPdf,
  saveStudentMarkedPdf,
  resolveStoredPdfPath,
};
