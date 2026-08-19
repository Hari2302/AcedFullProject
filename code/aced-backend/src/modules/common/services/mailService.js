const nodemailer = require("nodemailer");
const { pool, poolConnect } = require("../../../config/db");

const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
const smtpService = process.env.SMTP_SERVICE || "gmail";

const getActiveMailAccounts = async () => {
  await poolConnect;
  const result = await pool.request().query(`
    SELECT
      Id,
      SenderName,
      ProviderService,
      SmtpHost,
      SmtpPort,
      IsSecure,
      SmtpUser,
      SmtpPass,
      Priority
    FROM EmailDeliverySettings
    WHERE IsActive = 1
    ORDER BY Priority ASC, Id ASC
  `);

  return result.recordset;
};

const createTransportAndFrom = (account) => {
  const hasHost = account.SmtpHost && String(account.SmtpHost).trim() !== "";
  const transportOptions = hasHost
    ? {
        host: account.SmtpHost,
        port: Number(account.SmtpPort || 587),
        secure: account.IsSecure === true || account.IsSecure === 1,
        auth: { user: account.SmtpUser, pass: account.SmtpPass },
      }
    : {
        service: account.ProviderService || "gmail",
        auth: { user: account.SmtpUser, pass: account.SmtpPass },
      };

  const from = account.SenderName
    ? `"${account.SenderName}" <${account.SmtpUser}>`
    : account.SmtpUser;

  return {
    transporter: nodemailer.createTransport(transportOptions),
    from,
  };
};

const sendWithFallback = async (buildMailOptions) => {
  const dbAccounts = await getActiveMailAccounts();
  const candidates =
    dbAccounts.length > 0
      ? dbAccounts
      : [
          {
            SenderName: null,
            ProviderService: smtpService,
            SmtpHost: null,
            SmtpPort: null,
            IsSecure: 0,
            SmtpUser: smtpUser,
            SmtpPass: smtpPass,
          },
        ];

  const errors = [];

  for (const account of candidates) {
    if (!account.SmtpUser || !account.SmtpPass) continue;

    try {
      const { transporter, from } = createTransportAndFrom(account);
      const mailOptions = buildMailOptions(from);
      await transporter.sendMail(mailOptions);
      return { sent: true, from };
    } catch (err) {
      errors.push(err.message || "Unknown SMTP failure");
    }
  }

  const error = new Error(
    `Email delivery failed for all configured accounts. ${errors.join(" | ")}`,
  );
  error.statusCode = 500;
  throw error;
};

