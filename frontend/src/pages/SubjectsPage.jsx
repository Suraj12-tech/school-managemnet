import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";
import FormField from "../components/FormField.jsx";
import TableWrap from "../components/TableWrap.jsx";

const emptyDepartment = { name: "", code: "", description: "", status: "ACTIVE" };
const emptySubject = { name: "", code: "", departmentId: "", description: "", status: "ACTIVE" };
const naturalSort = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function compareNames(left, right) {
  return naturalSort.compare(left.name || "", right.name || "")
    || naturalSort.compare(String(left.id), String(right.id));
}

export default function SubjectsPage() {
  const confirm = useConfirmation();
  const [departments, setDepartments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [department, setDepartment] = useState(emptyDepartment);
  const [subject, setSubject] = useState(emptySubject);
  const [editingDepartmentId, setEditingDepartmentId] = useState(null);
  const [editingSubjectId, setEditingSubjectId] = useState(null);
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [mapping, setMapping] = useState({ classId: "", academicYearId: "" });
  const [mappingError, setMappingError] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingDepartment, setSavingDepartment] = useState(false);
  const [savingSubject, setSavingSubject] = useState(false);
  const [savingMapping, setSavingMapping] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showDepartmentForm, setShowDepartmentForm] = useState(false);
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const [departmentData, subjectData, classData, yearData] = await Promise.all([
        api("/api/departments"),
        api("/api/subjects"),
        api("/api/classes"),
        api("/api/academic-years")
      ]);
      setDepartments(Array.isArray(departmentData) ? departmentData : []);
      setSubjects(Array.isArray(subjectData) ? subjectData : []);
      setClasses(Array.isArray(classData) ? classData : []);
      setYears(Array.isArray(yearData) ? yearData : []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [loadAttempt]);

  function clearFeedback() {
    setError("");
    setFormError("");
    setMessage("");
  }

  function openDepartmentForm() {
    clearFeedback();
    setEditingDepartmentId(null);
    setDepartment(emptyDepartment);
    setShowDepartmentForm(true);
  }

  function closeDepartmentForm() {
    if (savingDepartment) return;
    setShowDepartmentForm(false);
    setEditingDepartmentId(null);
    setDepartment(emptyDepartment);
    setFormError("");
  }

  function openSubjectForm(departmentId = "") {
    clearFeedback();
    setEditingSubjectId(null);
    setSubject({ ...emptySubject, departmentId: departmentId ? String(departmentId) : "" });
    setShowSubjectForm(true);
  }

  function closeSubjectForm() {
    if (savingSubject) return;
    setShowSubjectForm(false);
    setEditingSubjectId(null);
    setSubject(emptySubject);
    setFormError("");
  }

  async function saveDepartment(event) {
    event.preventDefault();
    const name = department.name.trim();
    if (!name) {
      setFormError("Enter a department name.");
      return;
    }
    setSavingDepartment(true);
    setFormError("");
    setError("");
    setMessage("");
    try {
      await api(
        editingDepartmentId ? `/api/departments/${editingDepartmentId}` : "/api/departments",
        editingDepartmentId ? "PUT" : "POST",
        { ...department, name }
      );
      const wasEditing = Boolean(editingDepartmentId);
      setShowDepartmentForm(false);
      setEditingDepartmentId(null);
      setDepartment(emptyDepartment);
      setMessage(wasEditing ? "Department changes saved." : "Department added.");
      await load(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingDepartment(false);
    }
  }

  async function saveSubject(event) {
    event.preventDefault();
    if (!subject.departmentId) {
      setFormError("Choose a department for this subject.");
      return;
    }
    setSavingSubject(true);
    setFormError("");
    setError("");
    setMessage("");
    try {
      const wasEditing = Boolean(editingSubjectId);
      await api(
        editingSubjectId ? `/api/subjects/${editingSubjectId}` : "/api/subjects",
        editingSubjectId ? "PUT" : "POST",
        { ...subject, name: subject.name.trim(), code: subject.code.trim(), departmentId: Number(subject.departmentId) }
      );
      setShowSubjectForm(false);
      setEditingSubjectId(null);
      setSubject(emptySubject);
      setMessage(wasEditing ? "Subject changes saved." : "Subject added.");
      await load(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingSubject(false);
    }
  }

  function editDepartment(item) {
    clearFeedback();
    setEditingDepartmentId(item.id);
    setDepartment({
      name: item.name || "",
      code: item.code || "",
      description: item.description || "",
      status: item.status || "ACTIVE"
    });
    setSelectedDepartment(null);
    setShowDepartmentForm(true);
  }

  function editSubject(item) {
    clearFeedback();
    setEditingSubjectId(item.id);
    setSubject({
      name: item.name || "",
      code: item.code || "",
      departmentId: item.departmentId == null ? "" : String(item.departmentId),
      description: item.description || "",
      status: item.status || "ACTIVE"
    });
    setSelectedSubject(null);
    setFormError("");
    setShowSubjectForm(true);
  }

  async function toggleDepartment(item) {
    clearFeedback();
    try {
      await api(`/api/departments/${item.id}/status`, "PATCH", {
        status: item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
      });
      setMessage(`Department ${item.status === "ACTIVE" ? "deactivated" : "activated"}.`);
      await load(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleSubject(item) {
    clearFeedback();
    try {
      await api(`/api/subjects/${item.id}/status`, "PATCH", {
        status: item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
      });
      setMessage(`Subject ${item.status === "ACTIVE" ? "deactivated" : "activated"}.`);
      await load(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteDepartment(item) {
    if (!await confirm({
      title: `Delete ${item.name}?`,
      message: "Deleting this department also deletes its subjects and their class links, teacher assignments, and timetable entries. Staff will no longer be linked to it. This cannot be undone.",
      confirmLabel: "Delete department",
      destructive: true
    })) return;
    clearFeedback();
    try {
      await api(`/api/departments/${item.id}`, "DELETE");
      setMessage("Department and its subjects deleted. Staff are no longer linked to that department.");
      setSelectedDepartment(null);
      await load(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteSubject(item) {
    if (!await confirm({
      title: `Delete ${item.name}?`,
      message: "Deleting this subject also removes its class mappings, teacher assignments, and timetable entries. This cannot be undone.",
      confirmLabel: "Delete subject",
      destructive: true
    })) return;
    clearFeedback();
    try {
      await api(`/api/subjects/${item.id}`, "DELETE");
      setMessage("Subject and its linked class, teacher, and timetable records deleted.");
      setSelectedSubject(null);
      await load(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function viewDepartment(id) {
    clearFeedback();
    try {
      setSelectedDepartment(await api(`/api/departments/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  async function viewSubject(id) {
    clearFeedback();
    setMapping({ classId: "", academicYearId: "" });
    setMappingError("");
    try {
      setSelectedSubject(await api(`/api/subjects/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  async function refreshSelectedSubject(id) {
    const detail = await api(`/api/subjects/${id}`);
    setSelectedSubject(detail);
  }

  async function addMapping(event) {
    event.preventDefault();
    if (!selectedSubject || !mapping.classId || !mapping.academicYearId) {
      setMappingError("Choose a class and academic year before linking them to this subject.");
      return;
    }
    setSavingMapping(true);
    setMappingError("");
    setMessage("");
    try {
      await api(`/api/subjects/${selectedSubject.subject.id}/classes`, "POST", {
        classId: Number(mapping.classId),
        academicYearId: Number(mapping.academicYearId)
      });
      setMapping({ classId: "", academicYearId: "" });
      setMessage("Subject linked to the class for that academic year.");
      try {
        await refreshSelectedSubject(selectedSubject.subject.id);
      } catch (err) {
        setMappingError(`The link was added, but the details could not refresh. ${err.message}`);
      }
      await load(false);
    } catch (err) {
      setMappingError(err.message);
    } finally {
      setSavingMapping(false);
    }
  }

  async function removeMapping(item) {
    const accepted = await confirm({
      title: "Remove this class link?",
      message: `${item.className} will no longer use this subject in ${item.academicYearName}.`,
      confirmLabel: "Remove link",
      destructive: true
    });
    if (!accepted) return;
    setMappingError("");
    setMessage("");
    try {
      await api(
        `/api/subjects/${item.subjectId}/classes/${item.classId}?academicYearId=${item.academicYearId}`,
        "DELETE"
      );
      setMessage("Subject-to-class link removed.");
      try {
        await refreshSelectedSubject(item.subjectId);
      } catch (err) {
        setMappingError(`The link was removed, but the details could not refresh. ${err.message}`);
      }
      await load(false);
    } catch (err) {
      setMappingError(err.message);
    }
  }

  const searchTerm = query.trim().toLowerCase();
  const matchesStatus = (item) => statusFilter === "ALL" || item.status === statusFilter;
  const visibleDepartments = departments
    .filter((item) => `${item.name || ""} ${item.code || ""}`.toLowerCase().includes(searchTerm) && matchesStatus(item))
    .sort(compareNames);
  const filteredSubjects = subjects
    .filter((item) => `${item.name || ""} ${item.code || ""} ${item.departmentName || ""}`.toLowerCase().includes(searchTerm)
      && matchesStatus(item));
  const subjectGroups = useMemo(() => {
    const groups = new Map();
    const departmentById = new Map(departments.map((item) => [String(item.id), item]));

    departments.forEach((item) => {
      if (searchTerm && !`${item.name || ""} ${item.code || ""}`.toLowerCase().includes(searchTerm)) return;
      groups.set(`department:${item.id}`, { key: `department:${item.id}`, department: item, subjects: [] });
    });

    filteredSubjects.forEach((item) => {
      let key;
      let parent = null;
      if (item.departmentId == null) {
        key = "unassigned";
      } else {
        parent = departmentById.get(String(item.departmentId)) || null;
        key = parent ? `department:${parent.id}` : `missing-department:${item.departmentId}`;
      }
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          department: parent,
          missingDepartmentId: parent || item.departmentId == null ? null : item.departmentId,
          unassigned: item.departmentId == null,
          subjects: []
        });
      }
      groups.get(key).subjects.push(item);
    });

    return Array.from(groups.values())
      .map((group) => ({ ...group, subjects: group.subjects.slice().sort(compareNames) }))
      .sort((left, right) => {
        if (left.department && right.department) return compareNames(left.department, right.department);
        if (left.department) return -1;
        if (right.department) return 1;
        if (left.unassigned) return right.unassigned ? 0 : 1;
        if (right.unassigned) return -1;
        return naturalSort.compare(String(left.missingDepartmentId), String(right.missingDepartmentId));
      });
  }, [departments, filteredSubjects, searchTerm]);

  if (loading) {
    return (
      <div className="academic-catalog-page">
        <PageHeader title="Departments & Subjects" description="Organize your school's departments and subjects in one place." />
        <LoadingState>Loading departments and subjects...</LoadingState>
      </div>
    );
  }

  return (
    <div className="academic-catalog-page">
      <PageHeader
        title="Departments & Subjects"
        description="Organize your school's departments and subjects in one place."
        actions={<>
          <button type="button" onClick={openDepartmentForm}>Add Department</button>
          <button type="button" className="secondary" onClick={() => openSubjectForm()}>Add Subject</button>
        </>}
      />

      {message && <p className="ok catalog-notice" role="status" aria-live="polite">{message}</p>}
      {error && (
        <ErrorState
          title="Something could not be completed"
          message={error}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      )}

      <div className="card catalog-toolbar">
        <FormField label="Search departments and subjects">
          <input
            type="search"
            placeholder="Search a department, subject, or subject code"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </FormField>
        <FormField label="Show status">
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </FormField>
      </div>

      <section className="card catalog-section" aria-labelledby="departments-heading">
        <div className="catalog-section-header">
          <div>
            <h2 id="departments-heading">Departments</h2>
            <p>Departments help group related subjects and staff.</p>
          </div>
          <button type="button" onClick={openDepartmentForm}>Add Department</button>
        </div>
        {!departments.length ? (
          <EmptyState
            title="No departments yet"
            message="Add a department to organize your subjects."
            action={<button type="button" onClick={openDepartmentForm}>Add Department</button>}
          />
        ) : !visibleDepartments.length ? (
          <EmptyState title="No matching departments" message="Try a different search or status." />
        ) : (
          <TableWrap label="Departments">
            <table>
              <thead>
                <tr>
                  <th scope="col">Department</th>
                  <th scope="col">Subjects</th>
                  <th scope="col">Staff</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleDepartments.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      {item.code && <span className="catalog-secondary-text">{item.code}</span>}
                    </td>
                    <td>{item.subjectCount ?? 0}</td>
                    <td>{item.staffCount ?? 0}</td>
                    <td><StatusBadge value={item.status} /></td>
                    <td className="catalog-row-actions">
                      <button type="button" className="secondary" onClick={() => viewDepartment(item.id)}>View</button>
                      <button type="button" className="secondary" onClick={() => editDepartment(item)}>Edit</button>
                      <details className="catalog-more-actions">
                        <summary aria-label={`More actions for ${item.name}`}>More</summary>
                        <div>
                          <button type="button" onClick={() => toggleDepartment(item)}>
                            {item.status === "ACTIVE" ? "Deactivate" : "Activate"}
                          </button>
                          <button type="button" className="danger" onClick={() => deleteDepartment(item)}>Delete</button>
                        </div>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>

      <section className="card catalog-section" aria-labelledby="subjects-heading">
        <div className="catalog-section-header">
          <div>
            <h2 id="subjects-heading">Subjects</h2>
            <p>Each subject belongs to the department shown above it. Class links are set for each academic year.</p>
          </div>
          <button type="button" className="secondary" onClick={() => openSubjectForm()}>Add Subject</button>
        </div>
        {!subjects.length ? (
          <EmptyState
            title="No subjects yet"
            message="Add a subject and choose its department."
            action={<button type="button" onClick={() => openSubjectForm()}>Add Subject</button>}
          />
        ) : !subjectGroups.some((group) => group.subjects.length > 0) ? (
          <EmptyState title="No matching subjects" message="Try a different search or status." />
        ) : (
          <div className="catalog-subject-groups">
            {subjectGroups.map((group) => (
              <section className={`catalog-subject-group${group.unassigned ? " catalog-subject-group-unassigned" : ""}${group.missingDepartmentId ? " catalog-subject-group-missing" : ""}`} key={group.key}>
                <div className="catalog-group-heading">
                  <div>
                    <h3>
                      {group.unassigned
                        ? "Unassigned Subjects"
                        : group.department?.name || `Department unavailable (ID: ${group.missingDepartmentId})`}
                    </h3>
                    {group.missingDepartmentId && (
                      <p>This subject refers to a department that is not available. No department was guessed.</p>
                    )}
                    {group.unassigned && <p>These subjects do not have a department selected.</p>}
                  </div>
                  {group.department && group.department.status === "ACTIVE" && (
                    <button type="button" className="secondary" onClick={() => openSubjectForm(group.department.id)}>
                      Add subject
                    </button>
                  )}
                  {group.unassigned && (
                    <button type="button" className="secondary" onClick={() => openSubjectForm()}>
                      Add subject
                    </button>
                  )}
                  <span className="catalog-group-count">{group.subjects.length} {group.subjects.length === 1 ? "subject" : "subjects"}</span>
                </div>
                {!group.subjects.length ? (
                  <p className="catalog-group-empty">No subjects match the current search or status.</p>
                ) : (
                  <TableWrap label={`${group.unassigned ? "Unassigned" : group.department?.name || "Unavailable department"} subjects`}>
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Subject</th>
                          <th scope="col">Subject code</th>
                          <th scope="col">Classes</th>
                          <th scope="col">Status</th>
                          <th scope="col">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.subjects.map((item) => {
                          const validDepartment = departments.some((candidate) => String(candidate.id) === String(item.departmentId));
                          return (
                            <tr key={item.id}>
                              <td><strong>{item.name}</strong></td>
                              <td>{item.code}</td>
                              <td>
                                {item.classIds?.length || 0}
                                <span className="catalog-secondary-text">
                                  {item.classIds?.length ? "classes linked" : "No classes linked"}
                                </span>
                              </td>
                              <td><StatusBadge value={item.status} /></td>
                              <td className="catalog-row-actions">
                                <button type="button" className="secondary" onClick={() => viewSubject(item.id)}>View</button>
                                <button
                                  type="button"
                                  className="secondary"
                                  onClick={() => editSubject(item)}
                                  title={!validDepartment ? "Choose an active department before saving this subject." : undefined}
                                >
                                  Edit
                                </button>
                                <details className="catalog-more-actions">
                                  <summary aria-label={`More actions for ${item.name}`}>More</summary>
                                  <div>
                                    <button type="button" onClick={() => toggleSubject(item)}>
                                      {item.status === "ACTIVE" ? "Deactivate" : "Activate"}
                                    </button>
                                    <button type="button" className="danger" onClick={() => deleteSubject(item)}>Delete</button>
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
            ))}
          </div>
        )}
      </section>

      <ActionModal open={showDepartmentForm} title={editingDepartmentId ? "Edit department" : "Add a department"} onClose={closeDepartmentForm}>
        <form className="card form-card catalog-form" onSubmit={saveDepartment}>
          <p>Use a clear name so staff can find the department easily.</p>
          <FormField label="Department name" required>
            <input required value={department.name} onChange={(event) => setDepartment({ ...department, name: event.target.value })} />
          </FormField>
          <FormField label="Department code (Optional)">
            <input value={department.code} onChange={(event) => setDepartment({ ...department, code: event.target.value })} />
          </FormField>
          <FormField label="Description (Optional)">
            <textarea value={department.description} onChange={(event) => setDepartment({ ...department, description: event.target.value })} />
          </FormField>
          <FormField label="Status">
            <select value={department.status} onChange={(event) => setDepartment({ ...department, status: event.target.value })}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </FormField>
          {formError && <ErrorState title="Department was not saved" message={formError} />}
          <div className="catalog-form-actions">
            <button type="submit" disabled={savingDepartment}>{savingDepartment ? "Saving..." : "Save department"}</button>
            <button type="button" className="secondary" onClick={closeDepartmentForm} disabled={savingDepartment}>Cancel</button>
          </div>
        </form>
      </ActionModal>

      <ActionModal open={showSubjectForm} title={editingSubjectId ? "Edit subject" : "Add a subject"} onClose={closeSubjectForm}>
        <form className="card form-card catalog-form" onSubmit={saveSubject}>
          <p>Choose the department this subject belongs to. Class links are managed separately.</p>
          <FormField label="Subject name" required>
            <input required value={subject.name} onChange={(event) => setSubject({ ...subject, name: event.target.value })} />
          </FormField>
          <FormField label="Subject code" required>
            <input required value={subject.code} onChange={(event) => setSubject({ ...subject, code: event.target.value })} />
          </FormField>
          <FormField label="Department" required hint="Choose an active department.">
            <select required value={subject.departmentId} onChange={(event) => setSubject({ ...subject, departmentId: event.target.value })}>
              <option value="">Choose a department</option>
              {departments.filter((item) => item.status === "ACTIVE").sort(compareNames).map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Description (Optional)">
            <textarea value={subject.description} onChange={(event) => setSubject({ ...subject, description: event.target.value })} />
          </FormField>
          <FormField label="Status">
            <select value={subject.status} onChange={(event) => setSubject({ ...subject, status: event.target.value })}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </FormField>
          {formError && <ErrorState title="Subject was not saved" message={formError} />}
          <div className="catalog-form-actions">
            <button type="submit" disabled={savingSubject || !departments.some((item) => item.status === "ACTIVE")}>
              {savingSubject ? "Saving..." : "Save subject"}
            </button>
            <button type="button" className="secondary" onClick={closeSubjectForm} disabled={savingSubject}>Cancel</button>
          </div>
          {!departments.some((item) => item.status === "ACTIVE") && (
            <p className="catalog-form-hint">Add or activate a department before creating a subject.</p>
          )}
        </form>
      </ActionModal>

      <ActionModal open={Boolean(selectedDepartment)} title={selectedDepartment?.department?.name || "Department details"} onClose={() => setSelectedDepartment(null)}>
        {selectedDepartment && (
          <div className="card catalog-detail-content">
            <div className="catalog-detail-facts">
              <p><strong>Status:</strong> <StatusBadge value={selectedDepartment.department.status} /></p>
              <p><strong>Department code:</strong> {selectedDepartment.department.code || "Not set"}</p>
              <p><strong>Staff:</strong> {selectedDepartment.department.staffCount ?? 0}</p>
              <p><strong>Subjects:</strong> {selectedDepartment.subjects.length}</p>
            </div>
            {selectedDepartment.department.description && <p>{selectedDepartment.department.description}</p>}
            <div>
              <h3>Subjects in this department</h3>
              {selectedDepartment.subjects.length
                ? <ul className="catalog-detail-list">{selectedDepartment.subjects.map((item) => <li key={item.id}>{item.name} ({item.code})</li>)}</ul>
                : <p className="catalog-form-hint">No subjects are linked to this department yet.</p>}
            </div>
            <button type="button" className="secondary" onClick={() => editDepartment(selectedDepartment.department)}>Edit department</button>
          </div>
        )}
      </ActionModal>

      <ActionModal open={Boolean(selectedSubject)} title={selectedSubject?.subject?.name || "Subject details"} onClose={() => setSelectedSubject(null)} size="lg">
        {selectedSubject && (
          <div className="card catalog-detail-content">
            <div className="catalog-detail-facts">
              <p><strong>Subject code:</strong> {selectedSubject.subject.code}</p>
              <p><strong>Department:</strong> {
                selectedSubject.subject.departmentId == null
                  ? "Unassigned"
                  : departments.find((item) => String(item.id) === String(selectedSubject.subject.departmentId))?.name
                    || `Department unavailable (ID: ${selectedSubject.subject.departmentId})`
              }</p>
              <p><strong>Status:</strong> <StatusBadge value={selectedSubject.subject.status} /></p>
            </div>
            {selectedSubject.subject.description && <p>{selectedSubject.subject.description}</p>}
            <p><strong>Assigned teachers:</strong> {selectedSubject.assignedTeacherNames.length
              ? selectedSubject.assignedTeacherNames.join(", ")
              : "None"}</p>
            <div className="catalog-mapping-section">
              <div>
                <h3>Classes using this subject</h3>
                <p>Each link is for one class in one academic year.</p>
              </div>
              <form className="catalog-mapping-form" onSubmit={addMapping}>
                <FormField label="Class" required>
                  <select required value={mapping.classId} onChange={(event) => setMapping({ ...mapping, classId: event.target.value })}>
                    <option value="">Choose a class</option>
                    {classes.slice().sort(compareNames).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </FormField>
                <FormField label="Academic year" required>
                  <select required value={mapping.academicYearId} onChange={(event) => setMapping({ ...mapping, academicYearId: event.target.value })}>
                    <option value="">Choose an academic year</option>
                    {years.filter((item) => item.status === "ACTIVE").map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </FormField>
                <button type="submit" disabled={savingMapping || selectedSubject.subject.status !== "ACTIVE"}>
                  {savingMapping ? "Adding..." : "Add class link"}
                </button>
              </form>
              {selectedSubject.subject.status !== "ACTIVE" && (
                <p className="catalog-form-hint">Activate this subject before linking it to a class.</p>
              )}
              {mappingError && <ErrorState title="Could not update class links" message={mappingError} />}
              {selectedSubject.classMappings.length ? (
                <TableWrap label="Classes and academic years using this subject">
                  <table>
                    <thead><tr><th scope="col">Class</th><th scope="col">Academic year</th><th scope="col">Action</th></tr></thead>
                    <tbody>
                      {selectedSubject.classMappings.map((item) => (
                        <tr key={item.id}>
                          <td>{item.className}</td>
                          <td>{item.academicYearName}</td>
                          <td><button type="button" className="secondary" onClick={() => removeMapping(item)}>Remove link</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableWrap>
              ) : (
                <EmptyState title="No classes linked" message="This subject is not used by any class yet." />
              )}
            </div>
            <button type="button" className="secondary" onClick={() => editSubject(selectedSubject.subject)}>Edit subject</button>
          </div>
        )}
      </ActionModal>
    </div>
  );
}
