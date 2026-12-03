package com.schoolenterprise.attendance;

import com.jayway.jsonpath.JsonPath;
import com.schoolenterprise.academics.entity.Subject;
import com.schoolenterprise.academics.entity.SubjectClassMapping;
import com.schoolenterprise.academics.entity.Section;
import com.schoolenterprise.academics.repository.SchoolClassRepository;
import com.schoolenterprise.academics.repository.SectionRepository;
import com.schoolenterprise.academics.repository.SubjectClassMappingRepository;
import com.schoolenterprise.academics.repository.SubjectRepository;
import com.schoolenterprise.attendance.entity.AttendanceRecord;
import com.schoolenterprise.attendance.repository.AttendanceRecordRepository;
import com.schoolenterprise.school.repository.AcademicYearRepository;
import com.schoolenterprise.student.repository.StudentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class TeacherAttendanceApiTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private SchoolClassRepository classRepository;
    @Autowired private SectionRepository sectionRepository;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private SubjectClassMappingRepository subjectClassMappingRepository;
    @Autowired private AcademicYearRepository academicYearRepository;
    @Autowired private AttendanceRecordRepository attendanceRecordRepository;
    @Autowired private StudentRepository studentRepository;

    @MockBean
    private JavaMailSender mailSender;

    @Test
    void adminAssignmentTeacherAttendanceAndPersistenceUseAuthorizedTestData() throws Exception {
        String adminToken = login("admin", "Admin@123");
        Long staffId = ((Number) JsonPath.read(teacherProfile(login("teacher", "Teacher@123")),
                "$.data.staffId")).longValue();

        Section newSection = sectionRepository.findAll().stream()
                .filter(section -> "ACTIVE".equals(section.getStatus()))
                .filter(section -> section.getClassTeacherStaffId() == null)
                .filter(section -> academicYearRepository.findById(section.getAcademicYearId())
                        .map(year -> "ACTIVE".equals(year.getStatus())).orElse(false))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Expected an unassigned active section in the H2 fixture"));

        MvcResult assignmentResult = mockMvc.perform(post("/api/teacher-assignments")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "staffId": %d,
                                  "classId": %d,
                                  "sectionId": %d,
                                  "academicYearId": %d,
                                  "assignmentType": "CLASS_TEACHER",
                                  "status": "ACTIVE"
                                }
                                """.formatted(staffId, newSection.getClassId(), newSection.getId(),
                                newSection.getAcademicYearId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.staffId").value(staffId.intValue()))
                .andExpect(jsonPath("$.data.sectionId").value(newSection.getId().intValue()))
                .andExpect(jsonPath("$.data.academicYearId").value(newSection.getAcademicYearId().intValue()))
                .andExpect(jsonPath("$.data.assignmentType").value("CLASS_TEACHER"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andReturn();
        assertEquals(staffId, ((Number) JsonPath.read(assignmentResult.getResponse().getContentAsString(),
                "$.data.staffId")).longValue());

        Subject subject = new Subject();
        subject.setSchoolId(classRepository.findById(newSection.getClassId()).orElseThrow().getSchoolId());
        subject.setName("QA Attendance Subject " + newSection.getId());
        subject.setCode("QA-ATT-" + newSection.getId());
        subject.setStatus("ACTIVE");
        subject = subjectRepository.save(subject);
        SubjectClassMapping subjectMapping = new SubjectClassMapping();
        subjectMapping.setSubjectId(subject.getId());
        subjectMapping.setClassId(newSection.getClassId());
        subjectMapping.setAcademicYearId(newSection.getAcademicYearId());
        subjectClassMappingRepository.save(subjectMapping);
        mockMvc.perform(post("/api/teacher-assignments")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "staffId": %d,
                                  "subjectId": %d,
                                  "classId": %d,
                                  "sectionId": %d,
                                  "academicYearId": %d,
                                  "assignmentType": "SUBJECT_TEACHER",
                                  "status": "ACTIVE"
                                }
                                """.formatted(staffId, subject.getId(), newSection.getClassId(),
                                newSection.getId(), newSection.getAcademicYearId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.staffId").value(staffId.intValue()))
                .andExpect(jsonPath("$.data.subjectId").value(subject.getId().intValue()))
                .andExpect(jsonPath("$.data.sectionId").value(newSection.getId().intValue()))
                .andExpect(jsonPath("$.data.academicYearId").value(newSection.getAcademicYearId().intValue()))
                .andExpect(jsonPath("$.data.assignmentType").value("SUBJECT_TEACHER"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        String teacherToken = login("teacher", "Teacher@123");
        String profile = teacherProfile(teacherToken);
        assertEquals(staffId, ((Number) JsonPath.read(profile, "$.data.staffId")).longValue());
        mockMvc.perform(get("/api/teacher/assignments").header("Authorization", bearer(teacherToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.sectionId == " + newSection.getId() + ")].status")
                        .value(org.hamcrest.Matchers.hasItem("ACTIVE")));
        mockMvc.perform(get("/api/teacher/assignments").header("Authorization", bearer(teacherToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.subjectId == " + subject.getId()
                        + " && @.assignmentType == 'SUBJECT_TEACHER')].status")
                        .value(org.hamcrest.Matchers.hasItem("ACTIVE")));
        MvcResult assignedSectionsResult = mockMvc.perform(
                        get("/api/teacher/sections").header("Authorization", bearer(teacherToken)))
                .andExpect(status().isOk())
                .andReturn();
        List<Map<String, Object>> assignedSections = JsonPath.read(
                assignedSectionsResult.getResponse().getContentAsString(), "$.data");
        Set<Long> assignedSectionIds = assignedSections.stream()
                .map(section -> ((Number) section.get("id")).longValue())
                .collect(Collectors.toSet());
        Set<Long> assignedClassIds = assignedSections.stream()
                .map(section -> ((Number) section.get("classId")).longValue())
                .collect(Collectors.toSet());
        assertTrue(assignedSectionIds.contains(newSection.getId()));
        MvcResult classesResult = mockMvc.perform(get("/api/teacher/classes")
                        .header("Authorization", bearer(teacherToken)))
                .andExpect(status().isOk())
                .andReturn();
        List<Map<String, Object>> assignedClasses = JsonPath.read(
                classesResult.getResponse().getContentAsString(), "$.data");
        Set<Long> classIds = assignedClasses.stream()
                .map(schoolClass -> ((Number) schoolClass.get("id")).longValue())
                .collect(Collectors.toSet());
        assertEquals(assignedClassIds, classIds);

        MvcResult rosterResult = mockMvc.perform(get("/api/teacher/sections/{id}/students", newSection.getId())
                        .header("Authorization", bearer(teacherToken)))
                .andExpect(status().isOk())
                .andReturn();
        List<Map<String, Object>> roster = JsonPath.read(rosterResult.getResponse().getContentAsString(), "$.data");
        assertTrue(roster.size() >= 3, "The H2 fixture section should have three students to mark");
        String first = (String) roster.get(0).get("studentIdentifier");
        String second = (String) roster.get(1).get("studentIdentifier");
        String third = (String) roster.get(2).get("studentIdentifier");
        LocalDate date = LocalDate.now().minusDays(1);

        mockMvc.perform(get("/api/teacher/attendance")
                        .header("Authorization", bearer(teacherToken))
                        .param("sectionId", newSection.getId().toString())
                        .param("date", date.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canManageAttendance").value(true))
                .andExpect(jsonPath("$.data.records.length()").value(roster.size()));

        String saveRequest = attendanceRequest(newSection.getId(), date, """
                {"studentIdentifier":"%s","status":"PRESENT"},
                {"studentIdentifier":"%s","status":"ABSENT"},
                {"studentIdentifier":"%s","status":"LATE"}
                """.formatted(first, second, third));
        mockMvc.perform(put("/api/teacher/attendance")
                        .header("Authorization", bearer(teacherToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveRequest))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[?(@.studentIdentifier == '" + first + "')].status")
                        .value(org.hamcrest.Matchers.hasItem("PRESENT")))
                .andExpect(jsonPath("$.data.records[?(@.studentIdentifier == '" + second + "')].status")
                        .value(org.hamcrest.Matchers.hasItem("ABSENT")))
                .andExpect(jsonPath("$.data.records[?(@.studentIdentifier == '" + third + "')].status")
                        .value(org.hamcrest.Matchers.hasItem("LATE")));

        List<AttendanceRecord> saved = attendanceRecordRepository
                .findBySectionIdAndAttendanceDate(newSection.getId(), date);
        assertEquals(3, saved.size());
        assertTrue(saved.stream().allMatch(record ->
                newSection.getId().equals(record.getSectionId())
                        && newSection.getAcademicYearId().equals(record.getAcademicYearId())
                        && staffId.equals(record.getMarkedByStaffId())));
        assertEquals("PRESENT", recordStatus(saved, roster, first));
        assertEquals("ABSENT", recordStatus(saved, roster, second));
        assertEquals("LATE", recordStatus(saved, roster, third));
        Long firstRecordId = saved.stream()
                .filter(record -> record.getStudentId().equals(rosterStudentId(roster, first)))
                .findFirst().orElseThrow().getId();

        mockMvc.perform(get("/api/teacher/attendance")
                        .header("Authorization", bearer(teacherToken))
                        .param("sectionId", newSection.getId().toString())
                        .param("date", date.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[?(@.studentIdentifier == '" + first + "')].status")
                        .value(org.hamcrest.Matchers.hasItem("PRESENT")));
        assertEquals(3, attendanceRecordRepository
                .findBySectionIdAndAttendanceDate(newSection.getId(), date).size());

        mockMvc.perform(put("/api/teacher/attendance")
                        .header("Authorization", bearer(teacherToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(attendanceRequest(newSection.getId(), date,
                                "{\"studentIdentifier\":\"%s\",\"status\":\"ABSENT\"}".formatted(first))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[?(@.studentIdentifier == '" + first + "')].status")
                        .value(org.hamcrest.Matchers.hasItem("ABSENT")));
        List<AttendanceRecord> updated = attendanceRecordRepository
                .findBySectionIdAndAttendanceDate(newSection.getId(), date);
        assertEquals(3, updated.size());
        assertEquals(firstRecordId, updated.stream()
                .filter(record -> record.getStudentId().equals(rosterStudentId(roster, first)))
                .findFirst().orElseThrow().getId());
        assertEquals("ABSENT", recordStatus(updated, roster, first));

        Long unauthorizedSectionId = sectionRepository.findAll().stream()
                .filter(section -> "ACTIVE".equals(section.getStatus()))
                .filter(section -> !assignedSectionIds.contains(section.getId()))
                .map(Section::getId)
                .findFirst()
                .orElseThrow();
        mockMvc.perform(get("/api/teacher/attendance")
                        .header("Authorization", bearer(teacherToken))
                        .param("sectionId", unauthorizedSectionId.toString())
                        .param("date", date.toString()))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/teacher/attendance")
                        .header("Authorization", bearer(teacherToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(attendanceRequest(unauthorizedSectionId, date,
                                "{\"studentIdentifier\":\"%s\",\"status\":\"PRESENT\"}".formatted(first))))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/teacher/attendance")
                        .param("sectionId", newSection.getId().toString())
                        .param("date", date.toString()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/teacher/attendance")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveRequest))
                .andExpect(status().isUnauthorized());
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.data.token");
    }

    private String teacherProfile(String token) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/teacher/profile")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private String attendanceRequest(Long sectionId, LocalDate date, String records) {
        return """
                {"sectionId":%d,"date":"%s","records":[%s]}
                """.formatted(sectionId, date, records);
    }

    private Long rosterStudentId(List<Map<String, Object>> roster, String identifier) {
        return studentRepository.findByAdmissionNumber(identifier).orElseThrow().getId();
    }

    private String recordStatus(List<AttendanceRecord> records, List<Map<String, Object>> roster,
                               String identifier) {
        Long studentId = rosterStudentId(roster, identifier);
        return records.stream()
                .filter(record -> studentId.equals(record.getStudentId()))
                .findFirst().orElseThrow().getStatus();
    }
}
