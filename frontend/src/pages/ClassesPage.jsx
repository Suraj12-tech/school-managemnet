import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import FormField from "../components/FormField.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";

const emptyClass = { name: "", numberOfClassrooms: 1 };
const emptySection = {
  name: "A", classId: "", academicYearId: "", classTeacherStaffId: "", status: "ACTIVE"
};
const sectionNames = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const naturalSort = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function compareClassNames(left, right) {
  const nameOrder = naturalSort.compare(left.name || "", right.name || "");
  return nameOrder || naturalSort.compare(String(left.id), String(right.id));
}

function compareSections(left, right) {
  return naturalSort.compare(left.name || "", right.name || "")
    || naturalSort.compare(String(left.id), String(right.id));
}

export default function ClassesPage() {
  const confirm = useConfirmation();
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [years, setYears] = useState([]);
  const [klass, setKlass] = useState(emptyClass);
  const [section, setSection] = useState(emptySection);
  const [editingSectionId, setEditingSectionId] = useState(null);
  const [showClassForm, setShowClassForm] = useState(false);
  const [showSectionForm, setShowSectionForm] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [savingClass, setSavingClass] = useState(false);
  const [savingSection, setSavingSection] = useState(false);
  const [updatingSectionId, setUpdatingSectionId] = useState(null);
  const [deletingSectionId, setDeletingSectionId] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const [classRows, sectionRows, yearRows] = await Promise.all([
        api("/api/classes"),
        api("/api/sections"),
        api("/api/academic-years")
      ]);
      setClasses(Array.isArray(classRows) ? classRows : []);
      setSections(Array.isArray(sectionRows) ? sectionRows : []);
      setYears(Array.isArray(yearRows) ? yearRows : []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [loadAttempt]);

  const visibleClasses = useMemo(
    () => classes
      .filter((item) => String(item.name || "").toLowerCase().includes(query.trim().toLowerCase()))
      .sort(compareClassNames),
    [classes, query]
  );
  const groupedSections = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    const groups = new Map();
    const parentById = new Map(classes.map((item) => [String(item.id), item]));

    classes.forEach((item) => {
      if (classFilter !== "ALL" && String(item.id) !== classFilter) return;
      if (searchTerm && !String(item.name || "").toLowerCase().includes(searchTerm)) return;
      groups.set(`class:${item.id}`, { key: `class:${item.id}`, classItem: item, sections: [] });
    });

    sections.forEach((item) => {
      const parent = item.classId == null ? null : parentById.get(String(item.classId));
      const parentKey = parent ? `class:${parent.id}` : `missing:${item.classId ?? "none"}`;
      const parentName = parent?.name || "";
      const matchesSearch = !searchTerm
        || parentName.toLowerCase().includes(searchTerm)
        || String(item.name || "").toLowerCase().includes(searchTerm)
        || `section ${String(item.name || "")}`.toLowerCase().includes(searchTerm)
        || String(item.classTeacherName || "").toLowerCase().includes(searchTerm);
      if (!matchesSearch
        || (yearFilter !== "ALL" && String(item.academicYearId) !== yearFilter)
        || (classFilter !== "ALL" && String(item.classId) !== classFilter)) {
        return;
      }

      if (!groups.has(parentKey)) {
        groups.set(parentKey, {
          key: parentKey,
          classItem: parent,
          missingClassId: item.classId,
          sections: []
        });
      }
      groups.get(parentKey).sections.push(item);
    });

    return Array.from(groups.values())
      .map((group) => {
        const byYear = new Map();
        group.sections.forEach((item) => {
          const yearKey = item.academicYearId == null ? "missing" : String(item.academicYearId);
          if (!byYear.has(yearKey)) {
            const year = years.find((candidate) => String(candidate.id) === yearKey);
            byYear.set(yearKey, {
              key: yearKey,
              name: year?.name || item.academicYearName
                || (item.academicYearId == null ? "Academic year not linked" : `Academic year unavailable (ID: ${item.academicYearId})`),
              sections: []
            });
          }
          byYear.get(yearKey).sections.push(item);
        });

        return {
          ...group,
          sections: group.sections.sort(compareSections),
          yearGroups: Array.from(byYear.values())
            .map((yearGroup) => ({ ...yearGroup, sections: yearGroup.sections.sort(compareSections) }))
            .sort((left, right) => naturalSort.compare(left.name, right.name) || naturalSort.compare(left.key, right.key))
        };
      })
      .sort((left, right) => {
        if (left.classItem && right.classItem) return compareClassNames(left.classItem, right.classItem);
        if (left.classItem) return -1;
        if (right.classItem) return 1;
        return naturalSort.compare(String(left.missingClassId ?? ""), String(right.missingClassId ?? ""));
      });
  }, [sections, classes, years, query, yearFilter, classFilter]);
  const selectedClass = classes.find((item) => String(item.id) === String(section.classId));
  const selectedYearSectionCount = sections.filter((item) =>
    String(item.classId) === String(section.classId)
    && String(item.academicYearId) === String(section.academicYearId)
    && item.id !== editingSectionId
  ).length;
  const sectionLimitReached = Boolean(
    selectedClass
    && section.academicYearId
    && selectedYearSectionCount >= Number(selectedClass.numberOfClassrooms || 0)
  );
  const duplicateSectionName = sections.some((item) =>
    String(item.classId) === String(section.classId)
    && String(item.academicYearId) === String(section.academicYearId)
    && item.name.toUpperCase() === section.name.toUpperCase()
    && item.id !== editingSectionId
  );
  const selectableYears = years.filter((year) =>
    year.status === "ACTIVE"
    || (editingSectionId && String(year.id) === String(section.academicYearId))
  );

  function openClassForm() {
    setKlass(emptyClass);
    setFormError("");
    setShowClassForm(true);
  }

  function closeClassForm() {
    if (savingClass) return;
    setShowClassForm(false);
    setKlass(emptyClass);
    setFormError("");
  }

  async function saveClass(event) {
    event.preventDefault();
    const name = klass.name.trim();
    const classroomCount = Number(klass.numberOfClassrooms);
    if (!name || !Number.isInteger(classroomCount) || classroomCount < 1) {
      setFormError("Enter a class name and at least 1 classroom.");
      return;
    }

    setSavingClass(true);
    setFormError("");
    setMessage("");
    try {
      await api("/api/classes", "POST", { ...klass, name, numberOfClassrooms: classroomCount });
      setShowClassForm(false);
      setKlass(emptyClass);
      setMessage("Class saved.");
      await load(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingClass(false);
    }
  }

  function openSectionForm(classId = "", academicYearId = yearFilter === "ALL" ? "" : yearFilter) {
    setEditingSectionId(null);
    const activeYearId = years.some((year) =>
      String(year.id) === String(academicYearId) && year.status === "ACTIVE"
    ) ? String(academicYearId) : "";
    setSection({
      ...emptySection,
      classId: classId ? String(classId) : "",
      academicYearId: activeYearId
    });
    setFormError("");
    setShowSectionForm(true);
  }

  function closeSectionForm() {
    if (savingSection) return;
    setShowSectionForm(false);
    setEditingSectionId(null);
    setSection(emptySection);
    setFormError("");
  }

  async function saveSection(event) {
    event.preventDefault();
    if (duplicateSectionName) {
      setFormError("That section name is already used by this class in this academic year.");
      return;
    }
    if (sectionLimitReached) {
      setFormError("This class already has all the sections allowed by its classroom count.");
      return;
    }

    setSavingSection(true);
    setFormError("");
    setMessage("");
    try {
      const payload = {
        name: section.name,
        classId: Number(section.classId),
        academicYearId: Number(section.academicYearId),
        classTeacherStaffId: section.classTeacherStaffId ? Number(section.classTeacherStaffId) : null,
        status: section.status
      };
      const wasEditing = Boolean(editingSectionId);
      await api(
        editingSectionId ? `/api/sections/${editingSectionId}` : "/api/sections",
        editingSectionId ? "PUT" : "POST",
        payload
      );
      setShowSectionForm(false);
      setEditingSectionId(null);
      setSection(emptySection);
      setMessage(wasEditing ? "Section changes saved." : "Section added.");
      await load(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingSection(false);
    }
  }

  function editSection(item) {
    setEditingSectionId(item.id);
    setSection({
      name: item.name,
      classId: String(item.classId),
      academicYearId: String(item.academicYearId),
      classTeacherStaffId: item.classTeacherStaffId ? String(item.classTeacherStaffId) : "",
      status: item.status || "ACTIVE"
    });
    setFormError("");
    setShowSectionForm(true);
  }

  async function changeSectionStatus(id, status) {
    setUpdatingSectionId(id);
    setError("");
    setMessage("");
    try {
      await api(`/api/sections/${id}/status`, "PATCH", { status });
      setMessage("Section status updated.");
      await load(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingSectionId(null);
    }
  }

  async function deleteSection(item) {
    if (!await confirm({
      title: `Delete Section ${item.name}?`,
      message: "If students or other records use this section, it will be kept and marked inactive. Otherwise, it will be removed.",
      confirmLabel: "Delete section",
      destructive: true
    })) return;

    setDeletingSectionId(item.id);
    setError("");
    setMessage("");
    try {
      await api(`/api/sections/${item.id}`, "DELETE");
      setMessage("Section deleted or marked inactive.");
      await load(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingSectionId(null);
    }
  }

  function classSectionCount(classId) {
    return sections.filter((item) =>
      String(item.classId) === String(classId)
      && (yearFilter === "ALL" || String(item.academicYearId) === yearFilter)
    ).length;
  }

  function classStudentCount(classId) {
    return sections
      .filter((item) =>
        String(item.classId) === String(classId)
        && (yearFilter === "ALL" || String(item.academicYearId) === yearFilter)
      )
      .reduce((total, item) => total + Number(item.studentCount || 0), 0);
  }

  return (
    <div className="classes-management-page">
      <PageHeader
        title="Classes"
        description="Create and manage the classes in your school."
        actions={<>
          <button type="button" onClick={openClassForm}>Add Class</button>
          <button type="button" className="secondary" onClick={openSectionForm} disabled={!classes.length || !selectableYears.length}>
            Add Section
          </button>
        </>}
      />

      {message && <p className="ok classes-notice" role="status" aria-live="polite">{message}</p>}
      {error && (
        <ErrorState
          title="Classes and sections could not be updated"
          message={error}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      )}

      <div className="card classes-filters">
        <FormField label="Find a class or section">
          <input
            type="search"
            placeholder="Type a class, section, or teacher name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </FormField>
        <FormField label="Academic year">
          <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}>
            <option value="ALL">All academic years</option>
            {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
          </select>
        </FormField>
      </div>

      <section className="card classes-list-section" aria-labelledby="classes-heading">
        <div className="classes-section-heading">
          <div>
            <h2 id="classes-heading">Classes</h2>
            <p>Each class can have groups called sections. Choose a class name to see its students and sections.</p>
          </div>
          <span className="classes-total">{visibleClasses.length} {visibleClasses.length === 1 ? "class" : "classes"}</span>
        </div>
        {loading ? (
          <LoadingState>Loading classes and sections...</LoadingState>
        ) : error && !classes.length ? null : !classes.length ? (
          <EmptyState
            title="No classes yet"
            message="Add your first class to start organizing students."
            action={<button type="button" onClick={openClassForm}>Add Class</button>}
          />
        ) : !visibleClasses.length ? (
          <EmptyState title="No matching classes" message="Try a different search." />
        ) : (
          <TableWrap label="Classes">
            <table>
              <thead>
                <tr>
                  <th scope="col">Class name</th>
                  <th scope="col">Classrooms</th>
                  <th scope="col">Sections</th>
                  <th scope="col">Students</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {visibleClasses.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.numberOfClassrooms}</td>
                    <td>{classSectionCount(item.id)}</td>
                    <td>{classStudentCount(item.id)}</td>
                    <td>
                      <Link to={`/classes/${item.id}${yearFilter === "ALL" ? "" : `?academicYearId=${yearFilter}`}`}>
                        View sections
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>

      <section className="card sections-list-section" aria-labelledby="sections-heading">
        <div className="classes-section-heading">
          <div>
            <h2 id="sections-heading">Sections</h2>
            <p>Sections divide a class into smaller groups, such as A and B.</p>
          </div>
          <button type="button" onClick={openSectionForm} disabled={!classes.length || !selectableYears.length}>
            Add Section
          </button>
        </div>
        <div className="sections-filters">
          <FormField label="Show sections for">
            <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
              <option value="ALL">All classes</option>
              {classes.slice().sort(compareClassNames).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </FormField>
        </div>
        {loading ? (
          <LoadingState>Loading sections...</LoadingState>
        ) : error && !sections.length ? null : !sections.length ? (
          <EmptyState
            title="No sections yet"
            message="Add a section to split a class into smaller groups."
            action={classes.length && selectableYears.length
              ? <button type="button" onClick={openSectionForm}>Add Section</button>
              : null}
          />
        ) : !groupedSections.length ? (
          <EmptyState title="No matching sections" message="Try another class, academic year, or search." />
        ) : (
          <div className="section-class-groups">
            {groupedSections.map((group) => {
              const className = group.classItem?.name
                || (group.missingClassId == null
                  ? "Class not linked"
                  : `Class not found (ID: ${group.missingClassId})`);
              return (
                <article className={`section-class-card${group.classItem ? "" : " section-class-card-missing"}`} key={group.key}>
                  <header className="section-class-heading">
                    <div>
                      <div className="section-class-title-row">
                        {group.classItem ? (
                          <h3><Link to={`/classes/${group.classItem.id}`}>{className}</Link></h3>
                        ) : (
                          <h3>{className}</h3>
                        )}
                        <span className="classes-total">
                          {group.sections.length} {group.sections.length === 1 ? "section" : "sections"}
                        </span>
                      </div>
                      {!group.classItem && (
                        <p className="section-parent-warning">
                          This section points to a class that is not available in the class list. Its class link was not changed.
                        </p>
                      )}
                    </div>
                    {group.classItem && selectableYears.length > 0 && (
                      <button type="button" className="secondary" onClick={() => openSectionForm(group.classItem.id)}>
                        Add section to {className}
                      </button>
                    )}
                  </header>

                  {group.sections.length === 0 ? (
                    <EmptyState
                      title={yearFilter === "ALL" ? "No sections yet" : "No sections for this academic year"}
                      message="Add the first section for this class."
                      action={selectableYears.length
                        ? <button type="button" onClick={() => openSectionForm(group.classItem.id)}>Add section</button>
                        : null}
                    />
                  ) : (
                    <div className="section-year-groups">
                      {group.yearGroups.map((yearGroup) => (
                        <section className="section-year-group" key={`${group.key}:${yearGroup.key}`}>
                          <div className="section-year-heading">
                            <h4>{yearGroup.name}</h4>
                            <span>{yearGroup.sections.length} {yearGroup.sections.length === 1 ? "section" : "sections"}</span>
                          </div>
                          <TableWrap label={`${className}, ${yearGroup.name} sections`}>
                            <table>
                              <thead>
                                <tr>
                                  <th scope="col">Section</th>
                                  <th scope="col">Class teacher</th>
                                  <th scope="col">Students</th>
                                  <th scope="col">Status</th>
                                  <th scope="col">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {yearGroup.sections.map((item) => (
                                  <tr key={item.id}>
                                    <td><strong>{item.name || "Unnamed section"}</strong></td>
                                    <td>{item.classTeacherName || "Not assigned"}</td>
                                    <td>{item.studentCount ?? 0}</td>
                                    <td>
                                      <StatusBadge value={item.status || "ACTIVE"} />
                                      <label className="section-status-control">
                                        <span className="classes-sr-only">Change status for {className}, Section {item.name}</span>
                                        <select
                                          value={item.status || "ACTIVE"}
                                          disabled={updatingSectionId === item.id || deletingSectionId === item.id}
                                          onChange={(event) => changeSectionStatus(item.id, event.target.value)}
                                        >
                                          <option value="ACTIVE">Active</option>
                                          <option value="INACTIVE">Inactive</option>
                                        </select>
                                      </label>
                                    </td>
                                    <td className="section-actions">
                                      {group.classItem && (
                                        <Link to={`/classes/${group.classItem.id}?academicYearId=${item.academicYearId || ""}`}>
                                          View
                                        </Link>
                                      )}
                                      <button
                                        type="button"
                                        className="secondary"
                                        onClick={() => editSection(item)}
                                        disabled={!group.classItem || deletingSectionId === item.id}
                                        title={!group.classItem ? "This section cannot be edited until its class is available." : undefined}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="danger"
                                        onClick={() => deleteSection(item)}
                                        disabled={deletingSectionId === item.id || updatingSectionId === item.id}
                                      >
                                        {deletingSectionId === item.id ? "Working..." : "Delete"}
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </TableWrap>
                        </section>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ActionModal open={showClassForm} title="Add a class" onClose={closeClassForm}>
        <form className="card form-card classes-modal-form" onSubmit={saveClass}>
          <p>Enter the class name and how many classrooms it has.</p>
          <FormField label="Class name" required>
            <input
              required
              maxLength={50}
              placeholder="For example, Class 5"
              value={klass.name}
              onChange={(event) => {
                setKlass({ ...klass, name: event.target.value });
                setFormError("");
              }}
            />
          </FormField>
          <FormField label="Number of classrooms" required hint="This also sets how many sections the class can have in one academic year.">
            <input
              required
              min="1"
              step="1"
              type="number"
              value={klass.numberOfClassrooms}
              onChange={(event) => {
                setKlass({ ...klass, numberOfClassrooms: event.target.value });
                setFormError("");
              }}
            />
          </FormField>
          <p className="classes-form-hint">If this class name is already in the list, the new classroom count will be added to it.</p>
          {formError && <ErrorState title="Class was not saved" message={formError} />}
          <div className="classes-form-actions">
            <button type="submit" disabled={savingClass}>{savingClass ? "Saving..." : "Save class"}</button>
            <button type="button" className="secondary" onClick={closeClassForm} disabled={savingClass}>Cancel</button>
          </div>
        </form>
      </ActionModal>

      <ActionModal open={showSectionForm} title={editingSectionId ? "Edit section" : "Add a section"} onClose={closeSectionForm}>
        <form className="card form-card classes-modal-form" onSubmit={saveSection}>
          <p>A section is a smaller group within a class, such as A or B.</p>
          <FormField label="Class" required>
            <select
              required
              value={section.classId}
              onChange={(event) => {
                setSection({ ...section, classId: event.target.value });
                setFormError("");
              }}
            >
              <option value="">Choose a class</option>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </FormField>
          <FormField label="Academic year" required hint="Sections can only be added to an active academic year.">
            <select
              required
              value={section.academicYearId}
              onChange={(event) => {
                setSection({ ...section, academicYearId: event.target.value });
                setFormError("");
              }}
            >
              <option value="">Choose an academic year</option>
              {selectableYears.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </FormField>
          <FormField label="Section name" required hint="Choose a letter from A to Z.">
            <select
              required
              value={section.name}
              onChange={(event) => {
                setSection({ ...section, name: event.target.value });
                setFormError("");
              }}
            >
              {sectionNames.map((name) => {
                const alreadyUsed = sections.some((item) =>
                  String(item.classId) === String(section.classId)
                  && String(item.academicYearId) === String(section.academicYearId)
                  && (item.name || "").toUpperCase() === name
                  && item.id !== editingSectionId
                );
                return <option key={name} value={name} disabled={alreadyUsed}>{name}{alreadyUsed ? " (already used)" : ""}</option>;
              })}
            </select>
          </FormField>
          {editingSectionId && (
            <FormField label="Status">
              <select
                value={section.status}
                onChange={(event) => {
                  setSection({ ...section, status: event.target.value });
                  setFormError("");
                }}
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </FormField>
          )}
          <p className="classes-form-hint">To assign or change a class teacher, use Teacher Assignments.</p>
          {sectionLimitReached && (
            <ErrorState
              title="No more sections can be added"
              message={`${selectedClass?.name || "This class"} already has ${selectedYearSectionCount} section(s) for this academic year, and its classroom count is ${selectedClass?.numberOfClassrooms}.`}
            />
          )}
          {duplicateSectionName && (
            <ErrorState title="This section name is already in use" message="Choose a different letter for this class and academic year." />
          )}
          {formError && <ErrorState title="Section was not saved" message={formError} />}
          <div className="classes-form-actions">
            <button type="submit" disabled={savingSection || sectionLimitReached || duplicateSectionName}>
              {savingSection ? "Saving..." : editingSectionId ? "Save changes" : "Save section"}
            </button>
            <button type="button" className="secondary" onClick={closeSectionForm} disabled={savingSection}>Cancel</button>
          </div>
        </form>
      </ActionModal>
    </div>
  );
}
