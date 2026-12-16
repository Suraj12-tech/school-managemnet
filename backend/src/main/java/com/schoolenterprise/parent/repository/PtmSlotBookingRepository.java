package com.schoolenterprise.parent.repository;

import com.schoolenterprise.parent.entity.PtmSlotBooking;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PtmSlotBookingRepository extends JpaRepository<PtmSlotBooking, Long> {
    List<PtmSlotBooking> findByStudentIdOrderBySlotDateAsc(Long studentId);
    List<PtmSlotBooking> findByGuardianIdOrderBySlotDateAsc(Long guardianId);
}
