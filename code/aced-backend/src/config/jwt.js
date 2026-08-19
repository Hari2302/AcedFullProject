const jwt = require("jsonwebtoken");

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.Id,
      userName: user.UserName,
      displayName: user.DisplayName || user.FullName || user.UserName || null,
      role: user.Role,
      email: user.Email || null,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE },
  );
};

module.exports = { generateToken };
