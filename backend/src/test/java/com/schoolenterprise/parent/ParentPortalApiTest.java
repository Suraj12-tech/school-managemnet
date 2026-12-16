package com.schoolenterprise.parent;

import com.jayway.jsonpath.JsonPath;
import com.schoolenterprise.assessment.entity.Assessment;
import com.schoolenterprise.assessment.repository.AssessmentRepository;
import com.schoolenterprise.school.entity.AcademicYear;
import com.schoolenterprise.school.repository.AcademicYearRepository;
import com.schoolenterprise.student.entity.Student;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class ParentPortalApiTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private StudentRepository studentRepository;
    @Autowired private AssessmentRepository assessmentRepository;
    @Autowired private AcademicYearRepository academicYearRepository;

    @MockBean
    private JavaMailSender mailSender;

    @Test
    void parentLoginScopingAndWorkflowsWorkEndToEnd() throws Exception {
        String parentToken = login("parent", "Parent@123");
        String secondParentToken = login("guardian.s2", "Parent@123");

        // 1. Parent sees multi-child linked roster (S1 & TEST006)
        MvcResult childrenRes = mockMvc.perform(get("/api/parent/children")
                        .header("Authorization", bearer(parentToken)))
                .andExpect(status().isOk())
                .andReturn();
        List<String> admNos = JsonPath.read(childrenRes.getResponse().getContentAsString(), "$.data[*].admissionNumber");
        assertTrue(admNos.contains("S1"));
        assertTrue(admNos.contains("TEST006"));

        Student s1 = studentRepository.findByAdmissionNumber("S1").orElseThrow();

        // 2. Parent cannot access Admin or Teacher endpoints
        mockMvc.perform(get("/api/students")
                        .header("Authorization", bearer(parentToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/teacher/classes")
                        .header("Authorization", bearer(parentToken)))
                .andExpect(status().isForbidden());

        // 3. Second parent cannot access S1 (strict child isolation)
        mockMvc.perform(get("/api/parent/children/" + s1.getId() + "/overview")
                        .header("Authorization", bearer(secondParentToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/parent/children/" + s1.getId() + "/fees")
                        .header("Authorization", bearer(secondParentToken)))
                .andExpect(status().isForbidden());

        // 4. Draft assessments are never leaked to parents
        MvcResult acadRes = mockMvc.perform(get("/api/parent/children/" + s1.getId() + "/academics")
                        .header("Authorization", bearer(parentToken)))
                .andExpect(status().isOk())
                .andReturn();
        List<String> statuses = JsonPath.read(acadRes.getResponse().getContentAsString(), "$.data.assessments[*].status");
        assertFalse(statuses.isEmpty());
        assertTrue(statuses.stream().allMatch("PUBLISHED"::equalsIgnoreCase));

        // 5. Submit Leave Request & Issue Gate Pass
        mockMvc.perform(post("/api/parent/children/" + s1.getId() + "/leave-requests")
                        .header("Authorization", bearer(parentToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "leaveType": "CASUAL",
                                  "startDate": "%s",
                                  "endDate": "%s",
                                  "reason": "Family ceremony travel"
                                }
                                """.formatted(LocalDate.now().plusDays(3), LocalDate.now().plusDays(4))))
                .andExpect(status().isOk());

        MvcResult gpRes = mockMvc.perform(post("/api/parent/children/" + s1.getId() + "/gate-passes")
                        .header("Authorization", bearer(parentToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "pickupDate": "%s",
                                  "pickupTime": "01:00 PM",
                                  "pickupPersonName": "Mr. Vikram Patel",
                                  "pickupPersonRelation": "Father",
                                  "reason": "Passport biometric appointment"
                                }
                                """.formatted(LocalDate.now().plusDays(1))))
                .andExpect(status().isOk())
                .andReturn();
        String code = JsonPath.read(gpRes.getResponse().getContentAsString(), "$.data.verificationCode");
        assertNotNull(code);
        assertEquals(6, code.length());
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "%s",
                                  "password": "%s"
                                }
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.data.token");
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
