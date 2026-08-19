const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = require("./src/app");
const { pool } = require("./src/config/db");

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  const provider = String(process.env.SMS_PROVIDER || "MOCK")
    .trim()
    .toUpperCase();
  const keyName = provider === "TEXTBELT" ? "TEXTBELT_API_KEY" : "";
  const key = keyName ? String(process.env[keyName] || "") : "";
  console.log(`SMS provider: ${provider}`);
  if (keyName) {
    console.log(
      `${keyName} loaded: ${key ? `yes (len=${key.trim().length})` : "no"}`,
    );
  }
});

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);

  server.close(async () => {
    try {
      await pool.close();
    } catch (err) {
      console.error("Error while closing DB pool:", err.message);
    } finally {
      process.exit(0);
    }
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
