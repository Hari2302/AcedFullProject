const { pool, poolConnect, sql } = require("../../config/db");
const { createCrudRepository } = require("../common/crudRepositoryFactory");

const baseRepository = createCrudRepository({
  tableName: "[TimeTable]",
  idColumn: "Id",
  selectColumns: [
    "Id",
    "Title",
    "ClassId",
    "TestType",
    "TestTiming",
    "DayOfWeek",
    "StartDate",
    "EndDate",
    "ScheduleDate",
    "StartTime",
    "EndTime",
    "Subject",
    "Portions",
    "NumberOfQuestions",
    "Marks",
    "TeacherId",
    "RoomNumber",
    "Notes",
    "HtmlBody",
    "TemplatePayload",
    "EmailTemplateId",
    "CreatedDate",
    "ModifiedDate",
    "IsActive",
  ],
  createColumns: [
    "Title",
    "ClassId",
    "TestType",
    "TestTiming",
    "DayOfWeek",
    "StartDate",
    "EndDate",
    "ScheduleDate",
    "StartTime",
    "EndTime",
    "Subject",
    "Portions",
    "NumberOfQuestions",
    "Marks",
    "TeacherId",
    "RoomNumber",
    "Notes",
    "HtmlBody",
    "TemplatePayload",
    "EmailTemplateId",
    "IsActive",
  ],
  updateColumns: [
    "Title",
    "ClassId",
    "TestType",
    "TestTiming",
    "DayOfWeek",
    "StartDate",
    "EndDate",
    "ScheduleDate",
    "StartTime",
    "EndTime",
    "Subject",
    "Portions",
    "NumberOfQuestions",
    "Marks",
    "TeacherId",
    "RoomNumber",
    "Notes",
    "HtmlBody",
    "TemplatePayload",
    "EmailTemplateId",
    "ModifiedDate",
    "IsActive",
  ],
  softDeleteColumn: "IsActive",
});

const getActiveMailRecipients = async () => {
  await poolConnect;
  const result = await pool.request().query(`
    SELECT DISTINCT Email
    FROM Teacher
    WHERE IsActive = 1
      AND Email IS NOT NULL
      AND LTRIM(RTRIM(Email)) <> ''
  `);

  return result.recordset.map((r) => r.Email);
};

const getActiveTeacherPhoneNumbers = async () => {
  await poolConnect;
  const result = await pool.request().query(`
    SELECT DISTINCT PhoneNumber
    FROM dbo.Teacher
    WHERE IsActive = 1
      AND PhoneNumber IS NOT NULL
      AND LTRIM(RTRIM(PhoneNumber)) <> ''
  `);

  return result.recordset.map((r) => r.PhoneNumber);
};

const getActiveAdminMobileNumbers = async () => {
  await poolConnect;
  const result = await pool.request().query(`
    SELECT DISTINCT MobileNumber
    FROM dbo.AdminUsers
    WHERE IsActive = 1
      AND MobileNumber IS NOT NULL
      AND LTRIM(RTRIM(MobileNumber)) <> ''
  `);

  return result.recordset.map((r) => r.MobileNumber);
};

const getActiveStudentMobileNumbersByClassId = async (classId) => {
  await poolConnect;
  const result = await pool.request().input("ClassId", sql.Int, Number(classId))
    .query(`
      SELECT DISTINCT MobileNumber
      FROM dbo.Student
      WHERE IsActive = 1
        AND ClassId = @ClassId
        AND MobileNumber IS NOT NULL
        AND LTRIM(RTRIM(MobileNumber)) <> ''
    `);

  return result.recordset.map((r) => r.MobileNumber);
};

const getTimetableEmailViewById = async (id) => {
  await poolConnect;
  const result = await pool.request().input("Id", sql.Int, id).query(`
      SELECT TOP 1
        t.Id,
        t.Title,
        t.ClassId,
        c.ClassName,
        c.Section,
        t.TestType,
        t.TestTiming,
        t.DayOfWeek,
        t.StartDate,
        t.EndDate,
        CONVERT(VARCHAR(10), t.ScheduleDate, 23) AS ScheduleDate,
        CONVERT(VARCHAR(5), t.StartTime, 108) AS StartTimeText,
        CONVERT(VARCHAR(5), t.EndTime, 108) AS EndTimeText,
        t.Subject,
        t.Portions,
        t.NumberOfQuestions,
        t.Marks,
        t.TeacherId,
        tr.TeacherName,
        t.RoomNumber,
        t.Notes
      FROM [TimeTable] t
      LEFT JOIN [Class] c ON c.Id = t.ClassId
      LEFT JOIN Teacher tr ON tr.Id = t.TeacherId
      WHERE t.Id = @Id
    `);

  return result.recordset[0] || null;
};

const mapTemplateFormRecordsets = (recordsets = []) => {
  const header = recordsets[0]?.[0];
  if (!header) return null;
  return {
    ...header,
    rows: recordsets[1] || [],
  };
};

const createTemplateForm = async ({ header, rows, actorUserName }) => {
  await poolConnect;

  const result = await pool
    .request()
    .input("InstituteName", sql.NVarChar(200), header.InstituteName)
    .input("ProgramTitle", sql.NVarChar(300), header.ProgramTitle)
    .input("ReportTitle", sql.NVarChar(300), header.ReportTitle)
    .input("CreatedBy", sql.NVarChar(150), actorUserName || "SYSTEM")
    .input("RowsJson", sql.NVarChar(sql.MAX), JSON.stringify(rows || []))
    .execute("dbo.sp_TimeTableTemplate_Create");

  return mapTemplateFormRecordsets(result.recordsets);
};

