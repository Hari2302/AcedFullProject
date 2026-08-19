import { apiRequest } from "./api";
export const getTeacherPaymentOverview = (period) => apiRequest(`/api/teacher-payments/overview?period=${encodeURIComponent(period)}`);
export const getTeacherPayouts = (period) => apiRequest(`/api/teacher-payments/payouts?period=${encodeURIComponent(period)}`);
export const createTeacherPayout = (payload) => apiRequest("/api/teacher-payments/payouts", { method: "POST", body: JSON.stringify(payload) });

export const syncTeacherPayout = (id) => apiRequest(`/api/teacher-payments/payouts/${id}/sync`, { method: "POST" });

