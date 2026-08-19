// const { Pool } = require("pg");
// require("dotenv").config();

// const pool = new Pool({
//   connectionString: process.env.DATABASE_URL,
//   ssl: {
//     rejectUnauthorized: false,
//   },
// });

// pool.connect()
//   .then(() => console.log("✅ PostgreSQL Connected (Neon)"))
//   .catch((err) => console.error("❌ DB Connection Failed:", err));

// module.exports = {
//   pool,
// };


const sql = require("mssql");
require("dotenv").config();

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  port: 1433,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

const pool = new sql.ConnectionPool(config);
const poolConnect = pool.connect();

poolConnect
  .then(() => console.log("✅ SQL Server Connected"))
  .catch((err) => console.error("❌ DB Connection Failed:", err));

module.exports = {
  sql,
  pool,
  poolConnect,
};