const getTemplateFormById = async (id) => {
  await poolConnect;

  const result = await pool
    .request()
    .input("Id", sql.Int, id)
    .execute("dbo.sp_TimeTableTemplate_GetById");

  return mapTemplateFormRecordsets(result.recordsets);
};

const saveEmailTemplate = async ({
  templateName,
  subject,
  htmlBody,
  createdBy,
}) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("TemplateName", sql.NVarChar(200), templateName)
    .input("Subject", sql.NVarChar(300), subject)
    .input("HtmlBody", sql.NVarChar(sql.MAX), htmlBody)
    .input("CreatedBy", sql.NVarChar(150), createdBy || "SYSTEM").query(`
      INSERT INTO dbo.EmailTemplate
      (
        TemplateName,
        Subject,
        HtmlBody,
        CreatedBy
      )
      OUTPUT INSERTED.Id, INSERTED.TemplateName, INSERTED.Subject, INSERTED.CreatedDate
      VALUES
      (
        @TemplateName,
        @Subject,
        @HtmlBody,
        @CreatedBy
      )
    `);

  return result.recordset[0] || null;
};

const saveEmailTemplateDispatch = async ({
  emailTemplateId,
  totalRecipients,
  recipientEmails,
  sentBy,
}) => {
  await poolConnect;
  const result = await pool
    .request()
    .input("EmailTemplateId", sql.Int, emailTemplateId)
    .input("TotalRecipients", sql.Int, totalRecipients)
    .input("RecipientEmails", sql.NVarChar(sql.MAX), recipientEmails)
    .input("SentBy", sql.NVarChar(150), sentBy || "SYSTEM").query(`
      INSERT INTO dbo.EmailTemplateDispatchLog
      (
        EmailTemplateId,
        TotalRecipients,
        RecipientEmails,
        SentBy
      )
      OUTPUT INSERTED.Id, INSERTED.EmailTemplateId, INSERTED.TotalRecipients, INSERTED.SentDate
      VALUES
      (
        @EmailTemplateId,
        @TotalRecipients,
        @RecipientEmails,
        @SentBy
      )
    `);

  return result.recordset[0] || null;
};

const findAll = async () => {
  await poolConnect;
  const result = await pool.request().query(`
    SELECT
      t.Id,
      t.Title,
      t.ClassId,
      t.TestType,
      t.TestTiming,
      t.DayOfWeek,
      t.StartDate,
      t.EndDate,
      t.ScheduleDate,
      t.StartTime,
      t.EndTime,
      t.Subject,
      t.Portions,
      t.NumberOfQuestions,
      t.Marks,
      t.TeacherId,
      t.RoomNumber,
      t.Notes,
      COALESCE(t.HtmlBody, et.HtmlBody) AS HtmlBody,
      t.TemplatePayload,
      t.EmailTemplateId,
      t.CreatedDate,
      t.ModifiedDate,
      t.IsActive
    FROM dbo.TimeTable t
    LEFT JOIN dbo.EmailTemplate et ON et.Id = t.EmailTemplateId
    WHERE t.IsActive = 1
    ORDER BY t.Id DESC
  `);

  return result.recordset;
};

const findById = async (id) => {
  await poolConnect;
  const result = await pool.request().input("Id", sql.Int, id).query(`
      SELECT TOP 1
        t.Id,
        t.Title,
        t.ClassId,
        t.TestType,
        t.TestTiming,
        t.DayOfWeek,
        t.StartDate,
        t.EndDate,
        t.ScheduleDate,
        t.StartTime,
        t.EndTime,
        t.Subject,
        t.Portions,
        t.NumberOfQuestions,
        t.Marks,
        t.TeacherId,
        t.RoomNumber,
        t.Notes,
        COALESCE(t.HtmlBody, et.HtmlBody) AS HtmlBody,
        t.TemplatePayload,
        t.EmailTemplateId,
        t.CreatedDate,
        t.ModifiedDate,
        t.IsActive
      FROM dbo.TimeTable t
      LEFT JOIN dbo.EmailTemplate et ON et.Id = t.EmailTemplateId
      WHERE t.Id = @Id
        AND t.IsActive = 1
    `);

  return result.recordset[0] || null;
};

const remove = async (id) => {
  await poolConnect;
  const result = await pool.request().input("Id", sql.Int, Number(id)).query(`
      UPDATE dbo.TimeTable
      SET IsActive = 0,
          ModifiedDate = GETDATE()
      WHERE Id = @Id
        AND IsActive = 1;

      SELECT @@ROWCOUNT AffectedRows;
    `);

  const affected = Number(result.recordset?.[0]?.AffectedRows || 0);
  if (affected <= 0) return null;
  return { Id: Number(id) };
};

module.exports = {
  ...baseRepository,
  findAll,
  findById,
  remove,
  getActiveMailRecipients,
  getTimetableEmailViewById,
  createTemplateForm,
  getTemplateFormById,
  saveEmailTemplate,
  saveEmailTemplateDispatch,
  getActiveTeacherPhoneNumbers,
  getActiveAdminMobileNumbers,
  getActiveStudentMobileNumbersByClassId,
};