const sendOtpMail = async ({ to, otp }) => {
  await sendWithFallback((from) => ({
    from,
    to,
    subject: "Your Password Reset OTP",
    text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
    html: `<p>Your OTP is <strong>${otp}</strong>.</p><p>It is valid for 10 minutes.</p>`,
  }));
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const buildTimetableTemplate = (timetable) => {
  const title = escapeHtml(timetable.Title || "TIMETABLE");
  const testType = escapeHtml(timetable.TestType || "WEEKEND TEST");
  const testTiming = escapeHtml(
    timetable.TestTiming ||
      `${timetable.StartTimeText || timetable.StartTime || ""} - ${timetable.EndTimeText || timetable.EndTime || ""}`,
  );
  const scheduleDate = escapeHtml(timetable.ScheduleDate || "N/A");
  const dayOfWeek = escapeHtml(timetable.DayOfWeek || "N/A");
  const subject = escapeHtml(timetable.Subject || "N/A");
  const portions = escapeHtml(timetable.Portions || timetable.Notes || "N/A");
  const numberOfQuestions = escapeHtml(timetable.NumberOfQuestions || "0");
  const marks = escapeHtml(timetable.Marks || "0");

  return `
  <div style="background:#efefef;padding:18px 0;font-family:'Segoe UI',Tahoma,Verdana,sans-serif;">
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:820px;margin:0 auto;background:#ffffff;border:1px solid #9ca3af;">
      <tr>
        <td style="padding:18px 18px 8px 18px;color:#111827;font-size:15px;line-height:1.8;">
          Dear Team,
          <br/><br/>
          A timetable has been submitted. Please find the details below.
        </td>
      </tr>
      <tr>
        <td style="background:#05a645;padding:14px 20px;text-align:center;color:#ffffff;">
          <div style="font-size:28px;font-weight:800;line-height:1.2;">${title}</div>
          <div style="font-size:18px;font-weight:700;margin-top:4px;">LONG TERM - Online Live & Recorded Programme</div>
          <div style="font-size:18px;font-weight:800;margin-top:4px;">CUMULATIVE & WEEKEND TEST PORTIONS</div>
        </td>
      </tr>
      <tr>
        <td style="padding:8px;">
          <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:separate;border-spacing:2px;background:#d1d5db;">
            <tr>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">TEST & TIMING</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">DATE & DAY</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">SUBJECT</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">PORTIONS</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">NO. OF QNS.</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">MARKS</th>
            </tr>
            <tr>
              <td style="background:#c8d3df;padding:10px 8px;text-align:center;font-weight:700;">
                <div>${testType}</div>
                <div style="margin-top:6px;font-weight:500;">${testTiming}</div>
              </td>
              <td style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:700;">
                <div>${scheduleDate}</div>
                <div style="margin-top:4px;">(${dayOfWeek})</div>
              </td>
              <td style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:800;">${subject}</td>
              <td style="background:#efe6c5;padding:10px 10px;font-weight:600;">&bull; ${portions}</td>
              <td style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:400;">${numberOfQuestions}</td>
              <td style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:400;">${marks}</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 14px 14px 14px;color:#4b5563;font-size:12px;">
          Regards,
          <br/>
          ACED Timetable System
        </td>
      </tr>
    </table>
  </div>
  `;
};

const toShortDayLabel = (dayValue) => {
  const dayMap = {
    MONDAY: "Mon",
    TUESDAY: "Tue",
    WEDNESDAY: "Wed",
    THURSDAY: "Thu",
    FRIDAY: "Fri",
    SATURDAY: "Sat",
    SUNDAY: "Sun",
  };
  const normalized = String(dayValue || "")
    .trim()
    .toUpperCase();
  return dayMap[normalized] || dayValue || "";
};

const toDisplayDate = (dateValue) => {
  if (!dateValue) return "";
  const raw = String(dateValue).trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw;
  const [, yyyy, mm, dd] = match;
  return `${dd}.${mm}.${yyyy}`;
};

const buildGroupMetadata = (rows, keyFn) => {
  const meta = rows.map(() => ({ isFirst: true, span: 1 }));
  if (rows.length === 0) return meta;

  let startIndex = 0;
  let previousKey = null;

  rows.forEach((row, index) => {
    const key = keyFn(row, index);
    if (index === 0) {
      previousKey = key;
      startIndex = 0;
      return;
    }

    if (key !== previousKey) {
      meta[startIndex].span = index - startIndex;
      for (let i = startIndex + 1; i < index; i += 1) {
        meta[i].isFirst = false;
      }
      startIndex = index;
      previousKey = key;
    }
  });

  meta[startIndex].span = rows.length - startIndex;
  for (let i = startIndex + 1; i < rows.length; i += 1) {
    meta[i].isFirst = false;
  }

  return meta;
};

const buildTemplateFormEmailHtml = (template) => {
  const instituteName = escapeHtml(template?.InstituteName || "Institute");
  const programTitle = escapeHtml(template?.ProgramTitle || "");
  const reportTitle = escapeHtml(template?.ReportTitle || "");
  const rows = Array.isArray(template?.rows) ? [...template.rows] : [];
  rows.sort((a, b) => Number(a.RowOrder || 0) - Number(b.RowOrder || 0));

  const testGroupMeta = buildGroupMetadata(
    rows,
    (row) => `${row.TestName}__${row.TestTiming}`,
  );
  const marksGroupMeta = buildGroupMetadata(
    rows,
    (row) => `${row.TestName}__${row.TestTiming}__${row.Marks}`,
  );

  const bodyRows = rows
    .map((row, index) => {
      const testName = escapeHtml(row.TestName || "");
      const testTiming = escapeHtml(row.TestTiming || "");
      const dateDay = `${escapeHtml(toDisplayDate(row.ScheduleDate))}<br/>(${escapeHtml(toShortDayLabel(row.DayOfWeek))})`;
      const subject = escapeHtml(row.Subject || "");
      const portions = escapeHtml(row.Portions || "");
      const noOfQuestions = escapeHtml(row.NumberOfQuestions ?? "");
      const marks = escapeHtml(row.Marks ?? "");

      const rowCells = [];
      if (testGroupMeta[index].isFirst) {
        rowCells.push(`
          <td rowspan="${testGroupMeta[index].span}" style="background:#c7d3df;padding:10px 8px;text-align:center;font-weight:800;vertical-align:middle;">
            ${testName}<br/><span style="font-weight:500;">${testTiming}</span>
          </td>
        `);
      }

      rowCells.push(`
        <td style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:700;vertical-align:middle;">${dateDay}</td>
        <td style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:800;vertical-align:middle;">${subject}</td>
        <td style="background:#efe6c5;padding:10px 10px;font-weight:600;vertical-align:middle;">&bull; ${portions}</td>
        <td style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:800;vertical-align:middle;">${noOfQuestions}</td>
      `);

      if (marksGroupMeta[index].isFirst) {
        rowCells.push(`
          <td rowspan="${marksGroupMeta[index].span}" style="background:#efe6c5;padding:10px 8px;text-align:center;font-weight:800;vertical-align:middle;">${marks}</td>
        `);
      }

      return `<tr>${rowCells.join("")}</tr>`;
    })
    .join("");

  return `
  <div style="background:#efefef;padding:18px 0;font-family:'Segoe UI',Tahoma,Verdana,sans-serif;">
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:860px;margin:0 auto;background:#ffffff;border:1px solid #9ca3af;">
      <tr>
        <td style="background:#05a645;padding:14px 20px;text-align:center;color:#ffffff;">
          <div style="font-size:26px;font-weight:800;line-height:1.2;">${instituteName}</div>
          <div style="font-size:18px;font-weight:700;margin-top:4px;">${programTitle}</div>
          <div style="font-size:18px;font-weight:800;margin-top:4px;">${reportTitle}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:8px;">
          <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:separate;border-spacing:2px;background:#d1d5db;">
            <tr>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">TEST & TIMING</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">DATE & DAY</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">SUBJECT</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">PORTIONS</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">NO. OF QNS.</th>
              <th style="background:#bfcad8;padding:8px 6px;font-size:14px;">MARKS</th>
            </tr>
            ${bodyRows}
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 14px 14px 14px;color:#4b5563;font-size:12px;">
          This is an automated email from Kongu Neet Acedamy.
        </td>
      </tr>
    </table>
  </div>
  `;
};

const sendTimetableAnnouncementMail = async ({ to, timetable }) => {
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [];
  if (recipients.length === 0) return { sent: false, recipientCount: 0 };

  const html = buildTimetableTemplate(timetable || {});
  const title = timetable?.Title || "Timetable";
  const subject = timetable?.Subject || "";
  const text = [
    "New timetable published.",
    `Title: ${title}`,
    `Test: ${timetable?.TestType || ""}`,
    `Date: ${timetable?.ScheduleDate || ""} (${timetable?.DayOfWeek || ""})`,
    `Subject: ${subject}`,
    `No. of Qns: ${timetable?.NumberOfQuestions || ""}`,
    `Marks: ${timetable?.Marks || ""}`,
  ].join("\n");

  const result = await sendWithFallback((from) => ({
    from,
    to: from,
    bcc: recipients.join(","),
    subject: `New Timetable: ${title}`,
    text,
    html,
  }));

  return { ...result, recipientCount: recipients.length };
};

const sendTimetableTemplateMail = async ({ to, template }) => {
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [];
  if (recipients.length === 0) return { sent: false, recipientCount: 0 };

  const html = buildTemplateFormEmailHtml(template || {});
  const text = [
    `Institute: ${template?.InstituteName || ""}`,
    `Program: ${template?.ProgramTitle || ""}`,
    `Title: ${template?.ReportTitle || ""}`,
    `Rows: ${Array.isArray(template?.rows) ? template.rows.length : 0}`,
  ].join("\n");

  const result = await sendWithFallback((from) => ({
    from,
    to: from,
    bcc: recipients.join(","),
    subject: `Timetable: ${template?.ReportTitle || "Template"}`,
    text,
    html,
  }));

  return { ...result, recipientCount: recipients.length };
};

const sendCustomHtmlMail = async ({ to, subject, html, text }) => {
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [];
  if (recipients.length === 0) return { sent: false, recipientCount: 0 };

  const result = await sendWithFallback((from) => ({
    from,
    to: from,
    bcc: recipients.join(","),
    subject: subject || "Timetable Template",
    text: text || "Please check the attached timetable template content.",
    html: html || "<p>No template content</p>",
  }));

  return { ...result, recipientCount: recipients.length };
};

module.exports = {
  sendOtpMail,
  sendTimetableAnnouncementMail,
  sendTimetableTemplateMail,
  sendCustomHtmlMail,
};
