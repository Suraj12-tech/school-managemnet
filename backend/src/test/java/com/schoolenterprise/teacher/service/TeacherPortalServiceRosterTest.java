package com.schoolenterprise.teacher.service;

import com.schoolenterprise.academics.entity.Section;
import com.schoolenterprise.academics.repository.SchoolClassRepository;
import com.schoolenterprise.academics.repository.SectionRepository;
import com.schoolenterprise.academics.repository.SubjectRepository;
import com.schoolenterprise.academics.repository.TimetableEntryRepository;
import com.schoolenterprise.common.exception.AppException;
import com.schoolenterprise.common.security.AppUserDetails;
import com.schoolenterprise.common.security.PermissionService;
import com.schoolenterprise.common.security.TeacherScope;
import com.schoolenterprise.common.security.TeacherScopeResolver;
import com.schoolenterprise.identity.repository.AppUserRepository;
import com.schoolenterprise.school.repository.AcademicYearRepository;
import com.schoolenterprise.staff.repository.StaffRepository;
import com.schoolenterprise.staff.repository.TeacherAssignmentRepository;
import com.schoolenterprise.student.entity.Student;
import com.schoolenterprise.student.repository.EnrollmentRepository;
import com.schoolenterprise.student.repository.StudentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TeacherPortalServiceRosterTest {
    @Mock private PermissionService permissionService;
    @Mock private TeacherScopeResolver teacherScopeResolver;
    @Mock private AppUserRepository userRepository;
    @Mock private StaffRepository staffRepository;
    @Mock private TeacherAssignmentRepository assignmentRepository;
    @Mock private SchoolClassRepository classRepository;
    @Mock private SectionRepository sectionRepository;
    @Mock private SubjectRepository subjectRepository;
    @Mock private AcademicYearRepository academicYearRepository;
    @Mock private EnrollmentRepository enrollmentRepository;
    @Mock private StudentRepository studentRepository;
    @Mock private TimetableEntryRepository timetableEntryRepository;
    @InjectMocks private TeacherPortalService teacherPortalService;

    private final AppUserDetails principal =
            new AppUserDetails(40L, "teacher", "", true, Set.of("CLASS_TEACHER"), Set.of(), List.of());

    @BeforeEach
    void setUpTeacher() {
        when(permissionService.currentUser()).thenReturn(principal);
        when(permissionService.isTeacher(principal)).thenReturn(true);
    }

    @Test
    void rosterUsesActiveEnrollmentQueryAndDoesNotDependOnCurrentSection() {
        when(teacherScopeResolver.resolve(principal))
                .thenReturn(new TeacherScope(4L, Set.of(8L), Set.of(3L), Set.of(12L),
                        Set.of(), Set.of(2026L)));
        Section section = new Section();
        section.setId(12L);
        section.setAcademicYearId(2026L);
        when(sectionRepository.findById(12L)).thenReturn(Optional.of(section));

        Student enrolledStudent = new Student();
        enrolledStudent.setAdmissionNumber("ADM-1");
        enrolledStudent.setFirstName("Kartik");
        enrolledStudent.setLastName("Student");
        enrolledStudent.setCurrentSectionId(null);
        when(enrollmentRepository.findActiveEnrolledStudentsBySectionIdAndAcademicYearId(12L, 2026L))
                .thenReturn(List.of(enrolledStudent));

        var roster = teacherPortalService.students(12L);

        assertEquals(1, roster.size());
        assertEquals("ADM-1", roster.get(0).studentIdentifier());
        assertEquals("Kartik Student", roster.get(0).fullName());
        verify(studentRepository, never()).findByCurrentSectionIdIn(org.mockito.ArgumentMatchers.anyCollection());
    }

    @Test
    void rosterRejectsSectionsOutsideTeacherScope() {
        when(teacherScopeResolver.resolve(principal))
                .thenReturn(new TeacherScope(4L, Set.of(), Set.of(), Set.of(), Set.of(), Set.of()));

        assertThrows(AppException.class, () -> teacherPortalService.students(12L));

        verify(sectionRepository, never()).findById(12L);
        verify(enrollmentRepository, never())
                .findActiveEnrolledStudentsBySectionIdAndAcademicYearId(12L, 2026L);
    }
}
