import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client.js";
import PageHeader from "../components/PageHeader.jsx";
import TableWrap from "../components/TableWrap.jsx";
import FormField from "../components/FormField.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";

const emptyRequest = {
  fromAcademicYearId: "",
  toAcademicYearId: "",
  sourceClassId: ""
};

const decisionLabels = {
  PROMOTED: "Promoted",
  NOT_PROMOTED: "Not promoted",
  TRANSFERRED: "Transferred",
  LEFT: "Left"
};

export default function StudentPromotionPage() {
  const confirmAction = useConfirmation();
  const [years, setYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [form, setForm] = useState(emptyRequest);
  const [preview, setPreview] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [promotionLoading, setPromotionLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingOptions(true);
    setOptionsError("");
    Promise.all([api("/api/academic-years"), api("/api/classes"), api("/api/sections")])
      .then(([yearRows, classRows, sectionRows]) => {
        if (!active) return;
        setYears(Array.isArray(yearRows) ? yearRows : []);
        setClasses(Array.isArray(classRows) ? classRows : []);
        setSections(Array.isArray(sectionRows) ? sectionRows : []);
      })
      .catch((err) => {
        if (active) setOptionsError(err.message);
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const sourceClasses = useMemo(() => {
    const availableClassIds = new Set(sections
      .filter((section) => String(section.academicYearId) === String(form.fromAcademicYearId)
        && section.status === "ACTIVE")
      .map((section) => String(section.classId)));
    return classes.filter((schoolClass) => availableClassIds.has(String(schoolClass.id)));
  }, [classes, sections, form.fromAcademicYearId]);

  const promotionCount = useMemo(
    () => preview?.rows.filter((row) => !row.promotionBlocked && row.status === "PROMOTED").length || 0,
    [preview]
  );
  const blockedRows = useMemo(
    () => preview?.rows.filter((row) => row.promotionBlocked) || [],
    [preview]
  );
  const fromYearName = years.find((year) => String(year.id) === String(form.fromAcademicYearId))?.name;
  const toYearName = years.find((year) => String(year.id) === String(form.toAcademicYearId))?.name;

  function update(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "fromAcademicYearId" ? { sourceClassId: "" } : {})
    }));
    setPreview(null);
    setSummary(null);
    setError("");
    setFieldErrors((current) => ({
      ...current,
      [field]: "",
      ...(field === "fromAcademicYearId" ? { sourceClassId: "" } : {})
    }));
  }

  async function loadPreview(event) {
    event.preventDefault();
    setError("");
    setSummary(null);
    const validationErrors = {};
    if (!form.fromAcademicYearId) validationErrors.fromAcademicYearId = "Choose the current academic year.";
    if (!form.toAcademicYearId) validationErrors.toAcademicYearId = "Choose the new academic year.";
    if (form.fromAcademicYearId && form.fromAcademicYearId === form.toAcademicYearId) {
      validationErrors.toAcademicYearId = "Choose a different academic year.";
    }
    if (!form.sourceClassId) validationErrors.sourceClassId = "Choose a class to move.";
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setError("Complete the highlighted fields before you preview.");
      return;
    }

    setPreviewLoading(true);
    setPreview(null);
    try {
      const result = await api("/api/student-promotions/preview", "POST", {
        ...form,
        fromAcademicYearId: Number(form.fromAcademicYearId),
        toAcademicYearId: Number(form.toAcademicYearId),
        sourceClassId: Number(form.sourceClassId)
      });
      if (!Array.isArray(result?.rows)) {
        throw new Error("The preview could not be shown. Please try again.");
      }
      setPreview(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }

  function setStatus(studentId, status) {
    setPreview((current) => ({
      ...current,
      rows: current.rows.map((row) => row.studentId === studentId ? { ...row, status } : row)
    }));
  }

  async function confirmPromotion() {
    if (!preview || promotionLoading || confirming) return;
    setConfirming(true);
    try {
      const accepted = await confirmAction({
        title: "Confirm student promotion?",
        message: `This will apply the decisions you reviewed for ${preview.rows.length} student(s) in ${preview.fromClass} for ${fromYearName}. ${promotionCount} will be promoted to ${preview.toClass} in ${toYearName}. Students marked as unable to move will be skipped.`,
        confirmLabel: "Promote students",
      });
      if (!accepted) return;

      setError("");
      setPromotionLoading(true);
      const result = await api("/api/student-promotions/confirm", "POST", {
        ...form,
        fromAcademicYearId: Number(form.fromAcademicYearId),
        toAcademicYearId: Number(form.toAcademicYearId),
        sourceClassId: Number(form.sourceClassId),
        decisions: preview.rows.map((row) => ({
          studentId: row.studentId,
          status: row.status
        }))
      });
      setSummary(result);
      setPreview(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirming(false);
      setPromotionLoading(false);
    }
  }

  return (
    <div className="student-promotion-page">
      <PageHeader title="Promote Students" description="Move students to the next class for a new academic year." />

      {optionsError && (
        <ErrorState
          title="Promotion options could not be loaded"
          message={optionsError}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      )}
      {error && <ErrorState title="Please check and try again" message={error} />}

      <form className="promotion-steps" onSubmit={loadPreview}>
        <section className="card promotion-step" aria-labelledby="promotion-step-years">
          <div className="promotion-step-heading">
            <span className="promotion-step-number" aria-hidden="true">1</span>
            <div>
              <h2 id="promotion-step-years">Select Academic Years</h2>
              <p>Choose the school year students are in and the new school year they will move into.</p>
            </div>
          </div>
          {loadingOptions ? (
            <LoadingState>Loading academic years...</LoadingState>
          ) : (
            <div className="promotion-fields">
              <FormField label="Current Academic Year (From)" hint="The year students are in now.">
                <select
                  value={form.fromAcademicYearId}
                  onChange={(event) => update("fromAcademicYearId", event.target.value)}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.fromAcademicYearId)}
                  aria-describedby={`promotion-from-help${fieldErrors.fromAcademicYearId ? " promotion-from-error" : ""}`}
                >
                  <option value="">Choose current academic year</option>
                  {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
                </select>
                <span className="promotion-sr-only" id="promotion-from-help">The academic year students are currently in.</span>
                {fieldErrors.fromAcademicYearId && <span className="promotion-field-error" id="promotion-from-error">{fieldErrors.fromAcademicYearId}</span>}
              </FormField>
              <FormField label="New Academic Year (To)" hint="The year students will move into.">
                <select
                  value={form.toAcademicYearId}
                  onChange={(event) => update("toAcademicYearId", event.target.value)}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.toAcademicYearId)}
                  aria-describedby={`promotion-to-help${fieldErrors.toAcademicYearId ? " promotion-to-error" : ""}`}
                >
                  <option value="">Choose new academic year</option>
                  {years
                    .filter((year) => String(year.id) !== String(form.fromAcademicYearId) && year.status !== "ARCHIVED")
                    .map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
                </select>
                <span className="promotion-sr-only" id="promotion-to-help">Choose a different year that is not archived.</span>
                {fieldErrors.toAcademicYearId && <span className="promotion-field-error" id="promotion-to-error">{fieldErrors.toAcademicYearId}</span>}
              </FormField>
            </div>
          )}
        </section>

        <section className="card promotion-step" aria-labelledby="promotion-step-class">
          <div className="promotion-step-heading">
            <span className="promotion-step-number" aria-hidden="true">2</span>
            <div>
              <h2 id="promotion-step-class">Select Class</h2>
              <p>Choose the class whose students you want to move.</p>
            </div>
          </div>
          {loadingOptions ? (
            <LoadingState>Loading classes...</LoadingState>
          ) : (
            <FormField label="Class to move">
              <select
                value={form.sourceClassId}
                onChange={(event) => update("sourceClassId", event.target.value)}
                disabled={!form.fromAcademicYearId || optionsError}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.sourceClassId)}
                aria-describedby={fieldErrors.sourceClassId ? "promotion-class-error" : undefined}
              >
                <option value="">
                  {form.fromAcademicYearId ? "Choose a class" : "Choose the current year first"}
                </option>
                {sourceClasses.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}</option>
                ))}
              </select>
              {form.fromAcademicYearId && sourceClasses.length === 0 && (
                <span className="form-field-hint">No active classes are available for this academic year.</span>
              )}
              {fieldErrors.sourceClassId && <span className="promotion-field-error" id="promotion-class-error">{fieldErrors.sourceClassId}</span>}
            </FormField>
          )}
        </section>

        <section className="card promotion-step" aria-labelledby="promotion-step-preview">
          <div className="promotion-step-heading">
            <span className="promotion-step-number" aria-hidden="true">3</span>
            <div>
              <h2 id="promotion-step-preview">Preview Promotion</h2>
              <p>Review every student before you choose to promote them. Nothing changes until you confirm.</p>
            </div>
          </div>
          <button type="submit" disabled={loadingOptions || Boolean(optionsError) || previewLoading || promotionLoading || confirming}>
            {previewLoading ? "Preparing preview..." : "Preview Promotion"}
          </button>
        </section>
      </form>

      {preview && (
        <section className="card promotion-preview" aria-labelledby="promotion-review-heading">
          <div className="promotion-preview-heading">
            <div>
              <h2 id="promotion-review-heading">Review students</h2>
              <p>
                {fromYearName} · {preview.fromClass} <span aria-hidden="true">→</span> {toYearName} · {preview.toClass}
              </p>
            </div>
            <div className="promotion-count" aria-live="polite">
              <strong>{promotionCount}</strong>
              <span>to be promoted</span>
            </div>
          </div>

          {blockedRows.length > 0 && (
            <div className="promotion-blocked-summary" role="status">
              <strong>{blockedRows.length} student(s) cannot be promoted right now.</strong>
              <span>Read the reason beside each student. They will be skipped.</span>
            </div>
          )}

          {!preview.rows?.length ? (
            <EmptyState title="No students to review" message="There are no students in this class for the selected academic year." />
          ) : (
            <TableWrap>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    <th scope="col">Current class and section</th>
                    <th scope="col">New class and section</th>
                    <th scope="col">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => (
                    <tr key={row.studentId} className={row.promotionBlocked ? "promotion-row-blocked" : ""}>
                      <td>
                        <strong>{row.studentName}</strong>
                        {row.admissionNumber && <span className="promotion-admission-number">ID: {row.admissionNumber}</span>}
                      </td>
                      <td>{row.currentClass} · {row.currentSection}</td>
                      <td>
                        {row.newClass} · {row.newSection || "Section not available"}
                      </td>
                      <td>
                        <label className="promotion-decision">
                          <span className="promotion-sr-only">Decision for {row.studentName}</span>
                          <select
                            value={row.status}
                            disabled={row.promotionBlocked || promotionLoading || confirming}
                            onChange={(event) => setStatus(row.studentId, event.target.value)}
                          >
                            {Object.entries(decisionLabels).map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                        </label>
                        {row.issue && <span className="promotion-issue">{row.issue}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}

          {preview.rows?.length > 0 && (
            <div className="promotion-final-action">
              <p>Check each student and decision. The next step will ask you to confirm before any changes are made.</p>
              <button
                type="button"
                className="promotion-confirm-button"
                onClick={confirmPromotion}
                disabled={!promotionCount || promotionLoading || confirming}
              >
                {confirming ? "Waiting for confirmation..." : promotionLoading ? "Promoting students..." : "Confirm and Promote"}
              </button>
            </div>
          )}
        </section>
      )}

      {summary && (
        <section className="card promotion-result" aria-live="polite">
          <div>
            <h2>Promotion complete</h2>
            <p>The promotion has finished. Here is what happened:</p>
          </div>
          <dl className="promotion-result-counts">
            <div><dt>Students checked</dt><dd>{summary.totalProcessed}</dd></div>
            <div><dt>Promoted</dt><dd>{summary.promoted}</dd></div>
            <div><dt>Not promoted</dt><dd>{summary.notPromoted}</dd></div>
            <div><dt>Transferred</dt><dd>{summary.transferred}</dd></div>
            <div><dt>Left</dt><dd>{summary.left}</dd></div>
            <div><dt>Blocked or failed</dt><dd>{summary.failed}</dd></div>
          </dl>
        </section>
      )}
    </div>
  );
}
