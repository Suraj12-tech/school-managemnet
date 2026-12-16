package com.schoolenterprise.parent.controller;

import com.schoolenterprise.common.api.ApiResponse;
import com.schoolenterprise.parent.dto.ParentPortalDto.*;
import com.schoolenterprise.parent.service.ParentPortalService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/parent")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PARENT')")
public class ParentPortalController {

    private final ParentPortalService parentPortalService;

    @GetMapping("/profile")
    public ApiResponse<ProfileResponse> profile() {
        return ApiResponse.ok(parentPortalService.profile());
    }

    @GetMapping("/children")
    public ApiResponse<List<ChildSummary>> children() {
        return ApiResponse.ok(parentPortalService.children());
    }

    @GetMapping("/children/{studentId}/overview")
    public ApiResponse<ChildOverviewResponse> overview(@PathVariable Long studentId) {
        return ApiResponse.ok(parentPortalService.childOverview(studentId));
    }

    @GetMapping("/children/{studentId}/timetable")
    public ApiResponse<List<TimetableSlotView>> timetable(@PathVariable Long studentId) {
        return ApiResponse.ok(parentPortalService.timetable(studentId));
    }

    @GetMapping("/children/{studentId}/attendance")
    public ApiResponse<AttendanceOverviewResponse> attendance(@PathVariable Long studentId) {
        return ApiResponse.ok(parentPortalService.attendance(studentId));
    }

    @PostMapping("/children/{studentId}/leave-requests")
    public ApiResponse<LeaveRequestView> submitLeave(
            @PathVariable Long studentId,
            @Valid @RequestBody LeaveRequestCreate request) {
        return ApiResponse.ok(parentPortalService.createLeaveRequest(studentId, request));
    }

    @GetMapping("/children/{studentId}/academics")
    public ApiResponse<AcademicsOverviewResponse> academics(@PathVariable Long studentId) {
        return ApiResponse.ok(parentPortalService.academics(studentId));
    }

    @GetMapping("/children/{studentId}/fees")
    public ApiResponse<FeeOverviewResponse> fees(@PathVariable Long studentId) {
        return ApiResponse.ok(parentPortalService.fees(studentId));
    }

    @PostMapping("/invoices/{invoiceId}/pay")
    public ApiResponse<PaymentReceiptView> payInvoice(
            @PathVariable Long invoiceId,
            @Valid @RequestBody PayInvoiceRequest request) {
        return ApiResponse.ok("Payment recorded successfully", parentPortalService.payInvoice(invoiceId, request));
    }

    @GetMapping("/children/{studentId}/ptm")
    public ApiResponse<PtmOverviewResponse> ptm(@PathVariable Long studentId) {
        return ApiResponse.ok(parentPortalService.ptmAndNotices(studentId));
    }

    @PostMapping("/children/{studentId}/ptm")
    public ApiResponse<PtmBookingView> bookPtm(
            @PathVariable Long studentId,
            @Valid @RequestBody PtmBookingCreate request) {
        return ApiResponse.ok("PTM slot confirmed", parentPortalService.bookPtm(studentId, request));
    }

    @DeleteMapping("/ptm/{bookingId}")
    public ApiResponse<PtmBookingView> cancelPtm(@PathVariable Long bookingId) {
        return ApiResponse.ok("PTM booking cancelled", parentPortalService.cancelPtm(bookingId));
    }

    @GetMapping("/children/{studentId}/profile-bundle")
    public ApiResponse<StudentProfileBundle> profileBundle(@PathVariable Long studentId) {
        return ApiResponse.ok(parentPortalService.studentProfileBundle(studentId));
    }

    @PostMapping("/children/{studentId}/gate-passes")
    public ApiResponse<GatePassView> createGatePass(
            @PathVariable Long studentId,
            @Valid @RequestBody GatePassCreate request) {
        return ApiResponse.ok("Gate pass issued", parentPortalService.createGatePass(studentId, request));
    }

    @DeleteMapping("/gate-passes/{passId}")
    public ApiResponse<GatePassView> cancelGatePass(@PathVariable Long passId) {
        return ApiResponse.ok("Gate pass cancelled", parentPortalService.cancelGatePass(passId));
    }
}
