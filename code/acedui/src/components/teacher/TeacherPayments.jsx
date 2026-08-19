import { useEffect, useMemo, useState } from "react";
import { createTeacherPayout, getTeacherPaymentOverview, getTeacherPayouts, syncTeacherPayout } from "../../services/teacherPaymentService";

const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
const currentPeriod = () => new Date().toISOString().slice(0, 7);
const teacherId = (teacher) => teacher?.Id ?? teacher?.id;
const teacherName = (teacher) => teacher?.TeacherName ?? teacher?.teacherName ?? "Teacher";
const salary = (teacher) => Number(teacher?.Salary ?? teacher?.salary ?? 0);

export default function TeacherPayments({ teachers }) {
  const [period, setPeriod] = useState(currentPeriod());
  const [overview, setOverview] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ accountNumber: "", ifsc: "", mode: "NEFT" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const refresh = async () => {
    setLoading(true);
    try {
      const [summary, history] = await Promise.all([getTeacherPaymentOverview(period), getTeacherPayouts(period)]);
      setOverview(summary); setPayouts(history); setMessage("");
    } catch (err) { setMessage(err.message || "Could not load payment data."); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, [period]);
  const paidTeacherIds = useMemo(() => new Set(payouts.filter(p => ["processed", "processing"].includes(String(p.Status).toLowerCase())).map(p => String(p.TeacherId))), [payouts]);
  const openPayment = (teacher) => { setSelected(teacher); setForm({ accountNumber: "", ifsc: "", mode: "NEFT" }); setMessage(""); };
  const submit = async (event) => {
    event.preventDefault(); if (!selected) return; setSaving(true); setMessage("");
    try { await createTeacherPayout({ teacherId: teacherId(selected), amount: salary(selected), period, ...form }); setSelected(null); await refresh(); }
    catch (err) { setMessage(err.message || "Payout could not be started."); }
    finally { setSaving(false); }
  };
  const pending = Math.max(0, Number(overview?.TotalTeachers || 0) - Number(overview?.PaidTeachers || 0));
  const visibleTeachers = teachers.filter(teacher => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || teacherName(teacher).toLowerCase().includes(query) || String(teacher.Subject || teacher.subject || "").toLowerCase().includes(query);
    const paid = paidTeacherIds.has(String(teacherId(teacher)));
    const matchesStatus = statusFilter === "all" || (statusFilter === "pending" && !paid) || (statusFilter === "paid" && paid);
    return matchesSearch && matchesStatus;
  });
  const syncStatus = async (id) => { try { setMessage(""); await syncTeacherPayout(id); await refresh(); } catch (err) { setMessage(err.message || "Could not sync payout status."); } };
  const exportHistory = () => {
    const rows = [["Teacher", "Period", "Amount", "Status", "Mode", "Payout ID"], ...payouts.map(p => [p.TeacherName, p.Period, p.Amount, p.Status, p.PaymentMethod, p.PayoutId || ""])];
    const csv = rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `teacher-payroll-${period}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  return <section className="admin-card admin-card-animate mb-6 overflow-hidden p-4 sm:p-5" style={{ animationDelay: "120ms" }}>
    <div className="flex flex-col gap-4 border-b border-emerald-100 pb-4 lg:flex-row lg:items-center lg:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Monthly payroll</p><h2 className="admin-title mt-1 text-xl font-bold text-emerald-950">Salary command centre</h2><p className="mt-1 text-sm text-slate-500">Start secure payouts, retry failed items, and export the monthly audit trail.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={exportHistory} disabled={!payouts.length} className="admin-secondary-btn px-3 py-2 text-xs disabled:opacity-50">Export CSV</button><input aria-label="Payroll period" type="month" value={period} onChange={e => setPeriod(e.target.value)} className="admin-input w-40" /></div></div>
    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric label="Monthly payroll" value={money(overview?.TotalPayroll)} /><Metric label="Paid / processing" value={`${overview?.PaidTeachers || 0} teachers`} tone="emerald" /><Metric label="Remaining" value={`${pending} teachers`} tone="amber" /><Metric label="Needs attention" value={`${overview?.FailedPayments || 0} failed`} tone="rose" /></div>
    {message ? <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{message}</p> : null}
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_.8fr]"><div><div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-bold text-slate-800">Teacher payout queue</h3><span className="text-xs text-slate-500">{visibleTeachers.length} of {teachers.length} active teachers</span></div><div className="flex gap-2"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search teacher" className="admin-input w-40 py-2 text-xs" /><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="admin-input w-28 py-2 text-xs"><option value="all">All</option><option value="pending">Pending</option><option value="paid">Paid</option></select></div></div><div className="max-h-80 space-y-2 overflow-y-auto pr-1">{visibleTeachers.map(teacher => { const paid = paidTeacherIds.has(String(teacherId(teacher))); return <div key={teacherId(teacher)} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white p-3"><div className="min-w-0"><p className="truncate font-semibold text-slate-800">{teacherName(teacher)}</p><p className="mt-0.5 text-xs text-slate-500">{teacher.Subject || teacher.subject || "No subject"} · {money(salary(teacher))}</p></div><button type="button" disabled={paid || salary(teacher) <= 0} onClick={() => openPayment(teacher)} className={paid ? "rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700" : "admin-primary-btn px-3 py-2 text-xs disabled:opacity-50"}>{paid ? "Scheduled" : "Pay salary"}</button></div>; })}</div></div><div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"><h3 className="font-bold text-slate-800">Recent payouts</h3><div className="mt-3 space-y-2">{loading ? <p className="text-sm text-slate-500">Loading payments…</p> : payouts.slice(0, 5).map(item => <div key={item.Id} className="rounded-lg bg-white p-2.5 text-sm shadow-sm"><div className="flex justify-between gap-2"><span className="font-medium text-slate-700">{item.TeacherName}</span><span className="font-semibold text-slate-900">{money(item.Amount)}</span></div><div className="mt-1 flex items-center justify-between gap-2"><p className="text-xs capitalize text-slate-500">{item.Status} · {item.PaymentMethod}{item.BankAccountLast4 ? ` · •••• ${item.BankAccountLast4}` : ""}</p>{item.PayoutId && String(item.Status).toLowerCase() !== "processed" ? <button type="button" onClick={() => syncStatus(item.Id)} className="text-xs font-bold text-emerald-700 hover:text-emerald-900">Sync status</button> : null}</div></div>)}{!loading && !payouts.length ? <p className="text-sm text-slate-500">No payouts for this month yet.</p> : null}</div></div></div>
    {selected ? <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4"><form onSubmit={submit} className="admin-card w-full max-w-md rounded-2xl p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Bank payout</p><h3 className="admin-title mt-1 text-lg font-bold text-slate-800">Pay {teacherName(selected)}</h3><p className="mt-1 text-sm text-slate-500">{period} salary · <strong>{money(salary(selected))}</strong></p></div><button type="button" onClick={() => setSelected(null)} className="admin-action-icon-btn is-close" aria-label="Close">×</button></div><p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">Bank details are used only to create this RazorpayX payout and are never saved in the academy database.</p><div className="mt-4 space-y-3"><input required inputMode="numeric" autoComplete="off" placeholder="Teacher bank account number" value={form.accountNumber} onChange={e => setForm({ ...form, accountNumber: e.target.value })} className="admin-input w-full" /><input required autoCapitalize="characters" placeholder="IFSC code (e.g. HDFC0001234)" value={form.ifsc} onChange={e => setForm({ ...form, ifsc: e.target.value.toUpperCase() })} className="admin-input w-full" /><select value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })} className="admin-input w-full"><option>NEFT</option><option>IMPS</option><option>RTGS</option></select></div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setSelected(null)} disabled={saving} className="admin-secondary-btn">Cancel</button><button disabled={saving} className="admin-primary-btn">{saving ? "Starting payout…" : `Pay ${money(salary(selected))}`}</button></div></form></div> : null}
  </section>;
}
function Metric({ label, value, tone = "slate" }) { const colors = { slate: "border-slate-100 bg-slate-50", emerald: "border-emerald-100 bg-emerald-50", amber: "border-amber-100 bg-amber-50", rose: "border-rose-100 bg-rose-50" }; return <div className={`rounded-xl border p-3 ${colors[tone]}`}><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-slate-800">{value}</p></div>; }


