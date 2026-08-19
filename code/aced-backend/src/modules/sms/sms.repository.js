const { pool, poolConnect, sql } = require("../../config/db");

const createOtp = async ({ mobileNumber, purpose, otpCode, expiryDate }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("MobileNumber", sql.NVarChar(30), mobileNumber)
    .input("Purpose", sql.NVarChar(40), purpose)
    .input("OtpCode", sql.NVarChar(10), otpCode)
    .input("ExpiryDate", sql.DateTime, expiryDate).query(`
      INSERT INTO dbo.SmsOtpToken (MobileNumber, Purpose, OtpCode, ExpiryDate, IsUsed)
      OUTPUT INSERTED.Id, INSERTED.MobileNumber, INSERTED.Purpose, INSERTED.ExpiryDate, INSERTED.CreatedDate
      VALUES (@MobileNumber, @Purpose, @OtpCode, @ExpiryDate, 0)
    `);

  return result.recordset[0] || null;
};

const invalidateOtpByMobileAndPurpose = async ({ mobileNumber, purpose }) => {
  await poolConnect;
  await pool
    .request()
    .input("MobileNumber", sql.NVarChar(30), mobileNumber)
    .input("Purpose", sql.NVarChar(40), purpose).query(`
      UPDATE dbo.SmsOtpToken
      SET IsUsed = 1
      WHERE MobileNumber = @MobileNumber
        AND Purpose = @Purpose
        AND IsUsed = 0
    `);
};

const findValidOtp = async ({ mobileNumber, purpose, otpCode }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("MobileNumber", sql.NVarChar(30), mobileNumber)
    .input("Purpose", sql.NVarChar(40), purpose)
    .input("OtpCode", sql.NVarChar(10), otpCode).query(`
      SELECT TOP 1
        Id,
        MobileNumber,
        Purpose,
        OtpCode,
        ExpiryDate,
        IsUsed
      FROM dbo.SmsOtpToken
      WHERE MobileNumber = @MobileNumber
        AND Purpose = @Purpose
        AND OtpCode = @OtpCode
        AND IsUsed = 0
        AND ExpiryDate >= GETDATE()
      ORDER BY Id DESC
    `);

  return result.recordset[0] || null;
};

const markOtpUsed = async (id) => {
  await poolConnect;
  await pool.request().input("Id", sql.Int, Number(id)).query(`
      UPDATE dbo.SmsOtpToken
      SET IsUsed = 1
      WHERE Id = @Id
    `);
};

const findActiveStudentByMobile = async ({ mobileNumber }) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("MobileNumber", sql.NVarChar(30), mobileNumber).query(`
      SELECT TOP 1
        s.Id,
        s.StudentName,
        s.Email,
        s.MobileNumber,
        s.ClassId,
        s.StudyMode,
        s.Medium
      FROM dbo.Student s
      WHERE s.IsActive = 1
        AND LTRIM(RTRIM(ISNULL(s.MobileNumber, ''))) = LTRIM(RTRIM(@MobileNumber))
      ORDER BY s.Id DESC
    `);

  return result.recordset[0] || null;
};

module.exports = {
  createOtp,
  invalidateOtpByMobileAndPurpose,
  findValidOtp,
  markOtpUsed,
  findActiveStudentByMobile,
};
