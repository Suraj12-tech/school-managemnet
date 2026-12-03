import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import BulkImportModal from "../components/BulkImportModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";
import { exportCsv } from "../utils/exportCsv.js";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import FormField from "../components/FormField.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";

const emptyForm = {
  admissionNumber: "", firstName: "", lastName: "", dateOfBirth: "", gender: "",
  email: "", phone: "", academicYearId: "", classId: "", sectionId: "", status: "ACTIVE"
};
const naturalSort = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function compareNames(left, right) {
  return naturalSort.compare(left.name || "", right.name || "")
    || naturalSort.compare(String(left.id), String(right.id));
}

export default function StudentsPage() {
  const confirm = useConfirmation();
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [years, setYears] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [optionsError, setOptionsError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatusId, setChangingStatusId] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");
    setOptionsError("");
    try {
      const studentResult = await api("/api/students");
      setStudents(Array.isArray(studentResult) ? studentResult : []);
      const [classResult, sectionResult, yearResult] = await Promise.allSettled([
        api("/api/classes"), api("/api/sections"), api("/api/academic-years")
      ]);
      const optionErrors = [];
      if (classResult.status === "fulfilled") setClasses(Array.isArray(classResult.value) ? classResult.value : []);
      else optionErrors.push(`classes: ${classResult.reason.message}`);
      if (sectionResult.status === "fulfilled") setSections(Array.isArray(sectionResult.value) ? sectionResult.value : []);
      else optionErrors.push(`sections: ${sectionResult.reason.message}`);
      if (yearResult.status === "fulfilled") setYears(Array.isArray(yearResult.value) ? yearResult.value : []);
      else optionErrors.push(`academic years: ${yearResult.reason.message}`);
      if (optionErrors.length) setOptionsError(`Some class or year filters may be incomplete (${optionErrors.join("; ")}).`);
    } catch (err) {
      setError(err.message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [loadAttempt]);

  const sectionById = useMemo(
    () => new Map(sections.map((item) => [String(item.id), item])),
    [sections]
  );
  const classById = useMemo(
    () => new Map(classes.map((item) => [String(item.id), item])),
    [classes]
  );
  const availableClasses = useMemo(() => {
    const sectionClasses = sections
      .filter((item) => yearFilter === "ALL" || String(item.academicYearId) === yearFilter)
      .map((item) => classById.get(String(item.classId)))
      .filter(Boolean);
    const uniqueClasses = new Map(sectionClasses.map((item) => [String(item.id), item]));
    return Array.from(uniqueClasses.values()).sort(compareNames);
  }, [sections, classById, yearFilter]);
  const availableSections = useMemo(
    () => sections
      .filter((item) => (yearFilter === "ALL" || String(item.academicYearId) === yearFilter)
        && (classFilter === "ALL" || String(item.classId) === classFilter))
      .slice()
      .sort((left, right) => naturalSort.compare(left.name || "", right.name || "")
        || naturalSort.compare(String(left.id), String(right.id))),
    [sections, yearFilter, classFilter]
  );
  const visibleStudents = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    return students.filter((student) => {
      const studentSection = student.currentSectionId == null
        ? null
        : sectionById.get(String(student.currentSectionId));
      const matchesSearch = `${student.admissionNumber || ""} ${student.firstName || ""} ${student.lastName || ""}`
        .toLowerCase()
        .includes(searchTerm);
      const matchesStatus = statusFilter === "ALL" || student.status === statusFilter;
      const matchesYear = yearFilter === "ALL"
        || (studentSection && String(studentSection.academicYearId) === yearFilter);
      const matchesClass = classFilter === "ALL"
        || (studentSection && String(studentSection.classId) === classFilter);
      const matchesSection = sectionFilter === "ALL"
        || (studentSection && String(studentSection.id) === sectionFilter);
      return matchesSearch && matchesStatus && matchesYear && matchesClass && matchesSection;
    });
  }, [students, sectionById, query, statusFilter, yearFilter, classFilter, sectionFilter]);
  const activeCount = students.filter((student) => student.status === "ACTIVE").length;
  const inactiveCount = students.filter((student) => student.status === "INACTIVE").length;
  const studentImportKeys = new Set(students.map((student) => String(student.admissionNumber || "").trim().toLowerCase()));

  function resetFilters() {
    setQuery("");
    setYearFilter("ALL");
    setClassFilter("ALL");
    setSectionFilter("ALL");
    setStatusFilter("ALL");
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
  }

  async function save(event) {
    event.preventDefault();
    setFormError("");
    setError("");
    setMessage("");
    const enrollmentFields = [form.academicYearId, form.classId, form.sectionId];
    const selectedEnrollmentFields = enrollmentFields.filter(Boolean);
    if (!editingId && selectedEnrollmentFields.length > 0 && selectedEnrollmentFields.length < enrollmentFields.length) {
      setFormError("Choose the academic year, class, and section together, or leave all three blank.");
      return;
    }
    if (!editingId && form.sectionId) {
      const selectedSection = sectionById.get(String(form.sectionId));
      if (!selectedSection
        || String(selectedSection.classId) !== String(form.classId)
        || String(selectedSection.academicYearId) !== String(form.academicYearId)) {
        setFormError("Choose a section that belongs to the selected class and academic year.");
        return;
      }
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        dateOfBirth: form.dateOfBirth || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
        academicYearId: form.academicYearId ? Number(form.academicYearId) : undefined,
        classId: form.classId ? Number(form.classId) : undefined,
        sectionId: form.sectionId ? Number(form.sectionId) : undefined
      };
      await api(editingId ? `/api/students/${editingId}` : "/api/students", editingId ? "PUT" : "POST", payload);
      const wasEditing = Boolean(editingId);
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setMessage(wasEditing ? "Student details saved." : "Student added.");
      await load(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function edit(student) {
    setEditingId(student.id);
    setForm({
      admissionNumber: student.admissionNumber || "",
      firstName: student.firstName || "",
      lastName: student.lastName || "",
      dateOfBirth: student.dateOfBirth || "",
      gender: student.gender || "",
      email: student.email || "",
      phone: student.phone || "",
      academicYearId: "",
      classId: "",
      sectionId: "",
      status: student.status || "ACTIVE"
    });
    setFormError("");
    setShowForm(true);
  }

  async function toggleStatus(student) {
    if (changingStatusId === student.id) return;
    const nextStatus = student.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const accepted = await confirm({
      title: `${nextStatus === "ACTIVE" ? "Activate" : "Deactivate"} ${student.firstName} ${student.lastName}?`,
      message: nextStatus === "ACTIVE"
        ? "This student will be marked active again."
        : "This student will be marked inactive. Their saved records and enrollment will not be removed.",
      confirmLabel: nextStatus === "ACTIVE" ? "Activate student" : "Deactivate student",
      destructive: nextStatus === "INACTIVE"
    });
    if (!accepted) return;

    setChangingStatusId(student.id);
    setError("");
    setMessage("");
    try {
      await api(`/api/students/${student.id}/status`, "PATCH", { status: nextStatus });
      setMessage(`Student ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}.`);
      await load(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setChangingStatusId(null);
    }
  }

  function mapImportedStudent(row) {
    const payload = {
      admissionNumber: row.admissionNumber?.trim(),
      firstName: row.firstName?.trim(),
      lastName: row.lastName?.trim(),
      dateOfBirth: row.dateOfBirth?.trim() || undefined,
      gender: row.gender?.trim() || undefined,
      email: row.email?.trim() || undefined,
      phone: row.phone?.trim() || undefined,
      status: row.status?.trim() || "ACTIVE"
    };
    const enrollmentFields = ["academicYearId", "classId", "sectionId"];
    const providedEnrollment = enrollmentFields.filter((field) => row[field]?.trim());
    if (providedEnrollment.length && providedEnrollment.length !== enrollmentFields.length) {
      throw new Error("academicYearId, classId, and sectionId must be provided together");
    }
    enrollmentFields.forEach((field) => {
      if (row[field]?.trim()) payload[field] = Number(row[field]);
    });
    return payload;
  }

  const exportVisibleStudents = () => exportCsv("students.csv", visibleStudents.map((student) => {
    const studentSection = student.currentSectionId == null
      ? null
      : sectionById.get(String(student.currentSectionId));
    const studentClass = studentSection ? classById.get(String(studentSection.classId)) : null;
    return {
      admissionNumber: student.admissionNumber,
      firstName: student.firstName,
      lastName: student.lastName,
      class: studentClass?.name || "Not Assigned",
      section: studentSection?.name || "Not Assigned",
      status: student.status
    };
  }));

  return (
    <div className="students-management-page">
      <PageHeader
        title="Students"
        description="Manage student details, enrollment and account status."
        actions={<>
          <button type="button" onClick={openCreate}>Add Student</button>
          <button type="button" className="secondary" onClick={() => setShowImport(true)}>Import CSV</button>
        </>}
      />

      {message && <p className="ok students-notice" role="status" aria-live="polite">{message}</p>}
      {error && <ErrorState title="Student information could not be loaded or updated" message={error} onRetry={() => load()} />}
      {optionsError && <p className="students-options-warning" role="status">{optionsError}</p>}

      <section className="student-summary" aria-label="Student summary">
        <article className="card student-summary-card">
          <span>Total Students</span>
          <strong>{loading ? "—" : students.length}</strong>
        </article>
        <article className="card student-summary-card">
          <span>Active Students</span>
          <strong>{loading ? "—" : activeCount}</strong>
        </article>
        <article className="card student-summary-card">
          <span>Inactive Students</span>
          <strong>{loading ? "—" : inactiveCount}</strong>
        </article>
      </section>

      <section className="card students-toolbar" aria-label="Search and filter students">
        <FormField label="Search students">
          <input
            type="search"
            placeholder="Name or admission number"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </FormField>
        <FormField label="Academic year">
          <select
            value={yearFilter}
            onChange={(event) => {
              setYearFilter(event.target.value);
              setClassFilter("ALL");
              setSectionFilter("ALL");
            }}
          >
            <option value="ALL">All academic years</option>
            {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
          </select>
        </FormField>
        <FormField label="Class">
          <select
            value={classFilter}
            disabled={Boolean(optionsError)}
            onChange={(event) => {
              setClassFilter(event.target.value);
              setSectionFilter("ALL");
            }}
          >
            <option value="ALL">All classes</option>
            {availableClasses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </FormField>
        <FormField label="Section">
          <select
            value={sectionFilter}
            onChange={(event) => setSectionFilter(event.target.value)}
            disabled={classFilter === "ALL" || Boolean(optionsError)}
          >
            <option value="ALL">{classFilter === "ALL" ? "Choose a class first" : "All sections"}</option>
            {availableSections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </FormField>
        <FormField label="Student status">
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </FormField>
        <div className="students-toolbar-actions">
          <button type="button" className="secondary" onClick={resetFilters}>Reset filters</button>
          <button type="button" className="secondary" onClick={exportVisibleStudents} disabled={!visibleStudents.length}>
            Export CSV
          </button>
        </div>
      </section>

      <section className="card students-table-section" aria-labelledby="student-list-heading">
        <div className="students-table-heading">
          <div>
            <h2 id="student-list-heading">Student list</h2>
            <p>{visibleStudents.length} {visibleStudents.length === 1 ? "student" : "students"} shown</p>
          </div>
        </div>
        {loading ? (
          <LoadingState>Loading students...</LoadingState>
        ) : error && !students.length ? null : students.length === 0 ? (
          <EmptyState
            title="No students yet"
            message="Add a student or import a CSV file to get started."
            action={<button type="button" onClick={openCreate}>Add Student</button>}
          />
        ) : visibleStudents.length === 0 ? (
          <EmptyState title="No students match these filters" message="Try changing your search or filters." />
        ) : (
          <TableWrap label="Student list">
            <table className="students-table">
              <thead>
                <tr>
                  <th scope="col">Admission Number</th>
                  <th scope="col">Student Name</th>
                  <th scope="col">Class</th>
                  <th scope="col">Section</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((student) => {
                  const currentSection = student.currentSectionId == null
                    ? null
                    : sectionById.get(String(student.currentSectionId));
                  const currentClass = currentSection
                    ? classById.get(String(currentSection.classId))
                    : null;
                  return (
                    <tr key={student.id}>
                      <td><span className="student-admission-number">{student.admissionNumber || "Not provided"}</span></td>
                      <td>
                        <Link className="student-name-link" to={`/students/${student.id}`}>
                          {[student.firstName, student.lastName].filter(Boolean).join(" ") || "Name not provided"}
                        </Link>
                      </td>
                      <td>{currentClass?.name || "Not Assigned"}</td>
                      <td>{currentSection?.name || "Not Assigned"}</td>
                      <td><StatusBadge value={student.status} /></td>
                      <td className="student-row-actions">
                        <Link to={`/students/${student.id}`}>View</Link>
                        <button type="button" className="secondary" onClick={() => edit(student)}>Edit</button>
                        <details className="student-more-actions">
                          <summary aria-label={`More actions for ${student.firstName} ${student.lastName}`}>More</summary>
                          <div>
                            <button
                              type="button"
                              className={student.status === "ACTIVE" ? "danger" : ""}
                              disabled={changingStatusId === student.id}
                              onClick={() => toggleStatus(student)}
                            >
                              {changingStatusId === student.id
                                ? "Updating..."
                                : student.status === "ACTIVE" ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </details>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>

      <ActionModal open={showForm} title={editingId ? "Edit student" : "Add a student"} onClose={closeForm}>
        <form className="card form-card student-form" onSubmit={save}>
          <FormField label="Admission number" required>
            <input required value={form.admissionNumber} onChange={(event) => setForm({ ...form, admissionNumber: event.target.value })} />
          </FormField>
          <FormField label="First name" required>
            <input required value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} />
          </FormField>
          <FormField label="Last name" required>
            <input required value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} />
          </FormField>
          <FormField label="Date of birth">
            <input type="date" max={today} value={form.dateOfBirth} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })} />
          </FormField>
          <FormField label="Gender">
            <select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}>
              <option value="">Select gender</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </FormField>
          <FormField label="Email (Optional)">
            <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </FormField>
          <FormField label="Mobile (Optional)">
            <input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </FormField>
          {!editingId && (
            <>
              <FormField label="Academic year (Optional)">
                <select
                  value={form.academicYearId}
                  onChange={(event) => setForm({ ...form, academicYearId: event.target.value, classId: "", sectionId: "" })}
                >
                  <option value="">Choose an academic year</option>
                  {years.filter((year) => year.status !== "ARCHIVED").map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
                </select>
              </FormField>
              <FormField label="Class (Optional)">
                <select value={form.classId} onChange={(event) => setForm({ ...form, classId: event.target.value, sectionId: "" })}>
                  <option value="">Choose a class</option>
                  {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </FormField>
              <FormField label="Section (Optional)">
                <select value={form.sectionId} onChange={(event) => setForm({ ...form, sectionId: event.target.value })}>
                  <option value="">Choose a section</option>
                  {sections.filter((item) =>
                    (!form.classId || String(item.classId) === String(form.classId))
                    && (!form.academicYearId || String(item.academicYearId) === String(form.academicYearId))
                  ).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </FormField>
            </>
          )}
          <FormField label="Student status">
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </FormField>
          {formError && <ErrorState title="Student was not saved" message={formError} />}
          <div className="student-form-actions">
            <button type="submit" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add student"}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={saving}>Cancel</button>
          </div>
        </form>
      </ActionModal>

      <BulkImportModal
        open={showImport}
        onClose={() => {
          setShowImport(false);
          load();
        }}
        title="Import students"
        columns={["admissionNumber", "firstName", "lastName", "dateOfBirth", "gender", "email", "phone", "status", "academicYearId", "classId", "sectionId"]}
        requiredColumns={["admissionNumber", "firstName", "lastName"]}
        existingKeys={studentImportKeys}
        keyOf={(row) => row.admissionNumber?.trim().toLowerCase()}
        mapRow={mapImportedStudent}
        createRow={(payload) => api("/api/students", "POST", payload)}
      />
    </div>
  );
}
