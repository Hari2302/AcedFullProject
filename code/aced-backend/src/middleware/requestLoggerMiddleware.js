const requestLogger = (req, res, next) => {
  const startedAt = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - startedAt;
    const requestId = req.id ? ` requestId=${req.id}` : "";
    console.log(
      `${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms${requestId}`,
    );
  });

  next();
};

module.exports = { requestLogger };
