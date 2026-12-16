package com.schoolenterprise.common.config;

import com.schoolenterprise.identity.entity.AppUser;
import com.schoolenterprise.identity.entity.Permission;
import com.schoolenterprise.identity.entity.Role;
import com.schoolenterprise.identity.entity.UserScope;
import com.schoolenterprise.identity.repository.AppUserRepository;
import com.schoolenterprise.identity.repository.PermissionRepository;
import com.schoolenterprise.identity.repository.RoleRepository;
import com.schoolenterprise.school.entity.AcademicYear;
import com.schoolenterprise.school.entity.School;
import com.schoolenterprise.school.repository.AcademicYearRepository;
import com.schoolenterprise.school.repository.SchoolRepository;
import com.schoolenterprise.academics.entity.SchoolClass;
import com.schoolenterprise.academics.entity.Section;
import com.schoolenterprise.academics.repository.SchoolClassRepository;
import com.schoolenterprise.academics.repository.SectionRepository;
import com.schoolenterprise.student.entity.ClassHistory;
import com.schoolenterprise.student.entity.Enrollment;
import com.schoolenterprise.student.entity.Guardian;
import com.schoolenterprise.student.entity.Student;
import com.schoolenterprise.student.entity.StudentGuardian;
import com.schoolenterprise.student.repository.ClassHistoryRepository;
import com.schoolenterprise.student.repository.EnrollmentRepository;
import com.schoolenterprise.student.repository.GuardianRepository;
import com.schoolenterprise.student.repository.StudentGuardianRepository;
import com.schoolenterprise.student.repository.StudentRepository;
import com.schoolenterprise.staff.entity.Staff;
import com.schoolenterprise.staff.entity.TeacherAssignment;
import com.schoolenterprise.staff.repository.StaffRepository;
import com.schoolenterprise.staff.repository.TeacherAssignmentRepository;
import com.schoolenterprise.academics.entity.Subject;
import com.schoolenterprise.academics.entity.TimetableEntry;
import com.schoolenterprise.academics.repository.SubjectRepository;
import com.schoolenterprise.academics.repository.TimetableEntryRepository;
import com.schoolenterprise.assessment.entity.Assessment;
import com.schoolenterprise.assessment.repository.AssessmentRepository;
import com.schoolenterprise.attendance.entity.AttendanceRecord;
import com.schoolenterprise.attendance.repository.AttendanceRecordRepository;
import com.schoolenterprise.finance.entity.*;
import com.schoolenterprise.finance.repository.*;
import com.schoolenterprise.parent.entity.*;
import com.schoolenterprise.parent.repository.*;
import com.schoolenterprise.school.entity.CalendarEvent;
import com.schoolenterprise.school.repository.CalendarEventRepository;
import com.schoolenterprise.student.entity.StudentDocument;
import com.schoolenterprise.student.entity.StudentGuardianId;
import com.schoolenterprise.student.repository.StudentDocumentRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Creates demo school users and workflow data the first time the app starts.
 * Logins: admin / Admin@123, teacher / Teacher@123
 */
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private static final String[] MODULES = {
            "students", "staff", "classes", "subjects", "fees", "finance", "users", "school", "audit", "dashboard"
    };
    private static final String[] ACTIONS = {
            "view", "create", "edit", "delete", "approve", "publish", "export"
    };

    private final PermissionRepository permissionRepository;
    private final RoleRepository roleRepository;
    private final AppUserRepository userRepository;
    private final SchoolRepository schoolRepository;
    private final AcademicYearRepository academicYearRepository;
    private final SchoolClassRepository classRepository;
    private final SectionRepository sectionRepository;
    private final StudentRepository studentRepository;
    private final StaffRepository staffRepository;
    private final TeacherAssignmentRepository teacherAssignmentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ClassHistoryRepository classHistoryRepository;
    private final GuardianRepository guardianRepository;
    private final StudentGuardianRepository studentGuardianRepository;
    private final SubjectRepository subjectRepository;
    private final AssessmentRepository assessmentRepository;
    private final TimetableEntryRepository timetableEntryRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final StudentDocumentRepository studentDocumentRepository;
    private final CalendarEventRepository calendarEventRepository;
    private final FeeHeadRepository feeHeadRepository;
    private final FeeStructureRepository feeStructureRepository;
    private final FeeStructureItemRepository feeStructureItemRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final StudentFeeAccountRepository studentFeeAccountRepository;
    private final PaymentRepository paymentRepository;
    private final ReceiptRepository receiptRepository;
    private final ConcessionRepository concessionRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final PtmSlotBookingRepository ptmSlotBookingRepository;
    private final GatePassRequestRepository gatePassRequestRepository;
    private final SchoolAnnouncementRepository schoolAnnouncementRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        seedPermissions();
        Role adminRole = seedRole("ADMIN", "Full school access", "FINANCIAL", true);
        seedRole("PRINCIPAL", "School academic head", "HR_RESTRICTED", true);
        Role accountant = seedRole("ACCOUNTANT", "Fee and accounts only", "FINANCIAL", false);
        grant(accountant, List.of("fees", "finance", "dashboard", "students", "school", "audit"), List.of("view", "create", "edit", "approve", "export"));
        Role classTeacher = seedRole("CLASS_TEACHER", "Assigned section students", "NORMAL", false);
        grant(classTeacher, List.of("students", "classes", "subjects", "dashboard"), List.of("view", "edit"));
        Role subjectTeacher = seedRole("SUBJECT_TEACHER", "Assigned subjects only", "NORMAL", false);
        grant(subjectTeacher, List.of("students", "subjects", "classes", "dashboard"), List.of("view"));
        Role parentRole = seedRole("PARENT", "Parent and guardian portal access", "NORMAL", false);

        School school = seedSchool();
        AcademicYear academicYear = seedYear(school);

        seedDemoUser("accountant", "accountant@school.local", "Accountant User", "Accountant@123", accountant, school.getId(), "SCHOOL");
        seedDemoUser("teacher", "teacher@school.local", "Class Teacher", "Teacher@123", classTeacher, null, null);
        seedDemoClassesAndStudents(school, academicYear);
        userRepository.findByUsername("teacher")
                .ifPresent(teacher -> ensureDemoTeacherWorkflow(teacher, school, academicYear));
        seedDemoPromotionData(school, academicYear);
        seedTeacherPortalMockData(school, academicYear, classTeacher, subjectTeacher);
        seedParentPortalMockData(school, academicYear, parentRole);

        if (userRepository.findByUsername("admin").isEmpty()) {
            AppUser admin = new AppUser();
            admin.setUsername("admin");
            admin.setEmail("admin@school.local");
            admin.setPasswordHash(passwordEncoder.encode("Admin@123"));
            admin.setFullName("System Administrator");
            admin.setStatus("ACTIVE");
            admin.setRoles(Set.of(adminRole));
            UserScope scope = new UserScope();
            scope.setUser(admin);
            scope.setScopeType("SCHOOL");
            scope.setScopeId(school.getId());
            admin.getScopes().add(scope);
            userRepository.save(admin);
            log.info("Created demo admin user. Login with username=admin password=Admin@123");
        }
    }

    private void seedPermissions() {
        for (String module : MODULES) {
            for (String action : ACTIONS) {
                permissionRepository.findByModuleNameAndActionName(module, action).orElseGet(() -> {
                    Permission p = new Permission();
                    p.setModuleName(module);
                    p.setActionName(action);
                    p.setDescription(generateDescription(module, action));
                    p.setSensitivity("fees".equals(module) || "finance".equals(module) ? "FINANCIAL" : "staff".equals(module) ? "HR_RESTRICTED" : "NORMAL");
                    return permissionRepository.save(p);
                });
            }
        }
    }

    private String generateDescription(String module, String action) {
        return switch (module) {
            case "students" -> switch (action) {
                case "view" -> "View student profiles, admissions, and guardian details";
                case "create" -> "Add new student admission and registration records";
                case "edit" -> "Edit student information, guardian contacts, and enrollment status";
                case "delete" -> "Delete student profiles and admission records";
                case "approve" -> "Approve student admissions and class enrollments";
                case "export" -> "Export student lists and class registers";
                default -> "Publish class promotion and student academic rosters";
            };
            case "staff" -> switch (action) {
                case "view" -> "View staff directory, employee records, and designations";
                case "create" -> "Add new teachers and administrative staff";
                case "edit" -> "Manage staff information, assignments, and employment status";
                case "delete" -> "Delete staff and employee records";
                case "approve" -> "Approve staff onboarding, leave requests, and assignments";
                case "export" -> "Export staff directory and employee reports";
                default -> "Publish official notices and circulars to staff";
            };
            case "classes" -> switch (action) {
                case "view" -> "View classes, sections, and room capacities";
                case "create" -> "Add new classes and section divisions";
                case "edit" -> "Manage class names, room capacities, and section details";
                case "delete" -> "Delete unused classes and sections";
                case "approve" -> "Approve section configurations and capacity adjustments";
                case "export" -> "Export class rosters and section distribution lists";
                default -> "Publish finalized class rosters";
            };
            case "subjects" -> switch (action) {
                case "view" -> "View departments and subject catalogs";
                case "create" -> "Add academic departments and subject courses";
                case "edit" -> "Manage subjects, course codes, and department mappings";
                case "delete" -> "Delete inactive subjects and departments";
                case "approve" -> "Approve curriculum plans and subject offerings";
                case "export" -> "Export complete subject catalog and department lists";
                default -> "Publish subject curriculum and course details";
            };
            case "fees" -> switch (action) {
                case "view" -> "View fee heads, student fee accounts, and invoices";
                case "create" -> "Create fee structures, heads, and generate invoices";
                case "edit" -> "Manage fees, payment collections, and fee structures";
                case "delete" -> "Cancel unpaid invoices and remove unbilled fee items";
                case "approve" -> "Approve fee concessions, waivers, and adjustments";
                case "export" -> "Export financial summaries and fee collection reports";
                default -> "Publish fee circulars and schedule announcements";
            };
            case "finance" -> switch (action) {
                case "view" -> "View payroll, expenses, payment records, and financial summaries";
                case "create" -> "Create payroll and expense records";
                case "edit" -> "Manage payroll, expense, and finance records";
                case "delete" -> "Remove finance records where permitted";
                case "approve" -> "Approve payroll and expense payments";
                case "export" -> "Export consolidated financial reports";
                default -> "Publish finance schedules and notices";
            };
            case "users" -> switch (action) {
                case "view" -> "View administrator accounts and configured roles";
                case "create" -> "Add new portal user logins and custom roles";
                case "edit" -> "Manage user accounts, roles, and permission assignments";
                case "delete" -> "Delete user accounts and custom roles";
                case "approve" -> "Approve access and privilege elevation requests";
                case "export" -> "Export user list and role assignments";
                default -> "Publish security and access policies";
            };
            case "school" -> switch (action) {
                case "view" -> "View school profile, academic years, and school calendar";
                case "create" -> "Add academic years, terms, and calendar events";
                case "edit" -> "Manage school settings, academic terms, and calendar events";
                case "delete" -> "Delete terms and calendar events";
                case "approve" -> "Approve official annual school calendar schedules";
                case "export" -> "Export official school calendar and event lists";
                default -> "Publish official academic calendar to school portals";
            };
            case "audit" -> switch (action) {
                case "view" -> "View system audit trail and administrator action logs";
                case "create" -> "Record administrative notes in the audit log";
                case "edit" -> "Manage audit log settings and tracking policies";
                case "delete" -> "Archive or purge old audit log records";
                case "approve" -> "Approve compliance audit review reports";
                case "export" -> "Export system audit trail and compliance reports";
                default -> "Publish compliance summaries to school management";
            };
            case "dashboard" -> switch (action) {
                case "view" -> "View executive dashboard, KPI summaries, and statistics";
                case "create" -> "Create custom reports and dashboard widgets";
                case "edit" -> "Customize dashboard layout, cards, and default views";
                case "delete" -> "Delete saved custom report configurations";
                case "approve" -> "Approve periodic executive and operational summaries";
                case "export" -> "Export executive reports and summary analytics";
                default -> "Publish school-wide dashboard announcements";
            };
            default -> module + " " + action;
        };
    }

    private Role seedRole(String name, String description, String sensitivity, boolean allPermissions) {
        return roleRepository.findByName(name).orElseGet(() -> {
            Role role = new Role();
            role.setName(name);
            role.setDescription(description);
            role.setSensitivity(sensitivity);
            if (allPermissions) {
                role.setPermissions(new HashSet<>(permissionRepository.findAll()));
            }
            return roleRepository.save(role);
        });
    }

    private void grant(Role role, List<String> modules, List<String> actions) {
        Set<Permission> set = new HashSet<>(role.getPermissions());
        for (Permission p : permissionRepository.findAll()) {
            if (modules.contains(p.getModuleName()) && actions.contains(p.getActionName())) {
                set.add(p);
            }
        }
        role.setPermissions(set);
        roleRepository.save(role);
    }

    private void seedDemoUser(String username, String email, String fullName, String password, Role role,
                              Long scopeId, String scopeType) {
        if (userRepository.findByUsername(username).isPresent()) {
            return;
        }
        AppUser user = new AppUser();
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setFullName(fullName);
        user.setStatus("ACTIVE");
        user.setRoles(Set.of(role));
        if (scopeType != null && scopeId != null) {
            UserScope scope = new UserScope();
            scope.setUser(user);
            scope.setScopeType(scopeType);
            scope.setScopeId(scopeId);
            user.getScopes().add(scope);
        }
        userRepository.save(user);
        log.info("Created demo user {} / {}", username, password);
    }

    private School seedSchool() {
        return schoolRepository.findAll().stream().findFirst().orElseGet(() -> {
            School school = new School();
            school.setName("Demo Public School");
            school.setCode("DPS001");
            school.setAddress("1 Education Road");
            school.setPhone("0000000000");
            school.setEmail("office@school.local");
            return schoolRepository.save(school);
        });
    }

    private AcademicYear seedYear(School school) {
        List<AcademicYear> years = academicYearRepository.findBySchoolId(school.getId());
        return years.stream()
                .filter(year -> year.isCurrentYear() && !"ARCHIVED".equals(year.getStatus()))
                .findFirst()
                .orElseGet(() -> years.stream()
                        .filter(year -> !"ARCHIVED".equals(year.getStatus()))
                        .findFirst()
                        .orElseGet(() -> {
                            AcademicYear year = new AcademicYear();
                            year.setSchoolId(school.getId());
                            year.setName("2026-2027");
                            year.setStartDate(LocalDate.of(2026, 4, 1));
                            year.setEndDate(LocalDate.of(2027, 3, 31));
                            year.setCurrentYear(true);
                            return academicYearRepository.save(year);
                        }));
    }

    private void seedDemoClassesAndStudents(School school, AcademicYear year) {
        String[][] assignments = {
                {"Class 1", "A", "TEST001", "Aarav", "Sharma"},
                {"Class 1", "A", "TEST002", "Ananya", "Verma"},
                {"Class 1", "A", "TEST003", "Rohan", "Gupta"},
                {"Class 1", "B", "TEST004", "Priya", "Singh"},
                {"Class 1", "B", "TEST005", "Arjun", "Kumar"},
                {"Class 6", "A", "TEST006", "Suraj", "Sharma"},
                {"Class 6", "A", "TEST007", "Rahul", "Kumar"},
                {"Class 6", "A", "TEST008", "Aman", "Singh"},
                {"Class 6", "A", "TEST009", "Neha", "Verma"},
                {"Class 6", "B", "TEST010", "Karan", "Gupta"},
                {"Class 6", "B", "TEST011", "Anjali", "Singh"},
                {"Class 6", "B", "TEST012", "Rohit", "Sharma"},
                {"Class 7", "A", "TEST013", "Aditya", "Kumar"},
                {"Class 7", "A", "TEST014", "Sneha", "Verma"},
                {"Class 7", "A", "TEST015", "Vivek", "Singh"},
                {"Class 7", "B", "TEST016", "Piyush", "Gupta"},
                {"Class 7", "B", "TEST017", "Kavya", "Sharma"},
                {"Class 7", "C", "TEST018", "Nikhil", "Kumar"},
                {"Class 7", "C", "TEST019", "Simran", "Singh"},
                {"Class 10", "A", "TEST020", "Yash", "Verma"},
                {"Class 10", "A", "TEST021", "Ishita", "Sharma"},
                {"Class 10", "A", "TEST022", "Mohit", "Kumar"},
                {"Class 10", "B", "TEST023", "Akash", "Singh"},
                {"Class 10", "B", "TEST024", "Muskan", "Gupta"},
                {"Class 12", "A", "TEST025", "Dev", "Sharma"},
                {"Class 12", "A", "TEST026", "Riya", "Kumar"},
                {"Class 12", "A", "TEST027", "Harsh", "Singh"},
                {"Class 12", "A", "TEST028", "Mehak", "Verma"},
                {"Class 12", "B", "TEST029", "Abhishek", "Gupta"},
                {"Class 12", "B", "TEST030", "Tanu", "Sharma"}
        };

        Map<String, SchoolClass> classes = new java.util.HashMap<>();
        Map<String, Section> sections = new java.util.HashMap<>();
        for (String[] assignment : assignments) {
            String className = assignment[0];
            SchoolClass schoolClass = classes.computeIfAbsent(className,
                    name -> classRepository.findBySchoolId(school.getId()).stream()
                            .filter(item -> item.getName().equalsIgnoreCase(name))
                            .findFirst()
                            .orElseGet(() -> {
                                SchoolClass created = new SchoolClass();
                                created.setSchoolId(school.getId());
                                created.setName(name);
                                created.setNumberOfClassrooms("Class 7".equals(name) ? 3 : 2);
                                return classRepository.save(created);
                            }));
            String sectionKey = schoolClass.getId() + ":" + year.getId() + ":" + assignment[1];
            Section section = sections.computeIfAbsent(sectionKey, key -> sectionRepository.findByClassId(schoolClass.getId()).stream()
                    .filter(item -> item.getAcademicYearId().equals(year.getId())
                            && item.getName().equalsIgnoreCase(assignment[1]))
                    .findFirst()
                    .orElseGet(() -> {
                        Section created = new Section();
                        created.setClassId(schoolClass.getId());
                        created.setAcademicYearId(year.getId());
                        created.setName(assignment[1]);
                        created.setStatus("ACTIVE");
                        return sectionRepository.save(created);
                    }));
            seedDemoStudent(assignment, section, schoolClass, year);
        }
        log.info("Ensured demo class workflow data for academic year {}", year.getName());
    }

    private void seedDemoStudent(String[] assignment, Section section, SchoolClass schoolClass, AcademicYear year) {
        Student student = studentRepository.findByAdmissionNumber(assignment[2]).orElse(null);
        if (student != null) {
            return;
        }

        int number = Integer.parseInt(assignment[2].substring(4));
        student = new Student();
        student.setAdmissionNumber(assignment[2]);
        student.setFirstName(assignment[3]);
        student.setLastName(assignment[4]);
        student.setDateOfBirth(LocalDate.of(2010 - (number % 10), (number % 12) + 1, (number % 27) + 1));
        student.setGender(number % 2 == 0 ? "FEMALE" : "MALE");
        student.setEmail("test" + String.format("%03d", number) + "@school.local");
        student.setPhone("987650" + String.format("%04d", number));
        student.setStatus("ACTIVE");
        student.setCurrentSectionId(section.getId());
        student = studentRepository.save(student);

        Enrollment enrollment = new Enrollment();
        enrollment.setStudentId(student.getId());
        enrollment.setSectionId(section.getId());
        enrollment.setAcademicYearId(year.getId());
        enrollment.setStatus("ENROLLED");
        enrollment.setEnrolledOn(LocalDate.now());
        enrollmentRepository.save(enrollment);

        ClassHistory history = new ClassHistory();
        history.setStudentId(student.getId());
        history.setClassId(schoolClass.getId());
        history.setSectionId(section.getId());
        history.setAcademicYearId(year.getId());
        history.setResultStatus("ONGOING");
        classHistoryRepository.save(history);

        Guardian guardian = new Guardian();
        guardian.setFullName(assignment[4] + " Parent");
        guardian.setRelationType(number % 2 == 0 ? "MOTHER" : "FATHER");
        guardian.setPhone("987650" + String.format("%04d", number + 100));
        guardian.setEmail("guardian" + String.format("%03d", number) + "@school.local");
        guardian.setAddress("Demo Residential Area");
        guardian.setOccupation("Professional");
        guardian.setStatus("ACTIVE");
        guardian = guardianRepository.save(guardian);

        StudentGuardian link = new StudentGuardian();
        link.setStudentId(student.getId());
        link.setGuardianId(guardian.getId());
        link.setRelationshipType(guardian.getRelationType());
        link.setPrimaryGuardian(true);
        link.setEmergencyContact(true);
        studentGuardianRepository.save(link);
    }

    private void ensureDemoTeacherWorkflow(AppUser teacher, School school, AcademicYear year) {
        List<Staff> linkedStaff = staffRepository.findAllByUserId(teacher.getId());
        Staff staff;
        if (linkedStaff.isEmpty()) {
            staff = new Staff();
            staff.setUserId(teacher.getId());
            staff.setEmployeeId("DEMO-TEACHER-" + teacher.getId());
            staff.setFullName(teacher.getFullName());
            staff.setEmail(teacher.getEmail());
            staff.setStatus("ACTIVE");
            staff.setStaffCategory("TEACHING");
            staff = staffRepository.save(staff);
        } else if (linkedStaff.size() == 1) {
            staff = linkedStaff.get(0);
            if ("EMP-T001".equals(staff.getEmployeeId())
                    && "Class Teacher".equalsIgnoreCase(staff.getDesignation())
                    && "ACTIVE".equals(staff.getStatus())
                    && staff.getStaffCategory() == null) {
                staff.setStaffCategory("TEACHING");
                staff = staffRepository.save(staff);
            }
        } else {
            log.warn("Skipped demo teacher assignment: teacher account is linked to multiple Staff records");
            return;
        }

        if (!"ACTIVE".equals(staff.getStatus()) || !"TEACHING".equals(staff.getStaffCategory())) {
            log.warn("Skipped demo teacher assignment: linked Staff record is not an active teaching staff member");
            return;
        }

        SchoolClass demoClass = classRepository.findBySchoolId(school.getId()).stream()
                .filter(item -> "Class 6".equalsIgnoreCase(item.getName()))
                .findFirst()
                .orElse(null);
        if (demoClass == null) {
            log.warn("Skipped demo teacher assignment: Class 6 was not found");
            return;
        }

        Section demoSection = sectionRepository.findByClassId(demoClass.getId()).stream()
                .filter(section -> year.getId().equals(section.getAcademicYearId())
                        && "A".equalsIgnoreCase(section.getName()))
                .findFirst()
                .orElse(null);
        if (demoSection == null) {
            log.warn("Skipped demo teacher assignment: Class 6 Section A was not found for {}", year.getName());
            return;
        }
        if (demoSection.getClassTeacherStaffId() != null
                && !demoSection.getClassTeacherStaffId().equals(staff.getId())) {
            log.warn("Skipped demo teacher assignment: Class 6 Section A already has a class teacher");
            return;
        }

        if (!staff.getId().equals(demoSection.getClassTeacherStaffId())) {
            demoSection.setClassTeacherStaffId(staff.getId());
            sectionRepository.save(demoSection);
        }

        Long staffId = staff.getId();
        boolean assignmentExists = teacherAssignmentRepository.findByStaffId(staffId).stream()
                .anyMatch(assignment -> staffId.equals(assignment.getStaffId())
                        && demoClass.getId().equals(assignment.getClassId())
                        && demoSection.getId().equals(assignment.getSectionId())
                        && year.getId().equals(assignment.getAcademicYearId())
                        && "CLASS_TEACHER".equals(assignment.getAssignmentType()));
        if (!assignmentExists) {
            TeacherAssignment assignment = new TeacherAssignment();
            assignment.setStaffId(staff.getId());
            assignment.setClassId(demoClass.getId());
            assignment.setSectionId(demoSection.getId());
            assignment.setAcademicYearId(year.getId());
            assignment.setAssignmentType("CLASS_TEACHER");
            assignment.setStatus("ACTIVE");
            teacherAssignmentRepository.save(assignment);
        }

        log.info("Ensured demo teacher assignment for Class 6 Section A in {}", year.getName());
    }

    private void seedDemoPromotionData(School school, AcademicYear sourceYear) {
        int sourceStartYear = sourceYear.getStartDate() == null
                ? Integer.parseInt(sourceYear.getName().substring(0, 4))
                : sourceYear.getStartDate().getYear();
        int targetStartYear = sourceStartYear + 1;
        String targetYearName = targetStartYear + "-" + (targetStartYear + 1);
        AcademicYear targetYear = academicYearRepository.findBySchoolId(school.getId()).stream()
                .filter(year -> year.getName().equalsIgnoreCase(targetYearName))
                .findFirst()
                .orElseGet(() -> {
                    AcademicYear year = new AcademicYear();
                    year.setSchoolId(school.getId());
                    year.setName(targetYearName);
                    year.setStartDate(LocalDate.of(targetStartYear, 4, 1));
                    year.setEndDate(LocalDate.of(targetStartYear + 1, 3, 31));
                    year.setCurrentYear(false);
                    year.setStatus("ACTIVE");
                    return academicYearRepository.save(year);
                });

        SchoolClass class1 = ensureDemoClass(school, "Class 1", 2);
        SchoolClass class6 = ensureDemoClass(school, "Class 6", 2);
        SchoolClass class7 = ensureDemoClass(school, "Class 7", 3);
        Section source1A = ensureDemoSection(class1, sourceYear, "A");
        Section source6A = ensureDemoSection(class6, sourceYear, "A");
        Section source6B = ensureDemoSection(class6, sourceYear, "B");
        Section target7A = ensureDemoSection(class7, targetYear, "A");
        ensureDemoSection(class7, targetYear, "B");
        Section target7C = ensureDemoSection(class7, targetYear, "C");

        ensurePromotionDemoStudent("PROMO-TEST-001", "Aarav", "Eligible", sourceYear,
                source6A, class6, null, null);
        ensurePromotionDemoStudent("PROMO-TEST-002", "Diya", "Eligible", sourceYear,
                source6B, class6, null, null);
        ensurePromotionDemoStudent("PROMO-TEST-003", "Kabir", "OtherClass", sourceYear,
                source1A, class1, null, null);
        ensurePromotionDemoStudent("PROMO-TEST-004", "Mira", "AlreadyEnrolled", sourceYear,
                source6A, class6, targetYear, target7C);

        log.info("Ensured promotion demo records: source year {}, target year {}, Class 6 -> Class 7 Section C",
                sourceYear.getName(), targetYear.getName());
    }

    private SchoolClass ensureDemoClass(School school, String name, int classroomCount) {
        return classRepository.findBySchoolId(school.getId()).stream()
                .filter(item -> item.getName().equalsIgnoreCase(name))
                .findFirst()
                .orElseGet(() -> {
                    SchoolClass schoolClass = new SchoolClass();
                    schoolClass.setSchoolId(school.getId());
                    schoolClass.setName(name);
                    schoolClass.setNumberOfClassrooms(classroomCount);
                    return classRepository.save(schoolClass);
                });
    }

    private Section ensureDemoSection(SchoolClass schoolClass, AcademicYear year, String name) {
        return sectionRepository.findByClassId(schoolClass.getId()).stream()
                .filter(section -> section.getAcademicYearId().equals(year.getId())
                        && section.getName().equalsIgnoreCase(name))
                .findFirst()
                .orElseGet(() -> {
                    Section section = new Section();
                    section.setClassId(schoolClass.getId());
                    section.setAcademicYearId(year.getId());
                    section.setName(name);
                    section.setStatus("ACTIVE");
                    return sectionRepository.save(section);
                });
    }

    private void ensurePromotionDemoStudent(String admissionNumber, String firstName, String lastName,
                                            AcademicYear sourceYear, Section sourceSection, SchoolClass sourceClass,
                                            AcademicYear existingTargetYear, Section existingTargetSection) {
        Student student = studentRepository.findByAdmissionNumber(admissionNumber).orElseGet(() -> {
            Student created = new Student();
            created.setAdmissionNumber(admissionNumber);
            created.setFirstName(firstName);
            created.setLastName(lastName);
            created.setDateOfBirth(LocalDate.of(2013, 5, 15));
            created.setGender("OTHER");
            created.setEmail(admissionNumber.toLowerCase() + "@school.local");
            created.setPhone("9000000000");
            created.setStatus("ACTIVE");
            created.setCurrentSectionId(sourceSection.getId());
            return studentRepository.save(created);
        });

        if (enrollmentRepository.findByStudentId(student.getId()).stream()
                .noneMatch(enrollment -> enrollment.getAcademicYearId().equals(sourceYear.getId()))) {
            Enrollment enrollment = new Enrollment();
            enrollment.setStudentId(student.getId());
            enrollment.setSectionId(sourceSection.getId());
            enrollment.setAcademicYearId(sourceYear.getId());
            enrollment.setStatus("ENROLLED");
            enrollment.setEnrolledOn(sourceYear.getStartDate());
            enrollmentRepository.save(enrollment);

            ClassHistory history = new ClassHistory();
            history.setStudentId(student.getId());
            history.setClassId(sourceClass.getId());
            history.setSectionId(sourceSection.getId());
            history.setAcademicYearId(sourceYear.getId());
            history.setResultStatus("ONGOING");
            classHistoryRepository.save(history);
        }

        if (existingTargetYear != null && existingTargetSection != null
                && !enrollmentRepository.existsByStudentIdAndAcademicYearId(
                        student.getId(), existingTargetYear.getId())) {
            Enrollment existingEnrollment = new Enrollment();
            existingEnrollment.setStudentId(student.getId());
            existingEnrollment.setSectionId(existingTargetSection.getId());
            existingEnrollment.setAcademicYearId(existingTargetYear.getId());
            existingEnrollment.setStatus("ENROLLED");
            existingEnrollment.setEnrolledOn(existingTargetYear.getStartDate());
            enrollmentRepository.save(existingEnrollment);
        }
    }

    private void seedTeacherPortalMockData(School school, AcademicYear year, Role classTeacherRole, Role subjectTeacherRole) {
        String[][] subjectsData = {
                {"Mathematics", "MATH", "Core Mathematics and Algebra"},
                {"Physics", "PHYS", "General Physics and Mechanics"},
                {"Chemistry", "CHEM", "General Chemistry"},
                {"Biology", "BIO", "Living Systems and Ecology"},
                {"English Lit", "ENG", "English Language and Literature"},
                {"History", "HIST", "World and Regional History"},
                {"Economics", "ECON", "Micro and Macro Economics"},
                {"Accountancy", "ACCT", "Financial and Management Accounting"},
                {"Computer Science", "CS", "Programming and Data Fundamentals"},
                {"General", "GEN", "General Studies"}
        };
        Map<String, Subject> subjectMap = new java.util.HashMap<>();
        for (String[] sData : subjectsData) {
            String name = sData[0];
            String code = sData[1];
            Subject subject = subjectRepository.findBySchoolId(school.getId()).stream()
                    .filter(s -> s.getName().equalsIgnoreCase(name) || s.getCode().equalsIgnoreCase(code))
                    .findFirst()
                    .orElseGet(() -> {
                        Subject s = new Subject();
                        s.setSchoolId(school.getId());
                        s.setName(name);
                        s.setCode(code);
                        s.setDescription(sData[2]);
                        s.setStatus("ACTIVE");
                        return subjectRepository.save(s);
                    });
            subjectMap.put(name, subject);
        }

        SchoolClass grade10 = classRepository.findBySchoolId(school.getId()).stream()
                .filter(c -> "Grade 10".equalsIgnoreCase(c.getName()))
                .findFirst()
                .orElseGet(() -> {
                    SchoolClass c = new SchoolClass();
                    c.setSchoolId(school.getId());
                    c.setName("Grade 10");
                    c.setNumberOfClassrooms(3);
                    return classRepository.save(c);
                });

        SchoolClass grade11 = classRepository.findBySchoolId(school.getId()).stream()
                .filter(c -> "Grade 11".equalsIgnoreCase(c.getName()))
                .findFirst()
                .orElseGet(() -> {
                    SchoolClass c = new SchoolClass();
                    c.setSchoolId(school.getId());
                    c.setName("Grade 11");
                    c.setNumberOfClassrooms(2);
                    return classRepository.save(c);
                });

        Section sec10A = getOrCreateSection(grade10.getId(), "A", year.getId());
        Section sec10B = getOrCreateSection(grade10.getId(), "B", year.getId());
        Section sec10C = getOrCreateSection(grade10.getId(), "C", year.getId());
        Section sec11Sci = getOrCreateSection(grade11.getId(), "Science", year.getId());
        Section sec11Com = getOrCreateSection(grade11.getId(), "Commerce", year.getId());

        Staff amit = seedStaffMember("amit.sharma", "amit.sharma@school.edu", "Mr. Amit Sharma", "password123",
                "EMP-T001", "Class Teacher", classTeacherRole);
        sec10A.setClassTeacherStaffId(amit.getId());
        sectionRepository.save(sec10A);

        Staff sneha = seedStaffMember("sneha.patil", "sneha.patil@school.edu", "Ms. Sneha Patil", "password123",
                "EMP-T002", "Subject Teacher", subjectTeacherRole);

        Staff neha = seedStaffMember("neha.gupta", "neha.gupta@school.edu", "Mrs. Neha Gupta", "password123",
                "EMP-T003", "Subject Teacher", subjectTeacherRole);

        Staff rohan = seedStaffMember("rohan.desai", "rohan.desai@school.edu", "Mr. Rohan Desai", "password123",
                "EMP-T004", "Subject Teacher", subjectTeacherRole);

        Staff priya = seedStaffMember("priya.iyer", "priya.iyer@school.edu", "Ms. Priya Iyer", "password123",
                "EMP-T005", "Subject Teacher", subjectTeacherRole);

        ensureAssignment(amit.getId(), grade10.getId(), sec10A.getId(), year.getId(), "CLASS_TEACHER", null);
        if (subjectMap.containsKey("Mathematics")) {
            ensureAssignment(amit.getId(), grade10.getId(), sec10A.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Mathematics").getId());
            ensureAssignment(amit.getId(), grade11.getId(), sec11Sci.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Mathematics").getId());
        }
        if (subjectMap.containsKey("English Lit")) {
            ensureAssignment(sneha.getId(), grade10.getId(), sec10B.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("English Lit").getId());
        }
        if (subjectMap.containsKey("History")) {
            ensureAssignment(sneha.getId(), grade11.getId(), sec11Com.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("History").getId());
        }
        if (subjectMap.containsKey("Chemistry")) {
            ensureAssignment(neha.getId(), grade10.getId(), sec10C.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Chemistry").getId());
        }
        if (subjectMap.containsKey("Biology")) {
            ensureAssignment(neha.getId(), grade11.getId(), sec11Sci.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Biology").getId());
        }
        if (subjectMap.containsKey("Economics")) {
            ensureAssignment(rohan.getId(), grade10.getId(), sec10A.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Economics").getId());
        }
        if (subjectMap.containsKey("Accountancy")) {
            ensureAssignment(rohan.getId(), grade11.getId(), sec11Com.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Accountancy").getId());
        }
        if (subjectMap.containsKey("Computer Science")) {
            ensureAssignment(priya.getId(), grade10.getId(), sec10B.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Computer Science").getId());
        }
        if (subjectMap.containsKey("Mathematics")) {
            ensureAssignment(priya.getId(), grade11.getId(), sec11Com.getId(), year.getId(), "SUBJECT_TEACHER", subjectMap.get("Mathematics").getId());
        }

        String[][] studentsData = {
                {"S1", "Akhankhya", "Patel", "FEMALE", "10A"},
                {"S2", "Anannya", "Das", "FEMALE", "10A"},
                {"S3", "Anmool", "Behera", "MALE", "10A"},
                {"S4", "Ansuman", "Priyadarshi", "MALE", "10A"},
                {"S5", "Balram", "Khamari", "MALE", "10A"},
                {"S6", "Basundhara", "Pradhan", "FEMALE", "10A"},
                {"S7", "Lizarani", "Jena", "FEMALE", "10A"},
                {"S8", "Manas", "Patra", "MALE", "10A"},
                {"S9", "Monalisa", "Gordia", "FEMALE", "10A"},
                {"S10", "Monica", "Ekka", "FEMALE", "10A"},
                {"S11", "Pritam", "Ghadei", "MALE", "10A"},
                {"S12", "Somya", "Sahu", "MALE", "10A"},
                {"S13", "Subhrajit", "Jena", "MALE", "10A"},
                {"S14", "Tamanna", "Sharma", "FEMALE", "10A"},
                {"S15", "Baby", "Munda", "FEMALE", "10B"},
                {"S16", "Bandita", "Naik", "FEMALE", "10B"},
                {"S17", "Pratap", "Pati", "MALE", "10B"},
                {"S18", "Deepika", "Kerketa", "FEMALE", "10B"},
                {"S19", "Rajesh", "Ojha", "MALE", "10B"},
                {"S20", "Sritam", "Behera", "MALE", "10B"},
                {"S21", "Basundhra", "Puala", "FEMALE", "10C"},
                {"S22", "Munu", "Chinera", "MALE", "10C"},
                {"S23", "Jyotirmayee", "Jena", "FEMALE", "10C"},
                {"S24", "Ankita", "Behera", "FEMALE", "10C"},
                {"S25", "Arghya", "Nayak", "FEMALE", "10C"},
                {"S26", "Dibyaranjan", "Bhoi", "MALE", "11Sci"},
                {"S27", "Dinesh", "Barik", "MALE", "11Sci"},
                {"S28", "Sabyasachi", "Barik", "MALE", "11Sci"},
                {"S29", "Shakti", "Patra", "MALE", "11Com"},
                {"S30", "Kausiknanda", "Nalia", "MALE", "11Com"}
        };

        for (String[] st : studentsData) {
            String admNo = st[0];
            String firstName = st[1];
            String lastName = st[2];
            String gender = st[3];
            String targetSec = st[4];

            Section sec = switch (targetSec) {
                case "10A" -> sec10A;
                case "10B" -> sec10B;
                case "10C" -> sec10C;
                case "11Sci" -> sec11Sci;
                case "11Com" -> sec11Com;
                default -> sec10A;
            };
            SchoolClass cls = targetSec.startsWith("11") ? grade11 : grade10;

            if (studentRepository.findByAdmissionNumber(admNo).isEmpty()) {
                Student s = new Student();
                s.setAdmissionNumber(admNo);
                s.setFirstName(firstName);
                s.setLastName(lastName);
                s.setDateOfBirth(LocalDate.of(2009, 5, 15));
                s.setGender(gender);
                s.setEmail(firstName.toLowerCase() + "." + lastName.toLowerCase() + "@school.edu");
                s.setStatus("ACTIVE");
                s.setCurrentSectionId(sec.getId());
                s = studentRepository.save(s);

                Enrollment enr = new Enrollment();
                enr.setStudentId(s.getId());
                enr.setSectionId(sec.getId());
                enr.setAcademicYearId(year.getId());
                enr.setStatus("ENROLLED");
                enr.setEnrolledOn(LocalDate.now());
                enrollmentRepository.save(enr);

                ClassHistory hist = new ClassHistory();
                hist.setStudentId(s.getId());
                hist.setClassId(cls.getId());
                hist.setSectionId(sec.getId());
                hist.setAcademicYearId(year.getId());
                hist.setResultStatus("ONGOING");
                classHistoryRepository.save(hist);

                Guardian guardian = new Guardian();
                guardian.setFullName(lastName + " Guardian");
                guardian.setRelationType("FEMALE".equals(gender) ? "MOTHER" : "FATHER");
                guardian.setEmail("guardian." + admNo.toLowerCase() + "@school.edu");
                guardian.setStatus("ACTIVE");
                guardian = guardianRepository.save(guardian);

                StudentGuardian link = new StudentGuardian();
                link.setStudentId(s.getId());
                link.setGuardianId(guardian.getId());
                link.setRelationshipType(guardian.getRelationType());
                link.setPrimaryGuardian(true);
                link.setEmergencyContact(true);
                studentGuardianRepository.save(link);
            }
        }

        if (subjectMap.containsKey("Mathematics")) {
            ensureAssessment("Mid-Term Assessment", grade10.getId(), sec10A.getId(),
                    subjectMap.get("Mathematics").getId(), year.getId(), LocalDate.of(2026, 10, 15),
                    new BigDecimal("100"), "PUBLISHED");
            ensureAssessment("Unit Test 1", grade10.getId(), sec10A.getId(),
                    subjectMap.get("Mathematics").getId(), year.getId(), LocalDate.of(2026, 9, 5),
                    new BigDecimal("50"), "PUBLISHED");
        }
        if (subjectMap.containsKey("Physics")) {
            ensureAssessment("Mid-Term Assessment", grade11.getId(), sec11Sci.getId(),
                    subjectMap.get("Physics").getId(), year.getId(), LocalDate.of(2026, 10, 18),
                    new BigDecimal("100"), "DRAFT");
        }

        if (subjectMap.containsKey("Mathematics")) {
            ensureTimetable(school.getId(), grade10.getId(), sec10A.getId(), year.getId(),
                    "MONDAY", 1, "Period 1", "09:00", "09:45",
                    subjectMap.get("Mathematics").getId(), amit.getId(), "Room 101");
            ensureTimetable(school.getId(), grade10.getId(), sec10A.getId(), year.getId(),
                    "TUESDAY", 2, "Period 2", "09:50", "10:35",
                    subjectMap.get("Mathematics").getId(), amit.getId(), "Room 101");
            ensureTimetable(school.getId(), grade11.getId(), sec11Sci.getId(), year.getId(),
                    "WEDNESDAY", 3, "Period 3", "10:50", "11:35",
                    subjectMap.get("Mathematics").getId(), amit.getId(), "Science Lab 1");
        }

        log.info("Ensured full unified Teacher Portal mock data in backend database.");
    }

    private Section getOrCreateSection(Long classId, String sectionName, Long yearId) {
        return sectionRepository.findByClassId(classId).stream()
                .filter(s -> yearId.equals(s.getAcademicYearId()) && s.getName().equalsIgnoreCase(sectionName))
                .findFirst()
                .orElseGet(() -> {
                    Section s = new Section();
                    s.setClassId(classId);
                    s.setName(sectionName);
                    s.setAcademicYearId(yearId);
                    s.setStatus("ACTIVE");
                    return sectionRepository.save(s);
                });
    }

    private Staff seedStaffMember(String username, String email, String fullName, String password,
                                  String employeeId, String designation, Role role) {
        AppUser user = userRepository.findByUsername(username).orElseGet(() -> {
            AppUser u = new AppUser();
            u.setUsername(username);
            u.setEmail(email);
            u.setPasswordHash(passwordEncoder.encode(password));
            u.setFullName(fullName);
            u.setStatus("ACTIVE");
            u.setRoles(Set.of(role));
            return userRepository.save(u);
        });

        Staff staff = staffRepository.findAllByUserId(user.getId()).stream().findFirst().orElseGet(() ->
                staffRepository.findByEmployeeId(employeeId).orElseGet(() -> {
                    Staff st = new Staff();
                    st.setUserId(user.getId());
                    st.setEmployeeId(employeeId);
                    st.setFullName(fullName);
                    st.setEmail(email);
                    st.setDesignation(designation);
                    st.setStatus("ACTIVE");
                    st.setStaffCategory("TEACHING");
                    return staffRepository.save(st);
                })
        );
        if (staff.getUserId() == null) {
            staff.setUserId(user.getId());
            staff = staffRepository.save(staff);
        }
        return staff;
    }

    private void ensureAssignment(Long staffId, Long classId, Long sectionId, Long yearId, String type, Long subjectId) {
        boolean exists = teacherAssignmentRepository.findByStaffId(staffId).stream()
                .anyMatch(a -> a.getClassId().equals(classId)
                        && (sectionId == null || sectionId.equals(a.getSectionId()))
                        && yearId.equals(a.getAcademicYearId())
                        && type.equals(a.getAssignmentType())
                        && (subjectId == null || subjectId.equals(a.getSubjectId())));
        if (!exists) {
            TeacherAssignment ta = new TeacherAssignment();
            ta.setStaffId(staffId);
            ta.setClassId(classId);
            ta.setSectionId(sectionId);
            ta.setAcademicYearId(yearId);
            ta.setAssignmentType(type);
            ta.setSubjectId(subjectId);
            ta.setStatus("ACTIVE");
            teacherAssignmentRepository.save(ta);
        }
    }

    private void ensureAssessment(String title, Long classId, Long sectionId, Long subjectId, Long yearId,
                                  LocalDate date, BigDecimal maxMarks, String status) {
        boolean exists = assessmentRepository.findAll().stream()
                .anyMatch(a -> a.getTitle().equalsIgnoreCase(title)
                        && a.getClassId().equals(classId)
                        && (sectionId == null || sectionId.equals(a.getSectionId()))
                        && a.getSubjectId().equals(subjectId)
                        && a.getAcademicYearId().equals(yearId));
        if (!exists) {
            Assessment a = new Assessment();
            a.setTitle(title);
            a.setClassId(classId);
            a.setSectionId(sectionId);
            a.setSubjectId(subjectId);
            a.setAcademicYearId(yearId);
            a.setAssessmentDate(date);
            a.setMaxMarks(maxMarks);
            a.setStatus(status);
            assessmentRepository.save(a);
        }
    }

    private void ensureTimetable(Long schoolId, Long classId, Long sectionId, Long yearId,
                                 String dayOfWeek, int periodNumber, String periodName,
                                 String startTime, String endTime, Long subjectId, Long staffId, String room) {
        boolean exists = timetableEntryRepository.findByStaffIdAndAcademicYearId(staffId, yearId).stream()
                .anyMatch(t -> t.getDayOfWeek().equalsIgnoreCase(dayOfWeek)
                        && t.getPeriodNumber().equals(periodNumber)
                        && t.getSectionId().equals(sectionId));
        if (!exists) {
            TimetableEntry t = new TimetableEntry();
            t.setSchoolId(schoolId);
            t.setClassId(classId);
            t.setSectionId(sectionId);
            t.setAcademicYearId(yearId);
            t.setDayOfWeek(dayOfWeek);
            t.setPeriodNumber(periodNumber);
            t.setPeriodName(periodName);
            t.setStartTime(startTime);
            t.setEndTime(endTime);
            t.setSubjectId(subjectId);
            t.setStaffId(staffId);
            t.setRoom(room);
            t.setStatus("ACTIVE");
            timetableEntryRepository.save(t);
        }
    }

    private void seedParentPortalMockData(School school, AcademicYear year, Role parentRole) {
        // 1. Primary Demo Multi-Child Parent (linked to Akhankhya Patel S1 in Grade 10-A & Suraj Sharma TEST006 in Class 6-A)
        seedDemoUser("parent", "parent@school.local", "Mrs. Meera Patel", "Parent@123", parentRole, null, null);
        AppUser parentUser = userRepository.findByUsername("parent").orElse(null);

        Student s1 = studentRepository.findByAdmissionNumber("S1").orElse(null);
        Student test006 = studentRepository.findByAdmissionNumber("TEST006").orElse(null);

        if (parentUser != null) {
            Guardian meera = guardianRepository.findAllByUserId(parentUser.getId()).stream().findFirst().orElseGet(() ->
                    guardianRepository.findByEmailIgnoreCase("parent@school.local").orElseGet(() -> {
                        Guardian g = new Guardian();
                        g.setUserId(parentUser.getId());
                        g.setFullName("Mrs. Meera Patel");
                        g.setRelationType("MOTHER");
                        g.setPhone("9876543210");
                        g.setEmail("parent@school.local");
                        g.setAddress("42 Green Park Avenue, Sector 7");
                        g.setOccupation("Architect");
                        g.setEmergencyContact(true);
                        g.setStatus("ACTIVE");
                        return guardianRepository.save(g);
                    })
            );
            if (meera.getUserId() == null) {
                meera.setUserId(parentUser.getId());
                meera = guardianRepository.save(meera);
            }
            if (s1 != null) {
                ensureGuardianLink(s1.getId(), meera.getId(), "MOTHER", true, true);
            }
            if (test006 != null) {
                ensureGuardianLink(test006.getId(), meera.getId(), "MOTHER", true, true);
            }

            // Second isolated parent account for S2 (Anannya Das)
            seedDemoUser("guardian.s2", "guardian.s2@school.edu", "Mr. Rajesh Das", "Parent@123", parentRole, null, null);
            AppUser secondParent = userRepository.findByUsername("guardian.s2").orElse(null);
            Student s2 = studentRepository.findByAdmissionNumber("S2").orElse(null);
            if (secondParent != null && s2 != null) {
                Guardian das = guardianRepository.findAllByUserId(secondParent.getId()).stream().findFirst().orElseGet(() -> {
                    Guardian g = new Guardian();
                    g.setUserId(secondParent.getId());
                    g.setFullName("Mr. Rajesh Das");
                    g.setRelationType("FATHER");
                    g.setPhone("9876500999");
                    g.setEmail("guardian.s2@school.edu");
                    g.setAddress("18 Lakeview Enclave");
                    g.setOccupation("Civil Engineer");
                    g.setEmergencyContact(true);
                    g.setStatus("ACTIVE");
                    return guardianRepository.save(g);
                });
                ensureGuardianLink(s2.getId(), das.getId(), "FATHER", true, true);
            }

            // 2. Enrich weekly timetable for Grade 10-A and Class 6-A across all weekdays
            seedParentTimetableSlots(school, year, s1, test006);

            // 3. Seed published assessments for Class 6-A and extra Grade 10-A subjects
            seedParentAssessments(school, year, s1, test006);

            // 4. Seed realistic Attendance Records for current month
            seedParentAttendance(s1, test006);

            // 5. Seed Fee Heads, Structures, Invoices, Receipts & Concessions
            seedParentFees(school, year, s1, test006);

            // 6. Seed Calendar Events, Announcements, Student Documents, Leave, PTM, GatePass
            seedParentEngagementRecords(school, year, meera, s1, test006);
        }

        log.info("Ensured Parent Portal multi-child demo data (login: parent / Parent@123).");
    }

    private void ensureGuardianLink(Long studentId, Long guardianId, String relationType, boolean primary, boolean emergency) {
        if (!studentGuardianRepository.existsByStudentIdAndGuardianId(studentId, guardianId)) {
            StudentGuardian link = new StudentGuardian();
            link.setStudentId(studentId);
            link.setGuardianId(guardianId);
            link.setRelationshipType(relationType);
            link.setPrimaryGuardian(primary);
            link.setEmergencyContact(emergency);
            studentGuardianRepository.save(link);
        }
    }

    private void seedParentTimetableSlots(School school, AcademicYear year, Student s1, Student test006) {
        Map<String, Subject> subj = new java.util.HashMap<>();
        subjectRepository.findBySchoolId(school.getId()).forEach(s -> subj.put(s.getName(), s));
        Staff amit = staffRepository.findByEmployeeId("EMP-T001").orElse(null);
        Staff rohan = staffRepository.findByEmployeeId("EMP-T004").orElse(amit);
        Staff priya = staffRepository.findByEmployeeId("EMP-T005").orElse(amit);
        Staff sneha = staffRepository.findByEmployeeId("EMP-T002").orElse(amit);
        Staff neha = staffRepository.findByEmployeeId("EMP-T003").orElse(amit);
        Staff class6Teacher = staffRepository.findAll().stream()
                .filter(st -> "TEACHING".equalsIgnoreCase(st.getStaffCategory()))
                .findFirst().orElse(amit);

        if (s1 != null && s1.getCurrentSectionId() != null && amit != null) {
            Section sec10A = sectionRepository.findById(s1.getCurrentSectionId()).orElse(null);
            if (sec10A != null) {
                String[] days = {"MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"};
                for (String d : days) {
                    if (subj.containsKey("Mathematics")) {
                        ensureTimetable(school.getId(), sec10A.getClassId(), sec10A.getId(), year.getId(),
                                d, 1, "Period 1", "09:00", "09:45", subj.get("Mathematics").getId(), amit.getId(), "Room 101");
                    }
                    if (subj.containsKey("Economics") && rohan != null) {
                        ensureTimetable(school.getId(), sec10A.getClassId(), sec10A.getId(), year.getId(),
                                d, 2, "Period 2", "09:50", "10:35", subj.get("Economics").getId(), rohan.getId(), "Room 101");
                    }
                    if (subj.containsKey("English Lit") && sneha != null) {
                        ensureTimetable(school.getId(), sec10A.getClassId(), sec10A.getId(), year.getId(),
                                d, 3, "Period 3", "10:50", "11:35", subj.get("English Lit").getId(), sneha.getId(), "Room 102");
                    }
                    if (subj.containsKey("Computer Science") && priya != null) {
                        ensureTimetable(school.getId(), sec10A.getClassId(), sec10A.getId(), year.getId(),
                                d, 4, "Period 4", "11:40", "12:25", subj.get("Computer Science").getId(), priya.getId(), "CS Lab");
                    }
                    if (subj.containsKey("Chemistry") && neha != null && !"SATURDAY".equals(d)) {
                        ensureTimetable(school.getId(), sec10A.getClassId(), sec10A.getId(), year.getId(),
                                d, 5, "Period 5", "01:15", "02:00", subj.get("Chemistry").getId(), neha.getId(), "Chem Lab");
                    }
                }
            }
        }

        if (test006 != null && test006.getCurrentSectionId() != null && class6Teacher != null) {
            Section sec6A = sectionRepository.findById(test006.getCurrentSectionId()).orElse(null);
            if (sec6A != null) {
                String[] days = {"MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"};
                for (String d : days) {
                    if (subj.containsKey("General")) {
                        ensureTimetable(school.getId(), sec6A.getClassId(), sec6A.getId(), year.getId(),
                                d, 1, "Period 1", "08:30", "09:15", subj.get("General").getId(), class6Teacher.getId(), "Room 204");
                    }
                    if (subj.containsKey("Mathematics") && amit != null) {
                        ensureTimetable(school.getId(), sec6A.getClassId(), sec6A.getId(), year.getId(),
                                d, 2, "Period 2", "09:20", "10:05", subj.get("Mathematics").getId(), amit.getId(), "Room 204");
                    }
                    if (subj.containsKey("English Lit") && sneha != null) {
                        ensureTimetable(school.getId(), sec6A.getClassId(), sec6A.getId(), year.getId(),
                                d, 3, "Period 3", "10:20", "11:05", subj.get("English Lit").getId(), sneha.getId(), "Room 204");
                    }
                }
            }
        }
    }

    private void seedParentAssessments(School school, AcademicYear year, Student s1, Student test006) {
        Map<String, Subject> subj = new java.util.HashMap<>();
        subjectRepository.findBySchoolId(school.getId()).forEach(s -> subj.put(s.getName(), s));

        if (s1 != null && s1.getCurrentSectionId() != null) {
            Section sec10A = sectionRepository.findById(s1.getCurrentSectionId()).orElse(null);
            if (sec10A != null) {
                if (subj.containsKey("Economics")) {
                    ensureAssessment("Term 1 Economics Evaluation", sec10A.getClassId(), sec10A.getId(),
                            subj.get("Economics").getId(), year.getId(), LocalDate.now().minusDays(12),
                            new BigDecimal("50"), "PUBLISHED");
                }
                if (subj.containsKey("Computer Science")) {
                    ensureAssessment("Python Practical Lab 1", sec10A.getClassId(), sec10A.getId(),
                            subj.get("Computer Science").getId(), year.getId(), LocalDate.now().minusDays(5),
                            new BigDecimal("50"), "PUBLISHED");
                }
            }
        }

        if (test006 != null && test006.getCurrentSectionId() != null) {
            Section sec6A = sectionRepository.findById(test006.getCurrentSectionId()).orElse(null);
            if (sec6A != null) {
                if (subj.containsKey("Mathematics")) {
                    ensureAssessment("Fractions & Decimals Quiz", sec6A.getClassId(), sec6A.getId(),
                            subj.get("Mathematics").getId(), year.getId(), LocalDate.now().minusDays(8),
                            new BigDecimal("50"), "PUBLISHED");
                }
                if (subj.containsKey("English Lit")) {
                    ensureAssessment("Mid-Term English Comprehension", sec6A.getClassId(), sec6A.getId(),
                            subj.get("English Lit").getId(), year.getId(), LocalDate.now().minusDays(2),
                            new BigDecimal("100"), "PUBLISHED");
                }
            }
        }
    }

    private void seedParentAttendance(Student s1, Student test006) {
        Staff marker = staffRepository.findByEmployeeId("EMP-T001")
                .orElseGet(() -> staffRepository.findAll().stream().findFirst().orElse(null));
        if (marker == null) return;

        seedStudentRecentAttendance(s1, marker.getId(), false);
        seedStudentRecentAttendance(test006, marker.getId(), true);
    }

    private void seedStudentRecentAttendance(Student student, Long staffId, boolean markAbsentToday) {
        if (student == null || student.getCurrentSectionId() == null) return;
        Section sec = sectionRepository.findById(student.getCurrentSectionId()).orElse(null);
        if (sec == null) return;
        if (!attendanceRecordRepository.findByStudentIdOrderByAttendanceDateDesc(student.getId()).isEmpty()) return;

        LocalDate cursor = LocalDate.now();
        int seededDays = 0;
        int offset = 0;
        while (seededDays < 12 && offset < 25) {
            LocalDate d = cursor.minusDays(offset++);
            if (d.getDayOfWeek().getValue() == 7) continue; // skip Sunday
            String status = "PRESENT";
            if (seededDays == 0 && markAbsentToday) {
                status = "ABSENT";
            } else if (seededDays == 3) {
                status = "LATE";
            } else if (seededDays == 7) {
                status = "ABSENT";
            }
            AttendanceRecord rec = new AttendanceRecord();
            rec.setStudentId(student.getId());
            rec.setSectionId(sec.getId());
            rec.setAcademicYearId(sec.getAcademicYearId());
            rec.setAttendanceDate(d);
            rec.setStatus(status);
            rec.setMarkedByStaffId(staffId);
            attendanceRecordRepository.save(rec);
            seededDays++;
        }
    }

    private void seedParentFees(School school, AcademicYear year, Student s1, Student test006) {
        FeeHead tuition = getOrCreateFeeHead(school.getId(), "Tuition Fee", "TUIT", "Term academic tuition");
        FeeHead lab = getOrCreateFeeHead(school.getId(), "Lab & Library Fee", "LAB", "Science, computer lab & library access");
        FeeHead transport = getOrCreateFeeHead(school.getId(), "Transport & Activity Fee", "TRANS", "Bus shuttle & co-curriculars");

        if (s1 != null && invoiceRepository.findByStudentId(s1.getId()).isEmpty()) {
            Section sec10A = s1.getCurrentSectionId() == null ? null : sectionRepository.findById(s1.getCurrentSectionId()).orElse(null);
            Long classId = sec10A != null ? sec10A.getClassId() : null;
            FeeStructure fs10 = classId == null ? null : getOrCreateFeeStructure(year.getId(), classId, "GENERAL", "Grade 10 Annual Fee Plan",
                    Map.of(tuition, new BigDecimal("18000.00"), lab, new BigDecimal("3500.00"), transport, new BigDecimal("4500.00")));

            Invoice inv1 = createSeedInvoice(s1.getId(), year.getId(), fs10 != null ? fs10.getId() : null,
                    "INV-" + year.getName().substring(0, 4) + "-S101", LocalDate.now().minusDays(45), LocalDate.now().minusDays(15),
                    List.of(Map.entry(tuition.getId(), new BigDecimal("18000.00")), Map.entry(lab.getId(), new BigDecimal("3500.00"))));

            Payment p1 = new Payment();
            p1.setInvoiceId(inv1.getId());
            p1.setAmount(new BigDecimal("21500.00"));
            p1.setMethod("UPI");
            p1.setPaidOn(LocalDate.now().minusDays(20));
            p1.setReferenceNo("UPI98421104");
            p1 = paymentRepository.save(p1);

            Receipt r1 = new Receipt();
            r1.setPaymentId(p1.getId());
            r1.setReceiptNumber("RCP-" + year.getName().substring(0, 4) + "-1001");
            r1.setIssuedOn(p1.getPaidOn());
            receiptRepository.save(r1);
            inv1.setStatus("PAID");
            invoiceRepository.save(inv1);

            createSeedInvoice(s1.getId(), year.getId(), fs10 != null ? fs10.getId() : null,
                    "INV-" + year.getName().substring(0, 4) + "-S102", LocalDate.now().minusDays(5), LocalDate.now().plusDays(15),
                    List.of(Map.entry(transport.getId(), new BigDecimal("4500.00"))));

            StudentFeeAccount acc = studentFeeAccountRepository.findByStudentIdAndAcademicYearId(s1.getId(), year.getId())
                    .orElseGet(StudentFeeAccount::new);
            acc.setStudentId(s1.getId());
            acc.setAcademicYearId(year.getId());
            acc.setTotalDue(new BigDecimal("26000.00"));
            acc.setTotalPaid(new BigDecimal("21500.00"));
            acc.setConcessionAmount(new BigDecimal("1000.00"));
            acc.setOutstanding(new BigDecimal("3500.00"));
            studentFeeAccountRepository.save(acc);

            if (concessionRepository.findByStudentIdAndAcademicYearId(s1.getId(), year.getId()).isEmpty()) {
                Concession c = new Concession();
                c.setStudentId(s1.getId());
                c.setAcademicYearId(year.getId());
                c.setAmount(new BigDecimal("1000.00"));
                c.setReason("Sibling & Merit Fee Concession");
                concessionRepository.save(c);
            }
        }

        if (test006 != null && invoiceRepository.findByStudentId(test006.getId()).isEmpty()) {
            Section sec6A = test006.getCurrentSectionId() == null ? null : sectionRepository.findById(test006.getCurrentSectionId()).orElse(null);
            Long classId = sec6A != null ? sec6A.getClassId() : null;
            FeeStructure fs6 = classId == null ? null : getOrCreateFeeStructure(year.getId(), classId, "GENERAL", "Class 6 Term Fee Plan",
                    Map.of(tuition, new BigDecimal("12000.00"), lab, new BigDecimal("2000.00")));

            createSeedInvoice(test006.getId(), year.getId(), fs6 != null ? fs6.getId() : null,
                    "INV-" + year.getName().substring(0, 4) + "-T601", LocalDate.now().minusDays(10), LocalDate.now().plusDays(20),
                    List.of(Map.entry(tuition.getId(), new BigDecimal("12000.00")), Map.entry(lab.getId(), new BigDecimal("2000.00"))));

            StudentFeeAccount acc = studentFeeAccountRepository.findByStudentIdAndAcademicYearId(test006.getId(), year.getId())
                    .orElseGet(StudentFeeAccount::new);
            acc.setStudentId(test006.getId());
            acc.setAcademicYearId(year.getId());
            acc.setTotalDue(new BigDecimal("14000.00"));
            acc.setTotalPaid(BigDecimal.ZERO);
            acc.setConcessionAmount(BigDecimal.ZERO);
            acc.setOutstanding(new BigDecimal("14000.00"));
            studentFeeAccountRepository.save(acc);
        }
    }

    private FeeHead getOrCreateFeeHead(Long schoolId, String name, String code, String desc) {
        return feeHeadRepository.findBySchoolId(schoolId).stream()
                .filter(h -> h.getCode().equalsIgnoreCase(code) || h.getName().equalsIgnoreCase(name))
                .findFirst()
                .orElseGet(() -> {
                    FeeHead h = new FeeHead();
                    h.setSchoolId(schoolId);
                    h.setName(name);
                    h.setCode(code);
                    h.setDescription(desc);
                    h.setStatus("ACTIVE");
                    return feeHeadRepository.save(h);
                });
    }

    private FeeStructure getOrCreateFeeStructure(Long yearId, Long classId, String category, String name, Map<FeeHead, BigDecimal> items) {
        return feeStructureRepository.findByAcademicYearIdAndClassIdAndCategory(yearId, classId, category).stream()
                .findFirst()
                .orElseGet(() -> {
                    FeeStructure fs = new FeeStructure();
                    fs.setAcademicYearId(yearId);
                    fs.setClassId(classId);
                    fs.setCategory(category);
                    fs.setName(name);
                    fs.setStatus("ACTIVE");
                    fs = feeStructureRepository.save(fs);
                    for (Map.Entry<FeeHead, BigDecimal> entry : items.entrySet()) {
                        FeeStructureItem it = new FeeStructureItem();
                        it.setFeeStructureId(fs.getId());
                        it.setFeeHeadId(entry.getKey().getId());
                        it.setAmount(entry.getValue());
                        feeStructureItemRepository.save(it);
                    }
                    return fs;
                });
    }

    private Invoice createSeedInvoice(Long studentId, Long yearId, Long fsId, String invNo,
                                    LocalDate issueDate, LocalDate dueDate, List<Map.Entry<Long, BigDecimal>> items) {
        BigDecimal total = items.stream().map(Map.Entry::getValue).reduce(BigDecimal.ZERO, BigDecimal::add);
        Invoice inv = new Invoice();
        inv.setStudentId(studentId);
        inv.setAcademicYearId(yearId);
        inv.setFeeStructureId(fsId);
        inv.setInvoiceNumber(invNo);
        inv.setIssueDate(issueDate);
        inv.setDueDate(dueDate);
        inv.setTotalAmount(total);
        inv.setStatus("UNPAID");
        inv = invoiceRepository.save(inv);
        for (Map.Entry<Long, BigDecimal> entry : items) {
            InvoiceItem item = new InvoiceItem();
            item.setInvoiceId(inv.getId());
            item.setFeeHeadId(entry.getKey());
            item.setAmount(entry.getValue());
            invoiceItemRepository.save(item);
        }
        return inv;
    }

    private void seedParentEngagementRecords(School school, AcademicYear year, Guardian guardian, Student s1, Student test006) {
        if (calendarEventRepository.findByAcademicYearId(year.getId()).isEmpty()) {
            createCalendarEvent(year.getId(), "Winter Break Holiday", "HOLIDAY", LocalDate.now().plusDays(9), LocalDate.now().plusDays(14), "School closed for winter vacation.");
            createCalendarEvent(year.getId(), "Annual Science & Math Exhibition", "EVENT", LocalDate.now().plusDays(18), LocalDate.now().plusDays(18), "Parents are invited between 10:00 AM and 2:00 PM.");
            createCalendarEvent(year.getId(), "Parent-Teacher Conference (Term 1)", "MEETING", LocalDate.now().plusDays(5), LocalDate.now().plusDays(5), "Book your 15-minute slot via the Parent Portal.");
        }

        if (schoolAnnouncementRepository.findBySchoolIdOrderByPublishedAtDesc(school.getId()).isEmpty()) {
            createAnnouncement(school.getId(), null, "Parent-Teacher Meeting Slot Booking Open",
                    "PTM slots for Term 1 review are now open. Please reserve your preferred time slot with class & subject teachers.",
                    "EVENT", "Principal Office");
            createAnnouncement(school.getId(), null, "Winter Uniform Transition Notice",
                    "All students are requested to wear full winter school uniform starting Monday.",
                    "GENERAL", "School Administration");
            if (s1 != null && s1.getCurrentSectionId() != null) {
                sectionRepository.findById(s1.getCurrentSectionId()).ifPresent(sec ->
                        createAnnouncement(school.getId(), sec.getClassId(), "Grade 10 Mathematics Board Prep Workshop",
                                "Extra problem-solving session scheduled this Saturday 10:00 AM - 11:30 AM in Room 101.",
                                "ACADEMIC", "Mr. Amit Sharma"));
            }
        }

        if (s1 != null) {
            if (studentDocumentRepository.findByStudentId(s1.getId()).isEmpty()) {
                StudentDocument doc = new StudentDocument();
                doc.setStudentId(s1.getId());
                doc.setDocumentType("REPORT_CARD");
                doc.setFileName("Grade10_UnitTest1_ReportCard.pdf");
                doc.setFileUrl("/documents/s1-unit-test-1.pdf");
                studentDocumentRepository.save(doc);
            }
            if (leaveRequestRepository.findByStudentIdOrderByCreatedAtDesc(s1.getId()).isEmpty()) {
                LeaveRequest lr = new LeaveRequest();
                lr.setGuardianId(guardian.getId());
                lr.setStudentId(s1.getId());
                lr.setLeaveType("SICK");
                lr.setStartDate(LocalDate.now().minusDays(7));
                lr.setEndDate(LocalDate.now().minusDays(7));
                lr.setReason("Seasonal cold and fever, rested at home.");
                lr.setStatus("APPROVED");
                lr.setTeacherRemarks("Approved by Mr. Amit Sharma");
                leaveRequestRepository.save(lr);
            }
            if (gatePassRequestRepository.findByStudentIdOrderByCreatedAtDesc(s1.getId()).isEmpty()) {
                GatePassRequest gp = new GatePassRequest();
                gp.setGuardianId(guardian.getId());
                gp.setStudentId(s1.getId());
                gp.setPickupDate(LocalDate.now().plusDays(2));
                gp.setPickupTime("01:30 PM");
                gp.setPickupPersonName("Mrs. Meera Patel");
                gp.setPickupPersonRelation("Mother");
                gp.setReason("Dental appointment after lunch break.");
                gp.setVerificationCode("482910");
                gp.setStatus("ACTIVE");
                gatePassRequestRepository.save(gp);
            }
            Staff amit = staffRepository.findByEmployeeId("EMP-T001").orElse(null);
            if (amit != null && ptmSlotBookingRepository.findByStudentIdOrderBySlotDateAsc(s1.getId()).isEmpty()) {
                PtmSlotBooking booking = new PtmSlotBooking();
                booking.setGuardianId(guardian.getId());
                booking.setStudentId(s1.getId());
                booking.setStaffId(amit.getId());
                booking.setSlotDate(LocalDate.now().plusDays(5));
                booking.setTimeSlot("10:00 AM - 10:15 AM");
                booking.setMode("IN_PERSON");
                booking.setTopic("Mid-Term Mathematics Performance Review");
                booking.setStatus("CONFIRMED");
                ptmSlotBookingRepository.save(booking);
            }
        }
    }

    private void createCalendarEvent(Long yearId, String title, String type, LocalDate start, LocalDate end, String desc) {
        CalendarEvent ev = new CalendarEvent();
        ev.setAcademicYearId(yearId);
        ev.setTitle(title);
        ev.setEventType(type);
        ev.setStartDate(start);
        ev.setEndDate(end);
        ev.setDescription(desc);
        ev.setStatus("ACTIVE");
        calendarEventRepository.save(ev);
    }

    private void createAnnouncement(Long schoolId, Long classId, String title, String msg, String cat, String pubBy) {
        SchoolAnnouncement a = new SchoolAnnouncement();
        a.setSchoolId(schoolId);
        a.setClassId(classId);
        a.setTitle(title);
        a.setMessage(msg);
        a.setCategory(cat);
        a.setPublishedBy(pubBy);
        schoolAnnouncementRepository.save(a);
    }
}
