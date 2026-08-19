const { pool, poolConnect } = require("../../config/db");
const { randomUUID, createHmac, timingSafeEqual } = require("crypto");
const periodPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const currentPeriod = () => new Date().toISOString().slice(0, 7);
const error = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const periodOf = (value) => { const period = String(value || currentPeriod()); if (!periodPattern.test(period)) throw error(400, "Period must use YYYY-MM format."); return period; };
const razorpay = async (path, body, idempotencyKey = null, method = "POST") => {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim(), keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keyId || !keySecret || !process.env.RAZORPAYX_ACCOUNT_NUMBER) throw error(503, "Payments are not configured. Add RazorpayX credentials on the server.");
  const response = await fetch(`https://api.razorpay.com/v1${path}`, { method, headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`, "Content-Type": "application/json", ...(idempotencyKey ? { "X-Payout-Idempotency": idempotencyKey } : {}) }, body: method === "GET" ? undefined : JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw error(502, data?.error?.description || "RazorpayX could not process this payout.");
  return data;
};
exports.list = async (period) => { await poolConnect; const request = pool.request(); let query = "SELECT p.Id, p.TeacherId, t.TeacherName, t.Subject, p.Period, p.Amount, p.Status, p.PaymentMethod, p.BankAccountLast4, p.PayoutId, p.FailureReason, p.CreatedBy, p.CreatedDate, p.ProcessedAt FROM TeacherPayment p INNER JOIN Teacher t ON t.Id = p.TeacherId"; if (period) { query += " WHERE p.Period = @period"; request.input("period", periodOf(period)); } query += " ORDER BY p.CreatedDate DESC"; return (await request.query(query)).recordset; };
exports.getOverview = async (period) => { await poolConnect; const selected = periodOf(period); const result = await pool.request().input("period", selected).query("SELECT COUNT(t.Id) AS TotalTeachers, COALESCE(SUM(CAST(t.Salary AS DECIMAL(12,2))), 0) AS TotalPayroll, COALESCE(SUM(CASE WHEN p.Status IN ('processed', 'processing') THEN 1 ELSE 0 END), 0) AS PaidTeachers, COALESCE(SUM(CASE WHEN p.Status IN ('processed', 'processing') THEN p.Amount ELSE 0 END), 0) AS PaidAmount, COALESCE(SUM(CASE WHEN p.Status = 'failed' THEN 1 ELSE 0 END), 0) AS FailedPayments FROM Teacher t LEFT JOIN TeacherPayment p ON p.TeacherId = t.Id AND p.Period = @period WHERE t.IsActive = 1"); return { period: selected, ...(result.recordset[0] || {}) }; };
exports.createPayout = async ({ teacherId, amount, period, accountNumber, ifsc, mode = "NEFT", createdBy }) => {
  const teacher = Number(teacherId), value = Number(amount), selected = periodOf(period), account = String(accountNumber || "").replace(/\s/g, ""), bankIfsc = String(ifsc || "").trim().toUpperCase(), paymentMode = String(mode).toUpperCase();
  if (!Number.isInteger(teacher) || teacher < 1) throw error(400, "A valid teacher is required."); if (!Number.isFinite(value) || value <= 0) throw error(400, "Enter a valid payout amount."); if (!/^\d{9,18}$/.test(account)) throw error(400, "Enter a valid bank account number."); if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankIfsc)) throw error(400, "Enter a valid IFSC code."); if (!["NEFT", "IMPS", "RTGS"].includes(paymentMode)) throw error(400, "Unsupported payout mode.");
  await poolConnect; const teacherRow = (await pool.request().input("id", teacher).query("SELECT Id, TeacherName, Email, PhoneNumber FROM Teacher WHERE Id = @id AND IsActive = 1")).recordset[0]; if (!teacherRow) throw error(404, "Active teacher not found.");
  const existing = (await pool.request().input("teacher", teacher).input("period", selected).query("SELECT TOP 1 * FROM TeacherPayment WHERE TeacherId = @teacher AND Period = @period")).recordset[0]; if (existing && ["processed", "processing"].includes(String(existing.Status).toLowerCase())) throw error(409, "A payout for this teacher and period already exists.");
  const idempotencyKey = existing?.IdempotencyKey || randomUUID();
  let paymentId = existing?.Id; if (paymentId) await pool.request().input("id", paymentId).input("amount", value).input("method", paymentMode).input("last4", account.slice(-4)).input("actor", createdBy).input("key", idempotencyKey).query("UPDATE TeacherPayment SET IdempotencyKey=@key, Amount=@amount, PaymentMethod=@method, BankAccountLast4=@last4, Status='processing', FailureReason=NULL, CreatedBy=@actor, CreatedDate=GETDATE(), ProcessedAt=NULL WHERE Id=@id"); else paymentId = (await pool.request().input("teacher", teacher).input("period", selected).input("amount", value).input("method", paymentMode).input("last4", account.slice(-4)).input("actor", createdBy).input("key", idempotencyKey).query("INSERT INTO TeacherPayment (TeacherId,Period,Amount,Status,PaymentMethod,BankAccountLast4,CreatedBy,IdempotencyKey) VALUES (@teacher,@period,@amount,'processing',@method,@last4,@actor,@key); SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id")).recordset[0].Id;
  try { const contact = await razorpay("/contacts", { name: teacherRow.TeacherName, type: "employee", reference_id: `teacher_${teacher}`, contact: teacherRow.PhoneNumber || undefined, email: teacherRow.Email || undefined }); const fund = await razorpay("/fund_accounts", { contact_id: contact.id, account_type: "bank_account", bank_account: { name: teacherRow.TeacherName, ifsc: bankIfsc, account_number: account } }); const payout = await razorpay("/payouts", { account_number: process.env.RAZORPAYX_ACCOUNT_NUMBER, fund_account_id: fund.id, amount: Math.round(value * 100), currency: "INR", mode: paymentMode, purpose: "salary", queue_if_low_balance: true, reference_id: `teacher-payment-${paymentId}`, narration: `Salary ${selected}` }, idempotencyKey); const status = payout.status || "processing"; await pool.request().input("id", paymentId).input("payout", payout.id).input("status", status).query("UPDATE TeacherPayment SET PayoutId=@payout, Status=@status, ProcessedAt=CASE WHEN @status='processed' THEN GETDATE() ELSE NULL END WHERE Id=@id"); if (String(status).toLowerCase() === "processed") await pool.request().input("id", teacher).query("UPDATE Teacher SET IsSalaryCredited=1, ModifiedDate=GETDATE() WHERE Id=@id"); return { id: paymentId, teacherId: teacher, period: selected, amount: value, status, payoutId: payout.id }; } catch (err) { await pool.request().input("id", paymentId).input("reason", String(err.message).slice(0, 1000)).query("UPDATE TeacherPayment SET Status='failed', FailureReason=@reason WHERE Id=@id"); throw err; }
};

exports.handleWebhook = async (signature, rawBody, payload) => {
  const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || "");
  if (!secret || !signature || !rawBody) throw error(401, "Invalid payout webhook.");
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  if (expected.length !== String(signature).length || !timingSafeEqual(Buffer.from(expected), Buffer.from(String(signature)))) throw error(401, "Invalid payout webhook signature.");
  const payout = payload?.payload?.payout?.entity;
  if (!payout?.id || !payout?.status) return;
  await poolConnect;
  await pool.request().input("payout", payout.id).input("status", payout.status).query("UPDATE TeacherPayment SET Status=@status, ProcessedAt=CASE WHEN @status='processed' THEN GETDATE() ELSE ProcessedAt END WHERE PayoutId=@payout");
  if (String(payout.status).toLowerCase() === "processed") await pool.request().input("payout", payout.id).query("UPDATE Teacher SET IsSalaryCredited=1, ModifiedDate=GETDATE() WHERE Id=(SELECT TeacherId FROM TeacherPayment WHERE PayoutId=@payout)");
};
exports.syncPayout = async (paymentId) => {
  const id = Number(paymentId);
  if (!Number.isInteger(id) || id < 1) throw error(400, "Invalid payment id.");
  await poolConnect;
  const payment = (await pool.request().input("id", id).query("SELECT Id, TeacherId, PayoutId FROM TeacherPayment WHERE Id=@id")).recordset[0];
  if (!payment) throw error(404, "Payment record not found.");
  if (!payment.PayoutId) throw error(409, "This payment has no Razorpay payout id yet.");
  const payout = await razorpay(`/payouts/${payment.PayoutId}`, null, null, "GET");
  const status = payout.status || "processing";
  await pool.request().input("id", id).input("status", status).query("UPDATE TeacherPayment SET Status=@status, ProcessedAt=CASE WHEN @status='processed' THEN GETDATE() ELSE ProcessedAt END WHERE Id=@id");
  if (String(status).toLowerCase() === "processed") await pool.request().input("teacher", payment.TeacherId).query("UPDATE Teacher SET IsSalaryCredited=1, ModifiedDate=GETDATE() WHERE Id=@teacher");
  return { id, status };
};
