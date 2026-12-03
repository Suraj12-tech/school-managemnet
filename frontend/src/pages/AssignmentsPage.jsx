import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import FormField from "../components/FormField.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";

const emptyForm = {
  staffId: "", subjectId: "", classId: "", sectionId: "", academicYearId: "",
  assignmentType: "SUBJECT_TEACHER", status: "ACTIVE"
};
const naturalSort = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function compareByName(left, right) {
  return naturalSort.compare(left || "", right || "");
}

function assignmentTypeLabel(type) {
  return type === "CLASS_TEACHER" ? "Class Teacher" : "Subject Teacher";
}

export default function AssignmentsPage() {
  const confirm = useConfirmation();
  const [rows, setRows] = useState([]);
  const [staff, setStaff] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [years, setYears] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [query, setQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatusId, setChangingStatusId] = useState(null);
  const [unassigningId, setUnassigningId] = useState(null);

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const [assignmentData, staffData, subjectData, classData, sectionData, yearData] = await Promise.all([
        api("/api/teacher-assignments"), api("/api/staff"), api("/api/subjects"),
        api("/api/classes"), api("/api/sections"), api("/api/academic-years")
      ]);
      setRows(Array.isArray(assignmentData) ? assignmentData : []);
      setStaff(Array.isArray(staffData) ? staffData : []);
      setSubjects(Array.isArray(subjectData) ? subjectData : []);
      setClasses(Array.isArray(classData) ? classData : []);
      setSections(Array.isArray(sectionData) ? sectionData : []);
      setYears(Array.isArray(yearData) ? yearData : []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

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
    const existing = editingId ? rows.find((row) => row.id === editingId) : null;
    if (existing && existing.status !== form.status) {
      const accepted = await confirm({
        title: `${form.status === "ACTIVE" ? "Activate" : "Deactivate"} assignment?`,
        message: form.status === "ACTIVE"
          ? "This teacher assignment will be activated."
          : "This teacher assignment will be deactivated but not removed.",
        confirmLabel: `${form.status === "ACTIVE" ? "Activate" : "Deactivate"} assignment`,
        destructive: form.status === "INACTIVE"
      });
      if (!accepted) return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        staffId: Number(form.staffId),
        subjectId: form.assignmentType === "CLASS_TEACHER" ? undefined : Number(form.subjectId),
        classId: Number(form.classId),
        sectionId: form.sectionId ? Number(form.sectionId) : undefined,
        academicYearId: Number(form.academicYearId)
      };
      await api(editingId ? `/api/teacher-assignments/${editingId}` : "/api/teacher-assignments",
        editingId ? "PUT" : "POST", payload);
      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
      setMessage(editingId ? "Assignment updated." : "Teacher assigned.");
      await load(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function edit(row) {
    setEditingId(row.id);
    setForm({
      staffId: String(row.staffId), subjectId: row.subjectId ? String(row.subjectId) : "",
      classId: String(row.classId), sectionId: row.sectionId ? String(row.sectionId) : "",
      academicYearId: String(row.academicYearId), assignmentType: row.assignmentType || "SUBJECT_TEACHER",
      status: row.status || "ACTIVE"
    });
    setFormError("");
    setShowForm(true);
  }

  async function setStatus(row, status) {
    if (changingStatusId === row.id) return;
    const accepted = await confirm({
      title: `${status === "ACTIVE" ? "Activate" : "Deactivate"} assignment?`,
      message: status === "ACTIVE"
        ? `Reactivate ${row.teacherName || "this teacher"}'s ${assignmentTypeLabel(row.assignmentType).toLowerCase()} assignment?`
        : `Deactivate ${row.teacherName || "this teacher"}'s ${assignmentTypeLabel(row.assignmentType).toLowerCase()} assignment? It can be activated again later.`,
      confirmLabel: `${status === "ACTIVE" ? "Activate" : "Deactivate"} assignment`,
      destructive: status === "INACTIVE"
    });
    if (!accepted) return;

    setChangingStatusId(row.id);
    setError("");
    setMessage("");
    try {
      await api(`/api/teacher-assignments/${row.id}/status`, "PATCH", { status });
      setMessage(`Assignment ${status === "ACTIVE" ? "activated" : "deactivated"}.`);
      await load(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setChangingStatusId(null);
    }
  }

  async function unassign(row) {
    if (unassigningId === row.id) return;
    if (!await confirm({
      title: "Unassign teacher?",
      message: `Remove ${row.teacherName || "this teacher"} from this assignment? The assignment will be removed.`,
      confirmLabel: "Unassign",
      destructive: true
    })) return;
    setUnassigningId(row.id);
    setError("");
    setMessage("");
    try {
      await api(`/api/teacher-assignments/${row.id}`, "DELETE");
      setMessage("Teacher unassigned.");
      await load(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setUnassigningId(null);
    }
  }

  const filteredSections = sections.filter((section) =>
    (!form.classId || String(section.classId) === String(form.classId))
    && (!form.academicYearId || String(section.academicYearId) === String(form.academicYearId))
  );
  const searchTerm = query.trim().toLowerCase();
  const visibleRows = useMemo(() => rows.filter((row) => {
    const searchable = `${row.teacherName || ""} ${row.subjectName || ""} ${row.className || ""} ${row.sectionName || ""} ${row.academicYearName || ""}`
      .toLowerCase();
    return searchable.includes(searchTerm)
      && (yearFilter === "ALL" || String(row.academicYearId) === yearFilter)
      && (typeFilter === "ALL" || row.assignmentType === typeFilter)
      && (statusFilter === "ALL" || row.status === statusFilter);
  }).slice().sort((left, right) =>
    compareByName(left.academicYearName, right.academicYearName)
    || Number(left.academicYearId) - Number(right.academicYearId)
    || compareByName(left.className, right.className)
    || Number(left.classId) - Number(right.classId)
    || compareByName(left.sectionName, right.sectionName)
    || Number(left.sectionId || 0) - Number(right.sectionId || 0)
    || (left.assignmentType === right.assignmentType ? 0 : left.assignmentType === "CLASS_TEACHER" ? -1 : 1)
    || compareByName(left.teacherName, right.teacherName)
    || Number(left.id) - Number(right.id)
  ), [rows, searchTerm, yearFilter, typeFilter, statusFilter]);

  function resetFilters() {
    setQuery("");
    setYearFilter("ALL");
    setTypeFilter("ALL");
    setStatusFilter("ALL");
  }

  return (
    <div className="assignments-management-page">
      <PageHeader
        title="Teacher Assignments"
        description="Assign subject and class teachers for each academic year."
        actions={<button type="button" onClick={openCreate}>Assign Teacher</button>}
      />
      {message && <p className="ok assignments-notice" role="status" aria-live="polite">{message}</p>}
      {error && <ErrorState title="Teacher assignments could not be loaded or updated" message={error} onRetry={() => load()} />}
      <p className="assignments-guidance">
        Subject teachers require a subject. Class teachers are assigned to one section.
      </p>

      <section className="card assignments-toolbar" aria-label="Search and filter assignments">
        <FormField label="Search assignments">
          <input type="search" placeholder="Teacher, subject, class, or section" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </FormField>
        <FormField label="Academic year">
          <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}>
            <option value="ALL">All academic years</option>
            {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
          </select>
        </FormField>
        <FormField label="Assignment type">
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="ALL">All types</option>
            <option value="CLASS_TEACHER">Class Teacher</option>
            <option value="SUBJECT_TEACHER">Subject Teacher</option>
          </select>
        </FormField>
        <FormField label="Status">
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </FormField>
        <button type="button" className="secondary assignments-reset" onClick={resetFilters}>Reset filters</button>
      </section>

      <ActionModal open={showForm} title={editingId ? "Edit assignment" : "Assign teacher"} onClose={closeForm}>
        <form className="card form-card assignments-form" onSubmit={save}>
          {formError && <ErrorState title="Assignment could not be saved" message={formError} />}
          <p className="assignments-form-guidance">
            Subject teachers need a subject. Class teachers must be assigned to one section.
          </p>
          <FormField label="Assignment type" required>
            <select required value={form.assignmentType}
              onChange={(event) => setForm({ ...form, assignmentType: event.target.value, subjectId: "" })}>
              <option value="SUBJECT_TEACHER">Subject Teacher</option>
              <option value="CLASS_TEACHER">Class Teacher</option>
            </select>
          </FormField>
          <FormField label="Teacher" required>
            <select required value={form.staffId} onChange={(event) => setForm({ ...form, staffId: event.target.value })}>
              <option value="">Choose a teacher</option>
              {staff.filter((item) => item.status === "ACTIVE" && item.staffCategory === "TEACHING").map((item) =>
                <option key={item.id} value={item.id}>{item.fullName}</option>)}
            </select>
          </FormField>
          {form.assignmentType === "SUBJECT_TEACHER" && (
            <FormField label="Subject" required>
              <select required value={form.subjectId} onChange={(event) => setForm({ ...form, subjectId: event.target.value })}>
                <option value="">Choose a subject</option>
                {subjects.filter((item) => item.status === "ACTIVE").map((item) =>
                  <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </FormField>
          )}
          <FormField label="Academic year" required>
            <select required value={form.academicYearId}
              onChange={(event) => setForm({ ...form, academicYearId: event.target.value, sectionId: "" })}>
              <option value="">Choose an academic year</option>
              {years.filter((item) => item.status === "ACTIVE").map((item) =>
                <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </FormField>
          <FormField label="Class" required>
            <select required value={form.classId}
              onChange={(event) => setForm({ ...form, classId: event.target.value, sectionId: "" })}>
              <option value="">Choose a class</option>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </FormField>
          <FormField label={`Section${form.assignmentType === "CLASS_TEACHER" ? "" : " (optional)"}`}
            required={form.assignmentType === "CLASS_TEACHER"}>
            <select required={form.assignmentType === "CLASS_TEACHER"} value={form.sectionId}
              onChange={(event) => setForm({ ...form, sectionId: event.target.value })}>
              <option value="">{form.assignmentType === "CLASS_TEACHER" ? "Choose a section" : "All sections"}</option>
              {filteredSections.filter((item) => item.status === "ACTIVE").map((item) =>
                <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </FormField>
          <FormField label="Status">
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
          </FormField>
          <div className="assignments-form-actions">
            <button type="submit" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Assign teacher"}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={saving}>Cancel</button>
          </div>
        </form>
      </ActionModal>

      <section className="card assignments-table-section" aria-labelledby="assignment-list-heading">
        <div className="assignments-table-heading">
          <div>
            <h2 id="assignment-list-heading">Assignment list</h2>
            <p>{visibleRows.length} {visibleRows.length === 1 ? "assignment" : "assignments"} shown</p>
          </div>
        </div>
        {loading ? (
          <LoadingState>Loading teacher assignments...</LoadingState>
        ) : error && !rows.length ? null : rows.length === 0 ? (
          <EmptyState title="No teacher assignments yet" message="Assign a teacher to a subject or class section."
            action={<button type="button" onClick={openCreate}>Assign Teacher</button>} />
        ) : visibleRows.length === 0 ? (
          <EmptyState title="No assignments match these filters" message="Try changing your search or filters." />
        ) : (
          <TableWrap label="Teacher assignments">
            <table className="assignments-table">
              <thead>
                <tr>
                  <th scope="col">Teacher</th><th scope="col">Subject</th>
                  <th scope="col">Class</th><th scope="col">Section</th>
                  <th scope="col">Academic year</th><th scope="col">Assignment type</th>
                  <th scope="col">Status</th><th scope="col"><span className="assignments-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.id} className={row.assignmentType === "CLASS_TEACHER" ? "class-teacher-row" : "subject-teacher-row"}>
                    <td><span className="assignment-teacher-name">{row.teacherName || `#${row.staffId}`}</span></td>
                    <td>{row.assignmentType === "CLASS_TEACHER" ? "Not Required" : row.subjectName || "Not Assigned"}</td>
                    <td>{row.className || `#${row.classId}`}</td>
                    <td>{row.sectionName || (row.sectionId ? `#${row.sectionId}` : "All sections")}</td>
                    <td>{row.academicYearName || `#${row.academicYearId}`}</td>
                    <td>
                      <span className={`assignment-type-badge ${row.assignmentType === "CLASS_TEACHER" ? "class-teacher" : "subject-teacher"}`}>
                        {assignmentTypeLabel(row.assignmentType)}
                      </span>
                    </td>
                    <td><StatusBadge value={row.status} /></td>
                    <td>
                      <div className="assignment-row-actions">
                        <button type="button" className="secondary" onClick={() => edit(row)}>Edit</button>
                        <details className="assignment-more-actions">
                          <summary aria-label={`More actions for ${row.teacherName || "teacher"} assignment`}>More</summary>
                          <div>
                            <button type="button" disabled={changingStatusId === row.id}
                              onClick={() => setStatus(row, row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}>
                              {row.status === "ACTIVE" ? "Deactivate" : "Activate"}
                            </button>
                            <button type="button" className="danger" disabled={unassigningId === row.id}
                              onClick={() => unassign(row)}>
                              {unassigningId === row.id ? "Unassigning..." : "Unassign"}
                            </button>
                          </div>
                        </details>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>
    </div>
  );
}
