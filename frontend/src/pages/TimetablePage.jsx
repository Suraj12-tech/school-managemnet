import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";

const PERIOD_NUMBERS = Array.from({ length: 12 }, (_, index) => index + 1);
const WEEKDAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const WEEKDAY_INDEX = Object.fromEntries(WEEKDAYS.map((day, index) => [day, index]));

const emptyForm = {
  dayOfWeek: "",
  periodNumber: "1",
  subjectId: "",
  staffId: "",
  room: "",
  periodName: "",
  startTime: "",
  endTime: "",
  status: "ACTIVE"
};

function startOfWeek(date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function formatClockTime(time) {
  return time ? time.slice(0, 5) : "";
}

function subjectColor(subjectName = "") {
  return [...subjectName].reduce((total, character) => total + character.charCodeAt(0), 0) % 6;
}

function formatWeekRange(weekStart) {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const startText = weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const endText = weekEnd.toLocaleDateString(undefined, {
    month: weekStart.getMonth() === weekEnd.getMonth() ? undefined : "short",
    day: "numeric",
    year: weekStart.getFullYear() === weekEnd.getFullYear() ? undefined : "numeric"
  });
  return `${startText} – ${endText}`;
}

export default function TimetablePage() {
  const confirm = useConfirmation();
  const { can } = useAuth();
  const [years, setYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [workingDays, setWorkingDays] = useState([]);
  const [selectedWorkingDays, setSelectedWorkingDays] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [entries, setEntries] = useState([]);
  const [academicYearId, setAcademicYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loadingReferences, setLoadingReferences] = useState(true);
  const [workingDaysLoaded, setWorkingDaysLoaded] = useState(false);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [referenceError, setReferenceError] = useState("");
  const [workingDaysError, setWorkingDaysError] = useState("");
  const [workingDaysSuccess, setWorkingDaysSuccess] = useState("");
  const [operationSuccess, setOperationSuccess] = useState("");
  const [savingWorkingDays, setSavingWorkingDays] = useState(false);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedEntry, setSelectedEntry] = useState(null);

  const canRead = can("classes", "view");
  const canCreate = can("classes", "create");
  const canEdit = can("classes", "edit");
  const canDelete = can("classes", "delete");
  const canLoadFormChoices = can("school", "view")
    && can("staff", "view")
    && can("subjects", "view");
  const selectedSections = sections.filter((section) =>
    String(section.academicYearId) === academicYearId
    && String(section.classId) === classId
  );
  const eligibleAssignments = useMemo(() => assignments.filter((assignment) =>
    assignment.status === "ACTIVE"
    && String(assignment.academicYearId) === academicYearId
    && String(assignment.classId) === classId
    && (!assignment.sectionId || String(assignment.sectionId) === sectionId)
  ), [assignments, academicYearId, classId, sectionId]);
  const eligibleTeachers = useMemo(() => {
    const matching = eligibleAssignments.filter((assignment) =>
      !assignment.subjectId || String(assignment.subjectId) === form.subjectId
    );
    const uniqueTeachers = new Map();
    matching.forEach((assignment) => {
      if (!uniqueTeachers.has(assignment.staffId)) {
        uniqueTeachers.set(assignment.staffId, assignment.teacherName || `Teacher #${assignment.staffId}`);
      }
    });
    return [...uniqueTeachers.entries()];
  }, [eligibleAssignments, form.subjectId]);
  const filtersSelected = Boolean(academicYearId && classId && sectionId);
  const currentWeekStart = startOfWeek(new Date());
  const isCurrentWeek = weekStart.getTime() === currentWeekStart.getTime();
  const calendarDays = workingDays
    .filter((day) => Object.hasOwn(WEEKDAY_INDEX, day))
    .slice()
    .sort((first, second) => WEEKDAY_INDEX[first] - WEEKDAY_INDEX[second]);

  function navigateWeek(offset) {
    setWeekStart((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + offset * 7);
      return next;
    });
  }

  function goToCurrentWeek() {
    setWeekStart(startOfWeek(new Date()));
  }

  useEffect(() => {
    let cancelled = false;

    async function loadReferences() {
      setLoadingReferences(true);
      setReferenceError("");
      setError("");
      try {
        const [days, classRows, sectionRows, yearRows, assignmentRows] = await Promise.all([
          api("/api/timetable/working-days"),
          api("/api/classes"),
          api("/api/sections"),
          can("school", "view") ? api("/api/academic-years") : Promise.resolve([]),
          can("staff", "view") ? api("/api/teacher-assignments") : Promise.resolve([])
        ]);
        if (cancelled) return;
        setWorkingDays(days?.days || []);
        setSelectedWorkingDays(days?.days || []);
        setWorkingDaysLoaded(true);
        setClasses(classRows || []);
        setSections(sectionRows || []);
        setYears(yearRows || []);
        setAssignments(assignmentRows || []);
        if (!can("school", "view")) {
          setReferenceError("Academic year options require the school:view permission.");
        } else if (!can("staff", "view")) {
          setReferenceError("Teacher choices require the staff:view permission.");
        } else if (!can("subjects", "view")) {
          setReferenceError("Subject choices require the subjects:view permission.");
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoadingReferences(false);
      }
    }

    if (!canRead) {
      setLoadingReferences(false);
      return undefined;
    }
    loadReferences();
    return () => { cancelled = true; };
  }, [can, canRead]);

  useEffect(() => {
    let cancelled = false;

    async function loadEntries() {
      if (!filtersSelected || !canRead) {
        setEntries([]);
        setLoadingEntries(false);
        return;
      }
      setLoadingEntries(true);
      setError("");
      const params = new URLSearchParams({ academicYearId, classId, sectionId });
      try {
        const rows = await api(`/api/timetable?${params.toString()}`);
        if (!cancelled) setEntries(rows || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoadingEntries(false);
      }
    }

    loadEntries();
    return () => { cancelled = true; };
  }, [academicYearId, classId, sectionId, filtersSelected, canRead]);

  async function refreshAfterChange() {
    const [days, rows] = await Promise.all([
      api("/api/timetable/working-days"),
      filtersSelected
        ? api(`/api/timetable?${new URLSearchParams({ academicYearId, classId, sectionId }).toString()}`)
        : Promise.resolve([])
    ]);
    setWorkingDays(days?.days || []);
    setSelectedWorkingDays(days?.days || []);
    setWorkingDaysLoaded(true);
    setEntries(rows || []);
  }

  async function saveWorkingDays(event) {
    event.preventDefault();
    setSavingWorkingDays(true);
    setWorkingDaysError("");
    setWorkingDaysSuccess("");
    try {
      const response = await api("/api/timetable/working-days", "PUT", { days: selectedWorkingDays });
      const savedDays = response.days;
      setWorkingDays(savedDays);
      setSelectedWorkingDays(savedDays);
      setWorkingDaysSuccess("Working days saved successfully.");
    } catch (err) {
      setWorkingDaysError(err.message);
    } finally {
      setSavingWorkingDays(false);
    }
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setSubjects([]);
    setShowForm(false);
  }

  async function openForm(entry = null, slot = null) {
    setError("");
    setOperationSuccess("");
    if (!canLoadFormChoices) {
      setError("Creating or editing entries requires school:view, staff:view, and subjects:view to load eligible choices.");
      return;
    }
    if (entry ? !canEdit : !canCreate) return;

    setEditingId(entry?.id || null);
    setForm(entry ? {
      dayOfWeek: entry.dayOfWeek,
      periodNumber: String(entry.periodNumber),
      subjectId: String(entry.subjectId),
      staffId: String(entry.staffId),
      room: entry.room || "",
      periodName: entry.periodName || "",
      startTime: entry.startTime || "",
      endTime: entry.endTime || "",
      status: entry.status || "ACTIVE"
    } : {
      ...emptyForm,
      dayOfWeek: slot?.dayOfWeek || workingDays[0] || "",
      periodNumber: String(slot?.periodNumber || 1)
    });
    setShowForm(true);
    setLoadingSubjects(true);
    try {
      const subjectRows = await api(`/api/classes/${classId}/subjects?academicYearId=${academicYearId}`);
      setSubjects((subjectRows || []).filter((subject) => subject.status === "ACTIVE"));
    } catch (err) {
      setError(err.message);
      setShowForm(false);
    } finally {
      setLoadingSubjects(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setOperationSuccess("");
    const payload = {
      classId: Number(classId),
      sectionId: Number(sectionId),
      academicYearId: Number(academicYearId),
      dayOfWeek: form.dayOfWeek,
      periodNumber: Number(form.periodNumber),
      periodName: form.periodName || null,
      startTime: form.startTime || null,
      endTime: form.endTime || null,
      subjectId: Number(form.subjectId),
      staffId: Number(form.staffId),
      room: form.room.trim() || null,
      status: form.status
    };
    try {
      await api(
        editingId ? `/api/timetable/${editingId}` : "/api/timetable",
        editingId ? "PUT" : "POST",
        payload
      );
      setOperationSuccess(editingId ? "Timetable entry updated." : "Timetable entry created.");
      resetForm();
    } catch (err) {
      setError(err.message);
      setSaving(false);
      return;
    }
    try {
      await refreshAfterChange();
    } catch (err) {
      setError(`Entry saved, but the timetable could not be refreshed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteEntry(entry) {
    if (!canDelete || !await confirm({
      title: "Delete timetable entry?",
      message: `Delete Period ${entry.periodNumber} for ${entry.subjectName || "this subject"}?`,
      confirmLabel: "Delete entry",
      destructive: true
    })) return;
    setError("");
    setOperationSuccess("");
    try {
      await api(`/api/timetable/${entry.id}`, "DELETE");
      setOperationSuccess("Timetable entry deleted.");
    } catch (err) {
      setError(err.message);
      return;
    }
    try {
      await refreshAfterChange();
    } catch (err) {
      setError(`Entry deleted, but the timetable could not be refreshed: ${err.message}`);
    }
  }

  function changeAcademicYear(value) {
    setAcademicYearId(value);
    setClassId("");
    setSectionId("");
  }

  function changeClass(value) {
    setClassId(value);
    setSectionId("");
  }

  if (!canRead) {
    return <p className="error">You do not have permission to view the timetable.</p>;
  }

  return (
    <div className="timetable-dashboard">
      <PageHeader
        title="Timetable"
        description="Configure school working days and manage weekly class schedules."
        actions={filtersSelected && canCreate && canLoadFormChoices && workingDays.length > 0
          ? <button type="button" onClick={() => openForm()}>Add Period</button>
          : null}
      />
      {error && <p className="error" role="alert">{error}</p>}
      {referenceError && <p className="error" role="alert">{referenceError}</p>}
      {operationSuccess && <p className="ok" role="status">{operationSuccess}</p>}
      <div className="card filter-bar timetable-filters">
        <label>
          Academic Year
          <select value={academicYearId} onChange={(event) => changeAcademicYear(event.target.value)} disabled={loadingReferences}>
            <option value="">Select academic year</option>
            {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
          </select>
        </label>
        <label>
          Class
          <select value={classId} onChange={(event) => changeClass(event.target.value)} disabled={!academicYearId || loadingReferences}>
            <option value="">Select class</option>
            {classes.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}</option>)}
          </select>
        </label>
        <label>
          Section
          <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} disabled={!classId || loadingReferences}>
            <option value="">Select section</option>
            {selectedSections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
          </select>
        </label>
      </div>

      {loadingReferences ? <p className="muted">Loading timetable setup...</p>
        : !workingDaysLoaded ? (
          <p className="muted">Working-day configuration is unavailable.</p>
        ) : (
          <>
            <section className="card timetable-working-days" aria-labelledby="working-days-heading">
              <div className="timetable-section-heading">
                <div>
                  <h3 id="working-days-heading">Working days</h3>
                  <p className="muted">Choose the days used across the school timetable.</p>
                </div>
                {can("classes", "edit") && (
                  <button
                    type="submit"
                    form="working-days-form"
                    disabled={savingWorkingDays || selectedWorkingDays.length === workingDays.length
                        && selectedWorkingDays.every((day) => workingDays.includes(day))}
                  >
                    {savingWorkingDays ? "Saving..." : "Save working days"}
                  </button>
                )}
              </div>
              {workingDaysError && <p className="error" role="alert">{workingDaysError}</p>}
              {workingDaysSuccess && <p className="ok" role="status">{workingDaysSuccess}</p>}
              {!can("classes", "edit") && <p className="muted">You have view-only access to this configuration.</p>}
              <form id="working-days-form" onSubmit={saveWorkingDays}>
                <fieldset className="working-day-options" disabled={!can("classes", "edit") || savingWorkingDays}>
                  <legend className="sr-only">Select school working days</legend>
                  {WEEKDAYS.map((day) => {
                    const checked = selectedWorkingDays.includes(day);
                    return (
                      <label className={`working-day-option${checked ? " is-selected" : ""}`} key={day}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => {
                            setWorkingDaysError("");
                            setWorkingDaysSuccess("");
                            setSelectedWorkingDays((current) => event.target.checked
                              ? [...current, day].sort((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b))
                              : current.filter((selectedDay) => selectedDay !== day));
                          }}
                        />
                        <span>{day.charAt(0) + day.slice(1).toLowerCase()}</span>
                      </label>
                    );
                  })}
                </fieldset>
                {!workingDays.length && (
                  <p className="muted working-days-empty-note">
                    No working days are currently configured. Select one or more days to enable timetable planning.
                  </p>
                )}
              </form>
            </section>
            {!workingDays.length ? (
              <div className="card timetable-empty-state">
                <h3>Timetable setup needed</h3>
                <p className="muted">Save at least one working day before creating or viewing the weekly timetable.</p>
              </div>
            ) : !filtersSelected ? (
              <div className="card timetable-empty-state">
                <h3>Select a class section</h3>
                <p className="muted">Choose an academic year, class, and section above to view its weekly timetable.</p>
              </div>
            ) : loadingEntries ? <p className="muted" role="status">Loading timetable...</p>
              : (
                <section className="card timetable-schedule" aria-label="Weekly timetable">
                  <div className="timetable-section-heading">
                    <div>
                      <h3>Weekly calendar</h3>
                      <p className="muted">Recurring weekly schedule · Select an empty slot to add a period.</p>
                    </div>
                    <div className="timetable-calendar-navigation" aria-label="Calendar navigation">
                      <button type="button" className="secondary" onClick={() => navigateWeek(-1)} aria-label="Previous week">
                        <span aria-hidden="true">‹</span> Previous Week
                      </button>
                      <button type="button" className="secondary" onClick={goToCurrentWeek} disabled={isCurrentWeek}>
                        Today
                      </button>
                      <button type="button" className="secondary" onClick={() => navigateWeek(1)} aria-label="Next week">
                        Next Week <span aria-hidden="true">›</span>
                      </button>
                    </div>
                  </div>
                  <div className="timetable-calendar-week-label" aria-live="polite">
                    <strong>{formatWeekRange(weekStart)}</strong>
                    {isCurrentWeek && <span className="timetable-current-week-badge">Current week</span>}
                  </div>
                  {entries.length === 0 && (
                    <div className="timetable-no-periods" role="status">
                      <strong>No periods have been scheduled yet</strong>
                      <span>Add the first period to start building this section's weekly timetable.</span>
                    </div>
                  )}
                  <div className="timetable-calendar-scroll">
                    <div
                      className="timetable-calendar"
                      style={{ "--calendar-day-count": calendarDays.length }}
                      role="grid"
                      aria-label="Weekly timetable by period and working day"
                    >
                      <div className="timetable-calendar-corner" role="columnheader">
                        <span>Period</span>
                      </div>
                      {calendarDays.map((day) => {
                        const dayDate = new Date(weekStart);
                        dayDate.setDate(dayDate.getDate() + WEEKDAY_INDEX[day]);
                        const isToday = dayDate.toDateString() === new Date().toDateString();
                        return (
                          <div
                            className={`timetable-calendar-day${isToday ? " is-today" : ""}`}
                            role="columnheader"
                            key={day}
                          >
                            <span>{day.charAt(0) + day.slice(1).toLowerCase()}</span>
                            <strong>{dayDate.toLocaleDateString(undefined, { day: "numeric" })}</strong>
                          </div>
                        );
                      })}
                      {PERIOD_NUMBERS.map((periodNumber) => {
                        const periodEntries = entries.filter((entry) => Number(entry.periodNumber) === periodNumber);
                        const periodMetadata = periodEntries.find((entry) => entry.periodName || entry.startTime || entry.endTime);
                        return (
                          <div className="timetable-calendar-row" role="row" key={periodNumber}>
                            <div className="timetable-calendar-period" role="rowheader">
                              <strong>{periodMetadata?.periodName || `Period ${periodNumber}`}</strong>
                              {periodMetadata?.startTime && periodMetadata?.endTime ? (
                                <span>{formatClockTime(periodMetadata.startTime)} – {formatClockTime(periodMetadata.endTime)}</span>
                              ) : (
                                <span>Period {periodNumber}</span>
                              )}
                            </div>
                            {calendarDays.map((day) => {
                              const cellEntries = periodEntries.filter((entry) => entry.dayOfWeek === day);
                              return (
                                <div
                                  className={`timetable-calendar-slot${cellEntries.length ? " has-entry" : ""}`}
                                  role="gridcell"
                                  key={`${periodNumber}-${day}`}
                                >
                                  {cellEntries.map((entry) => (
                                    <button
                                      type="button"
                                      className={`timetable-event timetable-event-color-${subjectColor(entry.subjectName)}${entry.status === "INACTIVE" ? " is-inactive" : ""}`}
                                      key={entry.id}
                                      onClick={() => setSelectedEntry(entry)}
                                      aria-label={`${entry.subjectName || `Subject ${entry.subjectId}`}, ${entry.teacherName || `Teacher ${entry.staffId}`}, ${day}, Period ${periodNumber}`}
                                    >
                                      <strong>{entry.subjectName || `Subject #${entry.subjectId}`}</strong>
                                      <span className="timetable-event-time">
                                        {entry.startTime || entry.endTime
                                          ? [formatClockTime(entry.startTime), formatClockTime(entry.endTime)].filter(Boolean).join(" – ")
                                          : "Time not set"}
                                      </span>
                                      <span>{entry.teacherName || `Teacher #${entry.staffId}`}</span>
                                      {entry.room && <span>Room {entry.room}</span>}
                                    </button>
                                  ))}
                                  {!cellEntries.length && canCreate && canLoadFormChoices && (
                                    <button
                                      type="button"
                                      className="timetable-calendar-add"
                                      aria-label={`Add entry ${day}, Period ${periodNumber}`}
                                      onClick={() => openForm(null, { dayOfWeek: day, periodNumber })}
                                    >
                                      <span aria-hidden="true">+</span> Add period
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}
          </>
        )}

      <ActionModal
        open={Boolean(selectedEntry)}
        title={selectedEntry?.subjectName || "Timetable entry"}
        onClose={() => setSelectedEntry(null)}
      >
        {selectedEntry && (
          <div className="timetable-entry-details">
            <p><strong>Teacher</strong><span>{selectedEntry.teacherName || `Teacher #${selectedEntry.staffId}`}</span></p>
            <p><strong>Day</strong><span>{selectedEntry.dayOfWeek.charAt(0) + selectedEntry.dayOfWeek.slice(1).toLowerCase()}</span></p>
            <p><strong>Period</strong><span>{selectedEntry.periodName || `Period ${selectedEntry.periodNumber}`}</span></p>
            <p><strong>Time</strong><span>{selectedEntry.startTime || selectedEntry.endTime
              ? [formatClockTime(selectedEntry.startTime), formatClockTime(selectedEntry.endTime)].filter(Boolean).join(" – ")
              : "Not set"}</span></p>
            <p><strong>Room</strong><span>{selectedEntry.room || "Not set"}</span></p>
            <p><strong>Status</strong><span>{selectedEntry.status || "ACTIVE"}</span></p>
            <div className="row">
              {canEdit && canLoadFormChoices && (
                <button
                  type="button"
                  onClick={() => {
                    const entry = selectedEntry;
                    setSelectedEntry(null);
                    openForm(entry);
                  }}
                >
                  Edit entry
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    const entry = selectedEntry;
                    setSelectedEntry(null);
                    await deleteEntry(entry);
                  }}
                >
                  Delete entry
                </button>
              )}
            </div>
          </div>
        )}
      </ActionModal>

      <ActionModal
        open={showForm}
        title={editingId ? "Edit timetable entry" : "Create timetable entry"}
        onClose={resetForm}
        size="lg"
      >
        {error && <p className="error" role="alert">{error}</p>}
        {loadingSubjects ? <p className="muted">Loading eligible subjects...</p> : (
          <form className="card form-card timetable-form" onSubmit={save}>
            <label>
              Working day
              <select required value={form.dayOfWeek} onChange={(event) => setForm({ ...form, dayOfWeek: event.target.value })}>
                {workingDays.map((day) => <option key={day} value={day}>{day}</option>)}
              </select>
            </label>
            <label>
              Period
              <select required value={form.periodNumber} onChange={(event) => setForm({ ...form, periodNumber: event.target.value })}>
                {PERIOD_NUMBERS.map((period) => <option key={period} value={period}>{period}</option>)}
              </select>
            </label>
            <label>
              Subject
              <select required value={form.subjectId} onChange={(event) => setForm({ ...form, subjectId: event.target.value, staffId: "" })}>
                <option value="">Select subject</option>
                {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
              </select>
            </label>
            <label>
              Teacher
              <select required value={form.staffId} onChange={(event) => setForm({ ...form, staffId: event.target.value })}>
                <option value="">Select eligible teacher</option>
                {eligibleTeachers.map(([staffId, teacherName]) => <option key={staffId} value={staffId}>{teacherName}</option>)}
              </select>
            </label>
            <label>
              Room (optional)
              <input value={form.room} onChange={(event) => setForm({ ...form, room: event.target.value })} />
            </label>
            <label>
              Period name (optional)
              <input value={form.periodName} onChange={(event) => setForm({ ...form, periodName: event.target.value })} />
            </label>
            <label>
              Start time (optional)
              <input type="time" value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} />
            </label>
            <label>
              End time (optional)
              <input type="time" value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })} />
            </label>
            {!subjects.length && <p className="error field-span">No active subjects are mapped to this class and academic year.</p>}
            {!eligibleTeachers.length && <p className="error field-span">No active teacher assignment matches this section and subject.</p>}
            <p className="muted timetable-form-note">Period numbers are 1–12. No clock-time rules are applied.</p>
            <div className="row">
              <button disabled={saving || !subjects.length || !eligibleTeachers.length}>
                {saving ? "Saving..." : editingId ? "Save changes" : "Create entry"}
              </button>
              <button type="button" className="secondary" onClick={resetForm}>Cancel</button>
            </div>
          </form>
        )}
      </ActionModal>
    </div>
  );
}
