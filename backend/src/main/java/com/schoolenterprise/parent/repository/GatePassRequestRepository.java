package com.schoolenterprise.parent.repository;

import com.schoolenterprise.parent.entity.GatePassRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GatePassRequestRepository extends JpaRepository<GatePassRequest, Long> {
    List<GatePassRequest> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    List<GatePassRequest> findByGuardianIdOrderByCreatedAtDesc(Long guardianId);
}
