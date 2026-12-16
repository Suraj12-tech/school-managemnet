package com.schoolenterprise.parent.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public class ParentPortalDto {

    @Getter @Setter
    public static class ProfileResponse {
        private Long userId;
        private Long guardianId;
        private String fullName;
        private String relationType;
        private String email;
        private String phone;
        private String address;
        private String occupation;
        private String schoolName;
        private String academicYearName;
        private List<ChildSummary> children;
    }

    @Getter @Setter
    public static class ChildSummary {
        private Long studentId;
        private String admissionNumber;
        private String fullName;
        private String firstName;
        private String lastName;
        private LocalDate dateOfBirth;
        private String gender;
        private Long classId;
        private String className;
        private Long sectionId;
        private String sectionName;
        private Long academicYearId;
        private String academicYearName;
        private String classTeacherName;
        private String classTeacherEmail;
        private String status;
    }

    @Getter @Setter
    public static class ChildOverviewResponse {
        private ChildSummary child;
        private String todayAttendanceStatus;
        private double attendancePercentage;
        private int presentDays;
        private int absentDays;
        private int lateDays;
        private double academicAverage;
        private int publishedAssessmentsCount;
        private BigDecimal outstandingFees;
        private int unpaidInvoicesCount;
        private int pendingLeaveRequestsCount;
        private List<AlertItem> alerts;
        private List<TimetableSlotView> todaySchedule;
        private List<PublishedAssessmentView> upcomingOrRecentExams;
        private List<AnnouncementView> announcements;
    }

    @Getter @Setter
    public static class AlertItem {
        private String id;
        private String type; // ATTENDANCE, FEE, EXAM, PTM, NOTICE
        private String severity; // DANGER, WARNING, INFO, SUCCESS
        private String title;
        private String subtitle;
        private String actionRoute;
        private String actionLabel;
    }

    @Getter @Setter
    public static class TimetableSlotView {
        private Long id;
        private String dayOfWeek;
        private Integer periodNumber;
        private String periodName;
        private String startTime;
        private String endTime;
        private Long subjectId;
        private String subjectName;
        private String subjectCode;
        private Long staffId;
        private String teacherName;
        private String room;
    }

    @Getter @Setter
    public static class AttendanceOverviewResponse {
        private double attendancePercentage;
        private int totalMarkedDays;
        private int presentDays;
        private int absentDays;
        private int lateDays;
        private List<AttendanceDayView> records;
        private List<LeaveRequestView> leaveRequests;
    }

    @Getter @Setter
    public static class AttendanceDayView {
        private Long id;
        private LocalDate date;
        private String status;
        private String markedBy;
    }

    @Getter @Setter
    public static class LeaveRequestCreate {
        @NotBlank
        private String leaveType; // SICK, CASUAL, ATTENDANCE_CORRECTION
        @NotNull
        private LocalDate startDate;
        @NotNull
        private LocalDate endDate;
        @NotBlank
        private String reason;
    }

    @Getter @Setter
    public static class LeaveRequestView {
        private Long id;
        private Long studentId;
        private String studentName;
        private String leaveType;
        private LocalDate startDate;
        private LocalDate endDate;
        private String reason;
        private String status;
        private String teacherRemarks;
        private LocalDateTime createdAt;
    }

    @Getter @Setter
    public static class AcademicsOverviewResponse {
        private double overallPercentage;
        private List<SubjectView> subjects;
        private List<PublishedAssessmentView> assessments;
    }

    @Getter @Setter
    public static class SubjectView {
        private Long subjectId;
        private String name;
        private String code;
        private String description;
        private String teacherName;
    }

    @Getter @Setter
    public static class PublishedAssessmentView {
        private Long id;
        private String title;
        private String subjectName;
        private String subjectCode;
        private LocalDate assessmentDate;
        private BigDecimal maxMarks;
        private BigDecimal marksObtained;
        private double percentage;
        private String grade;
        private String status;
        private String remarks;
    }

    @Getter @Setter
    public static class FeeOverviewResponse {
        private BigDecimal totalDue;
        private BigDecimal totalPaid;
        private BigDecimal concessionAmount;
        private BigDecimal outstanding;
        private String accountStatus;
        private String academicYear;
        private List<BreakdownItem> breakdown;
        private List<InvoiceDetailView> invoices;
        private List<PaymentReceiptView> payments;
        private List<ConcessionView> concessions;
    }

    @Getter @Setter
    public static class BreakdownItem {
        private String feeHead;
        private BigDecimal due;
        private BigDecimal paid;
        private BigDecimal outstanding;
    }

    @Getter @Setter
    public static class InvoiceLineItemView {
        private Long id;
        private String feeHeadName;
        private BigDecimal amount;
    }

    @Getter @Setter
    public static class InvoiceDetailView {
        private Long id;
        private String invoiceNumber;
        private String feeStructureName;
        private LocalDate issueDate;
        private LocalDate dueDate;
        private BigDecimal totalAmount;
        private BigDecimal paidAmount;
        private BigDecimal outstanding;
        private String status;
        private List<InvoiceLineItemView> items;
    }

    @Getter @Setter
    public static class PaymentReceiptView {
        private Long paymentId;
        private Long invoiceId;
        private LocalDate paidOn;
        private String receiptNumber;
        private BigDecimal amount;
        private String method;
        private String referenceNo;
        private String status;
    }

    @Getter @Setter
    public static class ConcessionView {
        private Long id;
        private BigDecimal amount;
        private String reason;
    }

    @Getter @Setter
    public static class PayInvoiceRequest {
        @NotNull
        @DecimalMin("0.01")
        private BigDecimal amount;
        @NotBlank
        private String method; // UPI, CARD, NETBANKING
        private String referenceNo;
    }

    @Getter @Setter
    public static class PtmOverviewResponse {
        private List<TeacherOption> teachers;
        private List<PtmBookingView> bookings;
        private List<CalendarEventView> calendarEvents;
        private List<AnnouncementView> announcements;
    }

    @Getter @Setter
    public static class TeacherOption {
        private Long staffId;
        private String fullName;
        private String designation;
        private String email;
        private String roleLabel;
    }

    @Getter @Setter
    public static class PtmBookingCreate {
        @NotNull
        private Long staffId;
        @NotNull
        private LocalDate slotDate;
        @NotBlank
        private String timeSlot;
        @NotBlank
        private String mode; // IN_PERSON, VIDEO_CALL
        private String topic;
    }

    @Getter @Setter
    public static class PtmBookingView {
        private Long id;
        private Long studentId;
        private String studentName;
        private Long staffId;
        private String teacherName;
        private LocalDate slotDate;
        private String timeSlot;
        private String mode;
        private String topic;
        private String status;
        private LocalDateTime createdAt;
    }

    @Getter @Setter
    public static class CalendarEventView {
        private Long id;
        private String title;
        private String eventType;
        private LocalDate startDate;
        private LocalDate endDate;
        private String description;
    }

    @Getter @Setter
    public static class AnnouncementView {
        private Long id;
        private Long classId;
        private String title;
        private String message;
        private String category;
        private String publishedBy;
        private LocalDateTime publishedAt;
    }

    @Getter @Setter
    public static class GatePassCreate {
        @NotNull
        private LocalDate pickupDate;
        @NotBlank
        private String pickupTime;
        @NotBlank
        private String pickupPersonName;
        @NotBlank
        private String pickupPersonRelation;
        @NotBlank
        private String reason;
    }

    @Getter @Setter
    public static class GatePassView {
        private Long id;
        private Long studentId;
        private String studentName;
        private LocalDate pickupDate;
        private String pickupTime;
        private String pickupPersonName;
        private String pickupPersonRelation;
        private String reason;
        private String verificationCode;
        private String status;
        private LocalDateTime createdAt;
    }

    @Getter @Setter
    public static class StudentProfileBundle {
        private ChildSummary student;
        private List<GuardianContactView> guardians;
        private List<DocumentView> documents;
        private List<GatePassView> gatePasses;
    }

    @Getter @Setter
    public static class GuardianContactView {
        private Long id;
        private String fullName;
        private String relationType;
        private String phone;
        private String email;
        private String address;
        private String occupation;
        private boolean primaryGuardian;
        private boolean emergencyContact;
    }

    @Getter @Setter
    public static class DocumentView {
        private Long id;
        private String documentType;
        private String fileName;
        private String fileUrl;
        private LocalDateTime uploadedAt;
    }
}
