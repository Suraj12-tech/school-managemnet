ALTER TABLE guardian ADD COLUMN user_id BIGINT NULL;

CREATE TABLE leave_request (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    guardian_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    leave_type VARCHAR(40) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    teacher_remarks VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lr_guardian FOREIGN KEY (guardian_id) REFERENCES guardian(id),
    CONSTRAINT fk_lr_student FOREIGN KEY (student_id) REFERENCES student(id)
);

CREATE TABLE ptm_slot_booking (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    guardian_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    staff_id BIGINT NOT NULL,
    slot_date DATE NOT NULL,
    time_slot VARCHAR(60) NOT NULL,
    mode VARCHAR(30) NOT NULL DEFAULT 'IN_PERSON',
    topic VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ptm_guardian FOREIGN KEY (guardian_id) REFERENCES guardian(id),
    CONSTRAINT fk_ptm_student FOREIGN KEY (student_id) REFERENCES student(id),
    CONSTRAINT fk_ptm_staff FOREIGN KEY (staff_id) REFERENCES staff(id)
);

CREATE TABLE gate_pass_request (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    guardian_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    pickup_date DATE NOT NULL,
    pickup_time VARCHAR(20) NOT NULL,
    pickup_person_name VARCHAR(120) NOT NULL,
    pickup_person_relation VARCHAR(60) NOT NULL,
    reason VARCHAR(255) NOT NULL,
    verification_code VARCHAR(12) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_gp_guardian FOREIGN KEY (guardian_id) REFERENCES guardian(id),
    CONSTRAINT fk_gp_student FOREIGN KEY (student_id) REFERENCES student(id)
);

CREATE TABLE school_announcement (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    school_id BIGINT NOT NULL,
    class_id BIGINT NULL,
    title VARCHAR(180) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'GENERAL',
    published_by VARCHAR(120) NOT NULL,
    published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ann_school FOREIGN KEY (school_id) REFERENCES school(id)
);
