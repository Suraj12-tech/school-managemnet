package com.schoolenterprise.parent.repository;

import com.schoolenterprise.parent.entity.SchoolAnnouncement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SchoolAnnouncementRepository extends JpaRepository<SchoolAnnouncement, Long> {
    List<SchoolAnnouncement> findBySchoolIdOrderByPublishedAtDesc(Long schoolId);
}
