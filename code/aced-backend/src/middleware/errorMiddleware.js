const { logError } = require("../modules/common/services/loggingService");

const errorHandler = async (err, req, res, next) => {
  if (err?.type === "entity.too.large") {
    err.statusCode = 413;
    err.message = "Request payload too large. Please upload a smaller PDF.";
  }

  try {
    const source = `${req.method} ${req.originalUrl}`;
    const detail = err?.code
      ? `${err.message || "Unknown error"} [code=${err.code}]`
      : err.message || "Unknown error";
    await logError(detail, err.stack || null, source);
  } catch (loggingErr) {
    console.error("Failed to persist error log:", loggingErr.message);
  }

  const statusCode =
    err.statusCode && Number.isInteger(err.statusCode) ? err.statusCode : 500;
  return res
    .status(statusCode)
    .json({ message: err.message || "Server Error" });
};

module.exports = { errorHandler };
