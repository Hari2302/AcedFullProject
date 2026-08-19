const { pool, poolConnect, sql } = require("../../config/db");

const findAdminByIdentifier = async (identifier) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Identifier", sql.NVarChar, identifier).query(`
      SELECT TOP 1 Id, UserName, FullName, PasswordHash, Role, IsActive, Email, MobileNumber
      FROM AdminUsers
      WHERE
        LOWER(LTRIM(RTRIM(ISNULL(UserName, '')))) = LOWER(LTRIM(RTRIM(@Identifier)))
        OR LOWER(LTRIM(RTRIM(ISNULL(Email, '')))) = LOWER(LTRIM(RTRIM(@Identifier)))
        OR LTRIM(RTRIM(ISNULL(MobileNumber, ''))) = LTRIM(RTRIM(@Identifier))
      ORDER BY
        CASE
          WHEN LOWER(LTRIM(RTRIM(ISNULL(Email, '')))) = LOWER(LTRIM(RTRIM(@Identifier))) THEN 1
          WHEN LOWER(LTRIM(RTRIM(ISNULL(UserName, '')))) = LOWER(LTRIM(RTRIM(@Identifier))) THEN 2
          WHEN LTRIM(RTRIM(ISNULL(MobileNumber, ''))) = LTRIM(RTRIM(@Identifier)) THEN 3
          ELSE 4
        END,
        CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(Role, '')))) = 'superadmin' THEN 1 ELSE 2 END,
        Id DESC
    `);
  return result.recordset[0] || null;
};

const findUserByEmail = async (email) => {
  await poolConnect;
  const result = await pool.request().input("Email", sql.NVarChar, email)
    .query(`
      SELECT TOP 1 UserId, Email, PasswordHash
      FROM Users
      WHERE Email = @Email
    `);
  return result.recordset[0] || null;
};

const findStudentProfileByIdentifier = async (identifier) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Identifier", sql.NVarChar, identifier).query(`
      SELECT TOP 1 Id, StudyMode, Medium
      FROM Student
      WHERE IsActive = 1
        AND MobileNumber = @Identifier
      ORDER BY Id DESC
    `);

  return result.recordset[0] || null;
};

const findResetEligibleAccountByEmail = async (email) => {
  await poolConnect;
  const result = await pool.request().input("Email", sql.NVarChar, email)
    .query(`
      SELECT TOP 1 Id, UserName, FullName, PasswordHash, Role, IsActive, Email, MobileNumber
      FROM AdminUsers
      WHERE LOWER(LTRIM(RTRIM(ISNULL(Email, '')))) = LOWER(LTRIM(RTRIM(@Email)))
        AND LOWER(LTRIM(RTRIM(ISNULL(Role, '')))) IN ('admin', 'teacher', 'superadmin')
      ORDER BY
        CASE
          WHEN LOWER(LTRIM(RTRIM(ISNULL(Role, '')))) = 'superadmin' THEN 1
          WHEN LOWER(LTRIM(RTRIM(ISNULL(Role, '')))) = 'admin' THEN 2
          WHEN LOWER(LTRIM(RTRIM(ISNULL(Role, '')))) = 'teacher' THEN 3
          ELSE 4
        END,
        Id DESC
    `);

  return result.recordset[0] || null;
};

const findTeacherByEmailAndPhone = async ({ email, phoneNumber }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("Email", sql.NVarChar, String(email || "").trim())
    .input("PhoneNumber", sql.NVarChar, String(phoneNumber || "").trim())
    .query(`
      SELECT TOP 1
        t.Id,
        t.TeacherName,
        t.Email,
        t.PhoneNumber,
        t.ClassId,
        t.IsActive
      FROM dbo.Teacher t
      WHERE LOWER(LTRIM(RTRIM(ISNULL(t.Email, '')))) = LOWER(LTRIM(RTRIM(@Email)))
        AND (
          REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(t.PhoneNumber, ''))), ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')
            = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(@PhoneNumber)), ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')
          OR RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(t.PhoneNumber, ''))), ' ', ''), '-', ''), '+', ''), '(', ''), ')', ''), 10)
            = RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(@PhoneNumber)), ' ', ''), '-', ''), '+', ''), '(', ''), ')', ''), 10)
        )
      ORDER BY t.Id DESC
    `);

  return result.recordset[0] || null;
};

const invalidateExistingResetTokens = async (adminUserId) => {
  await poolConnect;
  await pool.request().input("AdminUserId", sql.Int, adminUserId).query(`
      UPDATE PasswordResetToken
      SET IsUsed = 1
      WHERE AdminUserId = @AdminUserId AND IsUsed = 0
    `);
};

const createPasswordResetToken = async ({ adminUserId, token, expiryDate }) => {
  await poolConnect;
  await pool
    .request()
    .input("AdminUserId", sql.Int, adminUserId)
    .input("Token", sql.NVarChar, token)
    .input("ExpiryDate", sql.DateTime, expiryDate)
    .input("IsUsed", sql.Bit, false).query(`
      INSERT INTO PasswordResetToken (AdminUserId, Token, ExpiryDate, IsUsed)
      VALUES (@AdminUserId, @Token, @ExpiryDate, @IsUsed)
    `);
};

const findValidPasswordResetToken = async ({ adminUserId, token }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("AdminUserId", sql.Int, adminUserId)
    .input("Token", sql.NVarChar, token).query(`
      SELECT TOP 1 Id, AdminUserId, Token, ExpiryDate, IsUsed
      FROM PasswordResetToken
      WHERE AdminUserId = @AdminUserId
        AND Token = @Token
        AND IsUsed = 0
        AND ExpiryDate >= GETDATE()
      ORDER BY Id DESC
    `);

  return result.recordset[0] || null;
};

const markPasswordResetTokenUsed = async (id) => {
  await poolConnect;
  await pool.request().input("Id", sql.Int, id).query(`
      UPDATE PasswordResetToken
      SET IsUsed = 1
      WHERE Id = @Id
    `);
};

const updateAdminPasswordById = async ({ id, passwordHash }) => {
  await poolConnect;
  await pool
    .request()
    .input("Id", sql.Int, id)
    .input("PasswordHash", sql.NVarChar, passwordHash).query(`
      UPDATE AdminUsers
      SET PasswordHash = @PasswordHash, ModifiedDate = GETDATE()
      WHERE Id = @Id
    `);
};

module.exports = {
  findAdminByIdentifier,
  findUserByEmail,
  findStudentProfileByIdentifier,
  findResetEligibleAccountByEmail,
  findTeacherByEmailAndPhone,
  invalidateExistingResetTokens,
  createPasswordResetToken,
  findValidPasswordResetToken,
  markPasswordResetTokenUsed,
  updateAdminPasswordById,
};
