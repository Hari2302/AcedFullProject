const { createCrudService } = require("../common/crudServiceFactory");
const repository = require("./timetable.repository");
const {
  sendTimetableAnnouncementMail,
  sendTimetableTemplateMail,
  sendCustomHtmlMail,
} = require("../common/services/mailService");
const {
  sendSms,
  normalizeMobile,
  getConfiguredSmsProvider,
} = require("../common/services/smsService");
const {
  sendWhatsAppMessage,
  getConfiguredWhatsAppProvider,
} = require("../common/services/whatsAppService");
const { logActivity, logError } = require("../common/services/loggingService");

const baseService = createCrudService(repository);

const normalizeDayOfWeek = (value) => {
  if (!value) return value;
  const normalized = String(value).trim().toUpperCase();
  const dayMap = {
    MON: "MONDAY",
    TUE: "TUESDAY",
    WED: "WEDNESDAY",
    THU: "THURSDAY",
    FRI: "FRIDAY",
    SAT: "SATURDAY",
    SUN: "SUNDAY",
  };
  return dayMap[normalized] || normalized;
};

const normalizeDateInput = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw || raw === "-") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
};

const normalizeTimeInput = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw || raw === "-") return null;
  if (/^\d{2}:\d{2}$/.test(raw)) return `${raw}:00`;
  if (/^\d{2}:\d{2}:\d{2}$/.test(raw)) return raw;
  return null;
};

const normalizePayload = (payload = {}) => ({
  ...payload,
  TestType: payload.TestType
    ? String(payload.TestType).trim().toUpperCase()
    : payload.TestType,
  TestTiming: payload.TestTiming
    ? String(payload.TestTiming).trim()
    : payload.TestTiming,
  DayOfWeek: normalizeDayOfWeek(payload.DayOfWeek),
  StartDate: normalizeDateInput(payload.StartDate || payload.ScheduleDate),
  EndDate: normalizeDateInput(payload.EndDate || payload.ScheduleDate),
  ScheduleDate: normalizeDateInput(payload.ScheduleDate),
  StartTime: normalizeTimeInput(payload.StartTime),
  EndTime: normalizeTimeInput(payload.EndTime),
  TeacherId:
    Number(payload.TeacherId || payload.AssignedTeacherId) > 0
      ? Number(payload.TeacherId || payload.AssignedTeacherId)
      : null,
  Portions: payload.Portions
    ? String(payload.Portions).trim()
    : payload.Portions,
  TemplatePayload:
    payload.TemplatePayload === undefined || payload.TemplatePayload === null
      ? null
      : typeof payload.TemplatePayload === "string"
        ? payload.TemplatePayload
        : JSON.stringify(payload.TemplatePayload),
  IsActive: payload.IsActive === undefined ? 1 : payload.IsActive,
});

const deriveDayFromDate = (dateValue) => {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  const days = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];
  return days[date.getUTCDay()];
};

const normalizeTemplateRow = (row = {}, index = 0) => ({
  RowOrder: Number(row.RowOrder) > 0 ? Number(row.RowOrder) : index + 1,
  TestName: row.TestName ? String(row.TestName).trim().toUpperCase() : "",
  TestTiming: row.TestTiming ? String(row.TestTiming).trim() : "",
  ScheduleDate: row.ScheduleDate,
  DayOfWeek: normalizeDayOfWeek(
    row.DayOfWeek || deriveDayFromDate(row.ScheduleDate),
  ),
  Subject: row.Subject ? String(row.Subject).trim().toUpperCase() : "",
  Portions: row.Portions ? String(row.Portions).trim() : "",
  NumberOfQuestions: Number(row.NumberOfQuestions),
  Marks: Number(row.Marks),
});

