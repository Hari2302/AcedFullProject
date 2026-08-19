import { useEffect, useState } from "react";
import TeacherPayments from "../../components/teacher/TeacherPayments";
import { getTeachers } from "../../services/teacherService";

export default function PayrollHome() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => { getTeachers().then(data => setTeachers(data.filter(t => Boolean(t?.IsActive ?? t?.isActive)))).catch(err => setError(err.message || "Could not load teachers.")).finally(() => setLoading(false)); }, []);
  return <div className="p-4 sm:p-6 admin-page-enter"><div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">Finance & operations</p><h1 className="admin-title mt-1 text-2xl font-bold text-emerald-950">Payroll Centre</h1><p className="mt-1 text-sm text-slate-500">Manage and track teacher salary payouts in one place.</p></div><span className="inline-flex w-fit rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">RazorpayX secure payouts</span></div>{error ? <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}{loading ? <p className="text-sm text-slate-500">Loading payroll data…</p> : <TeacherPayments teachers={teachers} />}</div>;
}
