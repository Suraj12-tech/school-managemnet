export interface ParentProfile {
  userId: number;
  guardianId: number;
  fullName: string;
  relationType: string;
  email: string;
  phone: string;
  address: string;
  occupation: string;
  schoolName: string;
  academicYearName: string;
  children: ChildSummary[];
}

export interface ChildSummary {
  studentId: number;
  admissionNumber: string;
  fullName: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  classId: number;
  className: string;
  sectionId: number;
  sectionName: string;
  academicYearId: number;
  academicYearName: string;
  classTeacherName: string;
  classTeacherEmail: string;
  status: string;
}

export interface AlertItem {
  id: string;
  type: 'ATTENDANCE' | 'FEE' | 'EXAM' | 'PTM' | 'NOTICE';
  severity: 'DANGER' | 'WARNING' | 'INFO' | 'SUCCESS';
  title: string;
  subtitle: string;
  actionRoute: string;
  actionLabel: string;
}

export interface TimetableSlot {
  id: number;
  dayOfWeek: string;
  periodNumber: number;
  periodName: string;
  startTime: string;
  endTime: string;
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  staffId: number;
  teacherName: string;
  room: string;
}

export interface PublishedAssessment {
  id: number;
  title: string;
  subjectName: string;
  subjectCode: string;
  assessmentDate: string;
  maxMarks: number;
  marksObtained: number;
  percentage: number;
  grade: string;
  status: string;
  remarks: string;
}

export interface AnnouncementItem {
  id: number;
  classId: number | null;
  title: string;
  message: string;
  category: string;
  publishedBy: string;
  publishedAt: string;
}

export interface ChildOverview {
  child: ChildSummary;
  todayAttendanceStatus: string;
  attendancePercentage: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  academicAverage: number;
  publishedAssessmentsCount: number;
  outstandingFees: number;
  unpaidInvoicesCount: number;
  pendingLeaveRequestsCount: number;
  alerts: AlertItem[];
  todaySchedule: TimetableSlot[];
  upcomingOrRecentExams: PublishedAssessment[];
  announcements: AnnouncementItem[];
}

export interface AttendanceDay {
  id: number;
  date: string;
  status: string;
  markedBy: string;
}

export interface LeaveRequestItem {
  id: number;
  studentId: number;
  studentName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  teacherRemarks?: string;
  createdAt: string;
}

export interface AttendanceOverview {
  attendancePercentage: number;
  totalMarkedDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  records: AttendanceDay[];
  leaveRequests: LeaveRequestItem[];
}

export interface SubjectItem {
  subjectId: number;
  name: string;
  code: string;
  description: string;
  teacherName: string;
}

export interface AcademicsOverview {
  overallPercentage: number;
  subjects: SubjectItem[];
  assessments: PublishedAssessment[];
}

export interface FeeBreakdownItem {
  feeHead: string;
  due: number;
  paid: number;
  outstanding: number;
}

export interface InvoiceLineItem {
  id: number;
  feeHeadName: string;
  amount: number;
}

export interface InvoiceDetail {
  id: number;
  invoiceNumber: string;
  feeStructureName: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstanding: number;
  status: string;
  items: InvoiceLineItem[];
}

export interface PaymentReceipt {
  paymentId: number;
  invoiceId: number;
  paidOn: string;
  receiptNumber: string;
  amount: number;
  method: string;
  referenceNo: string;
  status: string;
}

export interface ConcessionItem {
  id: number;
  amount: number;
  reason: string;
}

export interface FeeOverview {
  totalDue: number;
  totalPaid: number;
  concessionAmount: number;
  outstanding: number;
  accountStatus: string;
  academicYear: string;
  breakdown: FeeBreakdownItem[];
  invoices: InvoiceDetail[];
  payments: PaymentReceipt[];
  concessions: ConcessionItem[];
}

export interface TeacherOption {
  staffId: number;
  fullName: string;
  designation: string;
  email: string;
  roleLabel: string;
}

export interface PtmBooking {
  id: number;
  studentId: number;
  studentName: string;
  staffId: number;
  teacherName: string;
  slotDate: string;
  timeSlot: string;
  mode: string;
  topic: string;
  status: string;
  createdAt: string;
}

export interface CalendarEventItem {
  id: number;
  title: string;
  eventType: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface PtmOverview {
  teachers: TeacherOption[];
  bookings: PtmBooking[];
  calendarEvents: CalendarEventItem[];
  announcements: AnnouncementItem[];
}

export interface GatePassItem {
  id: number;
  studentId: number;
  studentName: string;
  pickupDate: string;
  pickupTime: string;
  pickupPersonName: string;
  pickupPersonRelation: string;
  reason: string;
  verificationCode: string;
  status: string;
  createdAt: string;
}

export interface GuardianContact {
  id: number;
  fullName: string;
  relationType: string;
  phone: string;
  email: string;
  address: string;
  occupation: string;
  primaryGuardian: boolean;
  emergencyContact: boolean;
}

export interface StudentDoc {
  id: number;
  documentType: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
}

export interface StudentProfileBundle {
  student: ChildSummary;
  guardians: GuardianContact[];
  documents: StudentDoc[];
  gatePasses: GatePassItem[];
}