const DAY_VALUES = new Set([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

const toNonEmptyStringArray = (value) => {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || "").trim()).filter(Boolean);
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const normalizeEmailList = (emails) => {
  const dedupe = new Map();
  emails.forEach((email) => {
    const normalized = String(email || "")
      .trim()
      .toLowerCase();
    if (normalized && EMAIL_REGEX.test(normalized))
      dedupe.set(normalized, normalized);
  });
  return [...dedupe.values()];
};

const toIsoDateOrToday = (value) => {
  const raw = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const toSafeDay = (value) => {
  const day = normalizeDayOfWeek(value || "");
  return DAY_VALUES.has(day) ? day : "MONDAY";
};

const isSqlInvalidObjectError = (err) => {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes("invalid object name");
};

const normalizePhoneList = (values = []) => {
  const dedupe = new Map();
  values.forEach((value) => {
    const normalized = normalizeMobile(value);
    if (normalized.length >= 10 && normalized.length <= 15)
      dedupe.set(normalized, normalized);
  });
  return [...dedupe.values()];
};

const parsePhoneList = (value) =>
  String(value || "")
    .split(/[\n,;]+/)
    .map((item) => String(item || "").trim())
    .filter(Boolean);

const TIMETABLE_SMS_MESSAGE =
  "Hi Team,\nTime table sended to mail. please check mail.";
const TIMETABLE_WHATSAPP_MESSAGE =
  "Time table send a mail. Please check your mail.";

const buildSmsStatusSummary = (smsStatus = {}) => {
  const provider = smsStatus.provider || "UNKNOWN";
  const totalRecipients = Number(smsStatus.totalRecipients || 0);
  const sent = Number(smsStatus.sent || 0);
  const failed = Number(smsStatus.failed || 0);
  const firstFailure = smsStatus.failedDetails?.[0];

  return [
    `provider=${provider}`,
    `recipients=${totalRecipients}`,
    `sent=${sent}`,
    `failed=${failed}`,
    smsStatus.reason ? `reason=${smsStatus.reason}` : null,
    firstFailure?.mobileNumber
      ? `failedMobile=${firstFailure.mobileNumber}`
      : null,
    firstFailure?.error ? `failedError=${firstFailure.error}` : null,
  ]
    .filter(Boolean)
    .join(" | ");
};

const logTimetableSmsDiagnostics = async ({
  actorUserName = "SYSTEM",
  referenceId,
  smsStatus,
  actionPrefix,
}) => {
  const statusSummary = buildSmsStatusSummary(smsStatus);
  const sent = Number(smsStatus?.sent || 0);
  const failed = Number(smsStatus?.failed || 0);
  const totalRecipients = Number(smsStatus?.totalRecipients || 0);
  const isFailure =
    !!smsStatus?.reason || failed > 0 || sent <= 0 || totalRecipients <= 0;
  const actionName = isFailure
    ? `${actionPrefix}_SMS_FAILED`
    : `${actionPrefix}_SMS_SENT`;

  try {
    await logActivity(
      actorUserName,
      actionName,
      "TIMETABLE",
      referenceId,
      "Admin",
    );
  } catch (_err) {
    // avoid breaking timetable flow if activity logging fails
  }

  if (!isFailure) return;

  try {
    await logError(
      `Timetable SMS diagnostic: ${statusSummary}`,
      JSON.stringify(
        {
          referenceId,
          actionPrefix,
          smsStatus,
        },
        null,
        2,
      ),
      `TIMETABLE_SMS:${referenceId || "NA"}`,
    );
  } catch (_err) {
    // avoid breaking timetable flow if error logging fails
  }
};

const buildWhatsAppStatusSummary = (whatsAppStatus = {}) => {
  const provider = whatsAppStatus.provider || "UNKNOWN";
  const totalRecipients = Number(whatsAppStatus.totalRecipients || 0);
  const sent = Number(whatsAppStatus.sent || 0);
  const failed = Number(whatsAppStatus.failed || 0);
  const firstFailure = whatsAppStatus.failedDetails?.[0];

  return [
    `provider=${provider}`,
    `recipients=${totalRecipients}`,
    `sent=${sent}`,
    `failed=${failed}`,
    whatsAppStatus.reason ? `reason=${whatsAppStatus.reason}` : null,
    firstFailure?.mobileNumber
      ? `failedMobile=${firstFailure.mobileNumber}`
      : null,
    firstFailure?.error ? `failedError=${firstFailure.error}` : null,
  ]
    .filter(Boolean)
    .join(" | ");
};

const logTimetableWhatsAppDiagnostics = async ({
  actorUserName = "SYSTEM",
  referenceId,
  whatsAppStatus,
  actionPrefix,
}) => {
  const statusSummary = buildWhatsAppStatusSummary(whatsAppStatus);
  const sent = Number(whatsAppStatus?.sent || 0);
  const failed = Number(whatsAppStatus?.failed || 0);
  const totalRecipients = Number(whatsAppStatus?.totalRecipients || 0);
  const isFailure =
    !!whatsAppStatus?.reason || failed > 0 || sent <= 0 || totalRecipients <= 0;
  const actionName = isFailure
    ? `${actionPrefix}_WHATSAPP_FAILED`
    : `${actionPrefix}_WHATSAPP_SENT`;

  try {
    await logActivity(
      actorUserName,
      actionName,
      "TIMETABLE",
      referenceId,
      "Admin",
    );
  } catch (_err) {
    // avoid breaking timetable flow if activity logging fails
  }

  if (!isFailure) return;

  try {
    await logError(
      `Timetable WhatsApp diagnostic: ${statusSummary}`,
      JSON.stringify(
        {
          referenceId,
          actionPrefix,
          whatsAppStatus,
        },
        null,
        2,
      ),
      `TIMETABLE_WHATSAPP:${referenceId || "NA"}`,
    );
  } catch (_err) {
    // avoid breaking timetable flow if error logging fails
  }
};

const sendTimetableWhatsAppToRecipients = async ({
  classId,
  phoneNumbers = [],
}) => {
  try {
    const whatsAppProvider = getConfiguredWhatsAppProvider();
    const numericClassId = Number(classId);
    const extraPhones = normalizePhoneList(phoneNumbers);

    let teacherPhones = [];
    let adminPhones = [];
    let studentPhones = [];

    if (Number.isInteger(numericClassId) && numericClassId > 0) {
      [teacherPhones, adminPhones, studentPhones] = await Promise.all([
        repository.getActiveTeacherPhoneNumbers(),
        repository.getActiveAdminMobileNumbers(),
        repository.getActiveStudentMobileNumbersByClassId(numericClassId),
      ]);
    } else {
      adminPhones = await repository.getActiveAdminMobileNumbers();
    }

    const recipients = normalizePhoneList([
      ...(teacherPhones || []),
      ...(adminPhones || []),
      ...(studentPhones || []),
      ...extraPhones,
    ]);
    if (recipients.length === 0) {
      return {
        enabled: false,
        provider: whatsAppProvider,
        reason: "No valid mobile numbers found",
        totalRecipients: 0,
        sent: 0,
        failed: 0,
      };
    }

    if (whatsAppProvider !== "META") {
      return {
        enabled: false,
        provider: whatsAppProvider,
        reason: "WhatsApp provider is not configured",
        totalRecipients: recipients.length,
        sent: 0,
        failed: recipients.length,
        failedDetails: recipients.map((mobileNumber) => ({
          mobileNumber,
          error: "WhatsApp provider not configured",
        })),
      };
    }

    const results = await Promise.allSettled(
      recipients.map((mobileNumber) =>
        sendWhatsAppMessage({
          to: mobileNumber,
          message: TIMETABLE_WHATSAPP_MESSAGE,
        }),
      ),
    );

    const failedDetails = [];
    let sent = 0;
    results.forEach((item, index) => {
      if (item.status === "fulfilled") {
        sent += 1;
        return;
      }
      failedDetails.push({
        mobileNumber: recipients[index],
        error:
          item.reason?.message || item.reason?.details || "WhatsApp failed",
      });
    });

    return {
      enabled: true,
      provider: whatsAppProvider,
      totalRecipients: recipients.length,
      sent,
      failed: recipients.length - sent,
      failedDetails,
    };
  } catch (err) {
    return {
      enabled: false,
      provider: getConfiguredWhatsAppProvider(),
      reason: err?.message || "WhatsApp dispatch failed",
      totalRecipients: 0,
      sent: 0,
      failed: 0,
      failedDetails: [],
    };
  }
};

const sendTimetableSmsToTeachersAndStudents = async ({
  classId,
  phoneNumbers = [],
}) => {
  try {
    const smsProvider = getConfiguredSmsProvider();
    const numericClassId = Number(classId);
    const extraPhones = normalizePhoneList(phoneNumbers);

    let teacherPhones = [];
    let adminPhones = [];
    let studentPhones = [];

    [teacherPhones, adminPhones] = await Promise.all([
      repository.getActiveTeacherPhoneNumbers(),
      repository.getActiveAdminMobileNumbers(),
    ]);

    if (Number.isInteger(numericClassId) && numericClassId > 0) {
      studentPhones =
        await repository.getActiveStudentMobileNumbersByClassId(numericClassId);
    }

    const recipients = normalizePhoneList([
      ...(teacherPhones || []),
      ...(adminPhones || []),
      ...(studentPhones || []),
      ...extraPhones,
    ]);
    if (recipients.length === 0) {
      return {
        enabled: true,
        provider: smsProvider,
        reason: "No valid mobile numbers found",
        totalRecipients: 0,
        sent: 0,
        failed: 0,
      };
    }

    if (smsProvider === "MOCK") {
      return {
        enabled: false,
        provider: smsProvider,
        reason:
          "SMS provider is in MOCK mode. Configure TEXTBELT or HTTP to send real SMS.",
        totalRecipients: recipients.length,
        sent: 0,
        failed: recipients.length,
        failedDetails: recipients.map((mobileNumber) => ({
          mobileNumber,
          error: "MOCK mode enabled",
        })),
      };
    }

    const results = await Promise.allSettled(
      recipients.map((mobileNumber) =>
        sendSms({
          to: mobileNumber,
          message: TIMETABLE_SMS_MESSAGE,
        }),
      ),
    );

    const failedDetails = [];
    let sent = 0;
    results.forEach((item, index) => {
      if (item.status === "fulfilled") {
        sent += 1;
        return;
      }
      failedDetails.push({
        mobileNumber: recipients[index],
        error: item.reason?.message || "SMS failed",
      });
    });

    return {
      enabled: true,
      provider: smsProvider,
      totalRecipients: recipients.length,
      sent,
      failed: recipients.length - sent,
      failedDetails,
    };
  } catch (err) {
    return {
      enabled: false,
      provider: getConfiguredSmsProvider(),
      reason: err?.message || "SMS dispatch failed",
      totalRecipients: 0,
      sent: 0,
      failed: 0,
      failedDetails: [],
    };
  }
};

const createTemplateAuditRecord = async (
  payload = {},
  actorUserName = "SYSTEM",
  noteSuffix = "",
  emailTemplateId = null,
) => {
  const classId = Number(payload.ClassId);
  if (!Number.isInteger(classId) || classId <= 0) {
    const err = new Error(
      "ClassId is required and must be a valid positive number",
    );
    err.statusCode = 400;
    throw err;
  }

  const title = String(
    payload?.EmailNotification?.Subject ||
      payload?.Subject ||
      "Template Timetable",
  )
    .trim()
    .slice(0, 200);

  const auditPayload = {
    Title: title || "Template Timetable",
    ClassId: classId,
    TestType: "TEMPLATE MAIL",
    TestTiming: String(payload?.StartTime || "").trim() || null,
    DayOfWeek: toSafeDay(payload?.DayOfWeek),
    StartDate: toIsoDateOrToday(payload?.StartDate || payload?.ScheduleDate),
    EndDate: toIsoDateOrToday(
      payload?.EndDate || payload?.ScheduleDate || payload?.StartDate,
    ),
    ScheduleDate: toIsoDateOrToday(payload?.ScheduleDate),
    Subject: String(payload?.Subject || "CUMULATIVE & WEEKEND TEST PORTIONS")
      .trim()
      .slice(0, 150),
    Portions: "Template email sent from timetable form",
    HtmlBody: String(payload?.EmailNotification?.HtmlBody || "").trim() || null,
    NumberOfQuestions: 0,
    Marks: 0,
    TeacherId:
      Number(payload?.AssignedTeacherId) > 0
        ? Number(payload.AssignedTeacherId)
        : null,
    RoomNumber: String(payload?.RoomNumber || "").trim() || null,
    Notes: `${String(payload?.Notes || "Template-based timetable email dispatch.").trim()}${noteSuffix}`,
    TemplatePayload:
      payload?.TemplatePayload === undefined ||
      payload?.TemplatePayload === null
        ? null
        : typeof payload.TemplatePayload === "string"
          ? payload.TemplatePayload
          : JSON.stringify(payload.TemplatePayload),
    EmailTemplateId:
      Number(emailTemplateId) > 0 ? Number(emailTemplateId) : null,
    IsActive: payload?.IsActive === 0 ? 0 : 1,
  };

  return repository.create(auditPayload);
};

const createAndSendFromFrontendTemplatePayload = async (
  payload,
  actorUserName = "SYSTEM",
) => {
  const notification = payload?.EmailNotification || {};
  const htmlBody = String(notification.HtmlBody || "").trim();
  if (!htmlBody) {
    const err = new Error("EmailNotification.HtmlBody is required");
    err.statusCode = 400;
    throw err;
  }

  const templateSubject = String(
    notification.Subject || payload?.Subject || "Time Table Template",
  ).trim();

  const teacherRecipients = notification.SendToTeachers
    ? await repository.getActiveMailRecipients()
    : [];

  const recipients = normalizeEmailList([
    ...teacherRecipients,
    ...toNonEmptyStringArray(notification.AdminEmails),
    ...toNonEmptyStringArray(notification.TeacherEmails),
    ...toNonEmptyStringArray(notification.AdditionalEmails),
    ...toNonEmptyStringArray(notification.ToEmails),
    notification.SendToAdmin ? notification.AdminEmail : "",
  ]);

  if (recipients.length === 0) {
    const err = new Error("No valid recipients found for template email");
    err.statusCode = 400;
    throw err;
  }

  const templateName = String(
    payload?.titleLine ||
      payload?.Title ||
      templateSubject ||
      "Timetable Template",
  ).trim();
  let savedTemplate = null;
  try {
    savedTemplate = await repository.saveEmailTemplate({
      templateName: templateName.slice(0, 200),
      subject: templateSubject.slice(0, 300),
      htmlBody,
      createdBy: actorUserName,
    });
  } catch (err) {
    if (!isSqlInvalidObjectError(err)) throw err;
  }

  const mailStatus = await sendCustomHtmlMail({
    to: recipients,
    subject: templateSubject,
    html: htmlBody,
    text: "Timetable template notification",
  });

  let dispatch = null;
  try {
    dispatch = await repository.saveEmailTemplateDispatch({
      emailTemplateId: savedTemplate?.Id || null,
      totalRecipients: recipients.length,
      recipientEmails: recipients.join(","),
      sentBy: actorUserName,
    });
  } catch (err) {
    if (!isSqlInvalidObjectError(err)) throw err;
  }

  const created = await createTemplateAuditRecord(
    payload,
    actorUserName,
    ` TemplateId: ${savedTemplate?.Id || "NA"}, DispatchId: ${dispatch?.Id || "NA"}`,
    savedTemplate?.Id || null,
  );

  const smsStatus = await sendTimetableSmsToTeachersAndStudents({
    classId: payload?.ClassId || created?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });
  const whatsAppStatus = await sendTimetableWhatsAppToRecipients({
    classId: payload?.ClassId || created?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });

  await logActivity(
    actorUserName,
    "TIMETABLE_TEMPLATE_RAW_HTML_EMAIL_SENT",
    "TIMETABLE",
    created.Id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_TEMPLATE_SMS_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    created.Id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_TEMPLATE_WHATSAPP_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    created.Id,
    "Admin",
  );
  await logTimetableSmsDiagnostics({
    actorUserName,
    referenceId: created.Id,
    smsStatus,
    actionPrefix: "TIMETABLE_TEMPLATE_RAW_HTML",
  });
  await logTimetableWhatsAppDiagnostics({
    actorUserName,
    referenceId: created.Id,
    whatsAppStatus,
    actionPrefix: "TIMETABLE_TEMPLATE_RAW_HTML",
  });

  return {
    ...created,
    emailTemplate: savedTemplate,
    dispatch,
    mailStatus,
    smsStatus,
    whatsAppStatus,
  };
};

const createAndNotify = async (payload, actorUserName = "SYSTEM") => {
  if (payload?.EmailNotification?.HtmlBody) {
    return createAndSendFromFrontendTemplatePayload(payload, actorUserName);
  }

  const normalizedPayload = normalizePayload(payload);
  const requiredFields = [
    "Title",
    "ClassId",
    "TestType",
    "DayOfWeek",
    "ScheduleDate",
    "Subject",
    "Portions",
    "NumberOfQuestions",
    "Marks",
  ];
  const missingField = requiredFields.find(
    (field) =>
      normalizedPayload[field] === undefined ||
      normalizedPayload[field] === null ||
      normalizedPayload[field] === "",
  );
  if (missingField) {
    const err = new Error(`${missingField} is required`);
    err.statusCode = 400;
    throw err;
  }

  if (
    !normalizedPayload.TestTiming &&
    (!normalizedPayload.StartTime || !normalizedPayload.EndTime)
  ) {
    const err = new Error("Provide TestTiming or both StartTime and EndTime");
    err.statusCode = 400;
    throw err;
  }

  const created = await repository.create(normalizedPayload);

  const [recipients, timetableView] = await Promise.all([
    repository.getActiveMailRecipients(),
    repository.getTimetableEmailViewById(created.Id),
  ]);

  const mailResult = await sendTimetableAnnouncementMail({
    to: recipients,
    timetable: timetableView || created,
  });

  const smsStatus = await sendTimetableSmsToTeachersAndStudents({
    classId: normalizedPayload?.ClassId || created?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });
  const whatsAppStatus = await sendTimetableWhatsAppToRecipients({
    classId: normalizedPayload?.ClassId || created?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });

  await logActivity(
    actorUserName,
    "TIMETABLE_EMAIL_SENT",
    "TIMETABLE",
    created.Id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_SMS_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    created.Id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_WHATSAPP_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    created.Id,
    "Admin",
  );
  await logTimetableSmsDiagnostics({
    actorUserName,
    referenceId: created.Id,
    smsStatus,
    actionPrefix: "TIMETABLE_CREATE",
  });
  await logTimetableWhatsAppDiagnostics({
    actorUserName,
    referenceId: created.Id,
    whatsAppStatus,
    actionPrefix: "TIMETABLE_CREATE",
  });

  return {
    ...created,
    mailStatus: mailResult,
    smsStatus,
    whatsAppStatus,
  };
};

const sendUpdateNotifications = async ({
  id,
  payload,
  updatedRecord,
  actorUserName = "SYSTEM",
}) => {
  if (payload?.EmailNotification?.HtmlBody) {
    const notification = payload.EmailNotification || {};
    const teacherRecipients = notification.SendToTeachers
      ? await repository.getActiveMailRecipients()
      : [];

    const recipients = normalizeEmailList([
      ...teacherRecipients,
      ...toNonEmptyStringArray(notification.AdminEmails),
      ...toNonEmptyStringArray(notification.TeacherEmails),
      ...toNonEmptyStringArray(notification.AdditionalEmails),
      ...toNonEmptyStringArray(notification.ToEmails),
      notification.SendToAdmin ? notification.AdminEmail : "",
    ]);

    const mailStatus =
      recipients.length > 0
        ? await sendCustomHtmlMail({
            to: recipients,
            subject: String(
              notification.Subject || updatedRecord?.Title || "Time Table",
            ).trim(),
            html: String(notification.HtmlBody || "").trim(),
            text: "Timetable update notification",
          })
        : { sent: false, reason: "No valid recipients found" };

    const notificationPhones = [
      ...toNonEmptyStringArray(notification.PhoneNumbers),
      ...parsePhoneList(notification.AdditionalMobileNumbers),
    ];

    const smsStatus = await sendTimetableSmsToTeachersAndStudents({
      classId: payload?.ClassId || updatedRecord?.ClassId,
      phoneNumbers: notificationPhones,
    });
    const whatsAppStatus = await sendTimetableWhatsAppToRecipients({
      classId: payload?.ClassId || updatedRecord?.ClassId,
      phoneNumbers: notificationPhones,
    });

    await logActivity(
      actorUserName,
      "TIMETABLE_UPDATE_EMAIL_SENT",
      "TIMETABLE",
      id,
      "Admin",
    );
    await logActivity(
      actorUserName,
      "TIMETABLE_UPDATE_SMS_DISPATCH_ATTEMPTED",
      "TIMETABLE",
      id,
      "Admin",
    );
    await logActivity(
      actorUserName,
      "TIMETABLE_UPDATE_WHATSAPP_DISPATCH_ATTEMPTED",
      "TIMETABLE",
      id,
      "Admin",
    );
    await logTimetableSmsDiagnostics({
      actorUserName,
      referenceId: id,
      smsStatus,
      actionPrefix: "TIMETABLE_UPDATE_HTML",
    });
    await logTimetableWhatsAppDiagnostics({
      actorUserName,
      referenceId: id,
      whatsAppStatus,
      actionPrefix: "TIMETABLE_UPDATE_HTML",
    });

    return { mailStatus, smsStatus, whatsAppStatus };
  }

  const [recipients, timetableView] = await Promise.all([
    repository.getActiveMailRecipients(),
    repository.getTimetableEmailViewById(id),
  ]);

  const mailStatus = await sendTimetableAnnouncementMail({
    to: recipients,
    timetable: timetableView || updatedRecord,
  });

  const smsStatus = await sendTimetableSmsToTeachersAndStudents({
    classId: payload?.ClassId || updatedRecord?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });
  const whatsAppStatus = await sendTimetableWhatsAppToRecipients({
    classId: payload?.ClassId || updatedRecord?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });

  await logActivity(
    actorUserName,
    "TIMETABLE_UPDATE_EMAIL_SENT",
    "TIMETABLE",
    id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_UPDATE_SMS_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_UPDATE_WHATSAPP_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    id,
    "Admin",
  );
  await logTimetableSmsDiagnostics({
    actorUserName,
    referenceId: id,
    smsStatus,
    actionPrefix: "TIMETABLE_UPDATE",
  });
  await logTimetableWhatsAppDiagnostics({
    actorUserName,
    referenceId: id,
    whatsAppStatus,
    actionPrefix: "TIMETABLE_UPDATE",
  });

  return { mailStatus, smsStatus, whatsAppStatus };
};

const createTemplateFormAndNotify = async (
  payload,
  actorUserName = "SYSTEM",
) => {
  const header = {
    InstituteName: String(payload?.InstituteName || "").trim(),
    ProgramTitle: String(payload?.ProgramTitle || "").trim(),
    ReportTitle: String(payload?.ReportTitle || "").trim(),
  };

  const headerMissing = ["InstituteName", "ProgramTitle", "ReportTitle"].find(
    (field) => !header[field],
  );
  if (headerMissing) {
    const err = new Error(`${headerMissing} is required`);
    err.statusCode = 400;
    throw err;
  }

  const rows = Array.isArray(payload?.rows)
    ? payload.rows.map(normalizeTemplateRow)
    : [];
  if (rows.length === 0) {
    const err = new Error("At least one timetable row is required");
    err.statusCode = 400;
    throw err;
  }

  rows.forEach((row, index) => {
    const rowRequired = [
      "TestName",
      "TestTiming",
      "ScheduleDate",
      "DayOfWeek",
      "Subject",
      "Portions",
    ];
    const missing = rowRequired.find((field) => !row[field]);
    if (missing) {
      const err = new Error(`rows[${index}].${missing} is required`);
      err.statusCode = 400;
      throw err;
    }

    if (!Number.isInteger(row.NumberOfQuestions) || row.NumberOfQuestions < 0) {
      const err = new Error(
        `rows[${index}].NumberOfQuestions must be a non-negative integer`,
      );
      err.statusCode = 400;
      throw err;
    }

    if (!Number.isInteger(row.Marks) || row.Marks < 0) {
      const err = new Error(
        `rows[${index}].Marks must be a non-negative integer`,
      );
      err.statusCode = 400;
      throw err;
    }
  });

  const createdTemplate = await repository.createTemplateForm({
    header,
    rows,
    actorUserName,
  });

  const recipients = await repository.getActiveMailRecipients();
  const mailStatus = await sendTimetableTemplateMail({
    to: recipients,
    template: createdTemplate,
  });

  const smsStatus = await sendTimetableSmsToTeachersAndStudents({
    classId: payload?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.PhoneNumbers),
      ...parsePhoneList(payload?.AdditionalMobileNumbers),
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });
  const whatsAppStatus = await sendTimetableWhatsAppToRecipients({
    classId: payload?.ClassId,
    phoneNumbers: [
      ...toNonEmptyStringArray(payload?.PhoneNumbers),
      ...parsePhoneList(payload?.AdditionalMobileNumbers),
      ...toNonEmptyStringArray(payload?.EmailNotification?.PhoneNumbers),
      ...parsePhoneList(payload?.EmailNotification?.AdditionalMobileNumbers),
    ],
  });

  await logActivity(
    actorUserName,
    "TIMETABLE_TEMPLATE_EMAIL_SENT",
    "TIMETABLE",
    createdTemplate.Id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_TEMPLATE_SMS_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    createdTemplate.Id,
    "Admin",
  );
  await logActivity(
    actorUserName,
    "TIMETABLE_TEMPLATE_WHATSAPP_DISPATCH_ATTEMPTED",
    "TIMETABLE",
    createdTemplate.Id,
    "Admin",
  );
  await logTimetableSmsDiagnostics({
    actorUserName,
    referenceId: createdTemplate.Id,
    smsStatus,
    actionPrefix: "TIMETABLE_TEMPLATE_FORM",
  });
  await logTimetableWhatsAppDiagnostics({
    actorUserName,
    referenceId: createdTemplate.Id,
    whatsAppStatus,
    actionPrefix: "TIMETABLE_TEMPLATE_FORM",
  });

  return {
    ...createdTemplate,
    mailStatus,
    smsStatus,
    whatsAppStatus,
  };
};

const getTemplateFormById = async (id) => repository.getTemplateFormById(id);

const update = async (id, payload) => {
  const existing = await baseService.getById(id);
  if (!existing) return null;

  const normalizedPayload = normalizePayload(payload);
  const mergedPayload = {
    ...existing,
    ...normalizedPayload,
    Title: normalizedPayload.Title ?? existing.Title,
    ClassId: normalizedPayload.ClassId ?? existing.ClassId,
    TestType: normalizedPayload.TestType ?? existing.TestType,
    DayOfWeek: normalizedPayload.DayOfWeek ?? existing.DayOfWeek,
    ScheduleDate: normalizedPayload.ScheduleDate ?? existing.ScheduleDate,
    Subject: normalizedPayload.Subject ?? existing.Subject,
    Portions: normalizedPayload.Portions ?? existing.Portions,
    NumberOfQuestions:
      normalizedPayload.NumberOfQuestions === undefined ||
      Number.isNaN(normalizedPayload.NumberOfQuestions)
        ? existing.NumberOfQuestions
        : normalizedPayload.NumberOfQuestions,
    Marks:
      normalizedPayload.Marks === undefined ||
      Number.isNaN(normalizedPayload.Marks)
        ? existing.Marks
        : normalizedPayload.Marks,
  };

  return baseService.update(id, mergedPayload);
};

const updateAndNotify = async (id, payload, actorUserName = "SYSTEM") => {
  const updated = await update(id, payload);
  if (!updated) return null;

  const notifications = await sendUpdateNotifications({
    id,
    payload,
    updatedRecord: updated,
    actorUserName,
  });

  return {
    ...updated,
    ...notifications,
  };
};

module.exports = {
  ...baseService,
  createAndNotify,
  createTemplateFormAndNotify,
  getTemplateFormById,
  update,
  updateAndNotify,
};
