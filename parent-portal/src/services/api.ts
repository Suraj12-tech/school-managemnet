import type {
  AcademicsOverview,
  AttendanceOverview,
  ChildOverview,
  ChildSummary,
  FeeOverview,
  GatePassItem,
  LeaveRequestItem,
  ParentProfile,
  PaymentReceipt,
  PtmBooking,
  PtmOverview,
  StudentProfileBundle,
  TimetableSlot,
} from '../types/parent';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';
const TOKEN_KEY = 'school_parent_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let payload: { success?: boolean; message?: string; data?: T } = {};
  try {
    payload = await res.json();
  } catch {
    // Non-JSON response
  }

  if (!res.ok || payload.success === false) {
    throw new Error(payload.message || `Request failed (${res.status})`);
  }
  return payload.data as T;
}

export interface LoginResult {
  token: string;
  userId: number;
  username: string;
  fullName: string;
  email: string;
  roles: string[];
}

export async function loginParent(username: string, password: string): Promise<LoginResult> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const payload = await res.json();
  if (!res.ok || payload.success === false) {
    throw new Error(payload.message || 'Invalid credentials');
  }
  const data = payload.data as LoginResult;
  if (!data.roles?.includes('PARENT')) {
    throw new Error('This account does not have Parent Portal access. Please log in with a Guardian/Parent account.');
  }
  setStoredToken(data.token);
  return data;
}

export async function logoutParent(): Promise<void> {
  try {
    await request<void>('/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout errors
  } finally {
    setStoredToken(null);
  }
}

export const getParentProfile = () => request<ParentProfile>('/parent/profile');
export const getChildren = () => request<ChildSummary[]>('/parent/children');
export const getChildOverview = (studentId: number) =>
  request<ChildOverview>(`/parent/children/${studentId}/overview`);
export const getChildTimetable = (studentId: number) =>
  request<TimetableSlot[]>(`/parent/children/${studentId}/timetable`);
export const getChildAttendance = (studentId: number) =>
  request<AttendanceOverview>(`/parent/children/${studentId}/attendance`);
export const submitLeaveRequest = (
  studentId: number,
  body: { leaveType: string; startDate: string; endDate: string; reason: string }
) =>
  request<LeaveRequestItem>(`/parent/children/${studentId}/leave-requests`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const getChildAcademics = (studentId: number) =>
  request<AcademicsOverview>(`/parent/children/${studentId}/academics`);
export const getChildFees = (studentId: number) =>
  request<FeeOverview>(`/parent/children/${studentId}/fees`);
export const payStudentInvoice = (
  invoiceId: number,
  body: { amount: number; method: string; referenceNo?: string }
) =>
  request<PaymentReceipt>(`/parent/invoices/${invoiceId}/pay`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const getChildPtm = (studentId: number) =>
  request<PtmOverview>(`/parent/children/${studentId}/ptm`);
export const bookPtmSlot = (
  studentId: number,
  body: { staffId: number; slotDate: string; timeSlot: string; mode: string; topic: string }
) =>
  request<PtmBooking>(`/parent/children/${studentId}/ptm`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const cancelPtmSlot = (bookingId: number) =>
  request<PtmBooking>(`/parent/ptm/${bookingId}`, { method: 'DELETE' });
export const getStudentProfileBundle = (studentId: number) =>
  request<StudentProfileBundle>(`/parent/children/${studentId}/profile-bundle`);
export const createGatePass = (
  studentId: number,
  body: {
    pickupDate: string;
    pickupTime: string;
    pickupPersonName: string;
    pickupPersonRelation: string;
    reason: string;
  }
) =>
  request<GatePassItem>(`/parent/children/${studentId}/gate-passes`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const cancelGatePass = (passId: number) =>
  request<GatePassItem>(`/parent/gate-passes/${passId}`, { method: 'DELETE' });
