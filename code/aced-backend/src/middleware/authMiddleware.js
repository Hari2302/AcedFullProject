const jwt = require("jsonwebtoken");

const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authorization token is required" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

const requireRoles = (...allowedRoles) => {
  const normalizedRoles = allowedRoles.map((role) =>
    String(role || "").trim().toLowerCase(),
  );

  return (req, res, next) => {
    const userRole = String(req.user?.role || req.user?.Role || "")
      .trim()
      .toLowerCase();

    if (!userRole || !normalizedRoles.includes(userRole)) {
      return res.status(403).json({ message: "Access denied" });
    }

    return next();
  };
};

module.exports = { protect, requireRoles };
