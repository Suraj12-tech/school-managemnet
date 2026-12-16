package com.schoolenterprise.parent.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Table(name = "gate_pass_request")
public class GatePassRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "guardian_id", nullable = false)
    private Long guardianId;

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "pickup_date", nullable = false)
    private LocalDate pickupDate;

    @Column(name = "pickup_time", nullable = false, length = 20)
    private String pickupTime;

    @Column(name = "pickup_person_name", nullable = false, length = 120)
    private String pickupPersonName;

    @Column(name = "pickup_person_relation", nullable = false, length = 60)
    private String pickupPersonRelation;

    @Column(nullable = false, length = 255)
    private String reason;

    @Column(name = "verification_code", nullable = false, length = 12)
    private String verificationCode;

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
