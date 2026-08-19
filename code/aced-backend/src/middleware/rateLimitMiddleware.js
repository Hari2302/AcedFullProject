const buckets = new Map();

const cleanupExpiredBuckets = (now, windowMs) => {
  for (const [key, bucket] of buckets.entries()) {
    if (now - bucket.startedAt > windowMs) {
      buckets.delete(key);
    }
  }
};

const rateLimiter = ({
  windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 500,
} = {}) => {
  return (req, res, next) => {
    if (req.method === "OPTIONS") {
      return next();
    }

    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const existing = buckets.get(key);

    if (!existing || now - existing.startedAt > windowMs) {
      cleanupExpiredBuckets(now, windowMs);
      buckets.set(key, { count: 1, startedAt: now });
      return next();
    }

    existing.count += 1;

    if (existing.count > maxRequests) {
      return res.status(429).json({
        message: "Too many requests. Please try again later.",
      });
    }

    return next();
  };
};

module.exports = { rateLimiter };
