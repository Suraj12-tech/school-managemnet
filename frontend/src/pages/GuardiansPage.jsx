import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import BulkImportModal from "../components/BulkImportModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";
import FormField from "../components/FormField.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";

const emptyForm = {
  fullName: "", relationType: "FATHER", phone: "", email: "", address: "",
  occupation: "", emergencyContact: false, status: "ACTIVE"
};
const relationshipLabels = {
  FATHER: "Father",
  MOTHER: "Mother",
  LEGAL_GUARDIAN: "Legal guardian",
  OTHER: "Other"
};

function formatRelationship(value) {
  return relationshipLabels[value] || value || "—";
}

export default function GuardiansPage() {
  const confirm = useConfirmation();
  const location = useLocation();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatusId, setChangingStatusId] = useState(null);

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const result = await api("/api/guardians");
      setRows(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const editId = new URLSearchParams(location.search).get("edit");
    const guardian = rows.find((row) => String(row.id) === editId);
    if (guardian) {
      edit(guardian);
      navigate("/guardians", { replace: true });
    }
  }, [location.search, rows]);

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
    setSaving(true);
    setFormError("");
    setError("");
    setMessage("");
    try {
      if (editingId) await api(`/api/guardians/${editingId}`, "PUT", form);
      else await api("/api/guardians", "POST", form);
      const wasEditing = Boolean(editingId);
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setMessage(wasEditing ? "Guardian details saved." : "Guardian added.");
      await load(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function edit(row) {
    setEditingId(row.id);
    setFormError("");
    try {
      const details = await api(`/api/guardians/${row.id}`);
      setForm({ ...emptyForm, ...details });
      setShowForm(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleStatus(row) {
    if (changingStatusId === row.id) return;
    const nextStatus = row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const accepted = await confirm({
      title: `${nextStatus === "ACTIVE" ? "Activate" : "Deactivate"} ${row.fullName}?`,
      message: nextStatus === "ACTIVE"
        ? "This guardian will be marked active again."
        : "This guardian will be marked inactive. Their saved details and student links will not be removed.",
      confirmLabel: `${nextStatus === "ACTIVE" ? "Activate" : "Deactivate"} guardian`,
      destructive: nextStatus === "INACTIVE"
    });
    if (!accepted) return;

    setChangingStatusId(row.id);
    setError("");
    setMessage("");
    try {
      await api(`/api/guardians/${row.id}/status`, "PATCH", { status: nextStatus });
      setMessage(`Guardian ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}.`);
      await load(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setChangingStatusId(null);
    }
  }

  const guardianImportKeys = new Set(
    rows.map((row) => `${row.fullName || ""}|${row.phone || ""}`.toLowerCase())
  );

  function mapImportedGuardian(row) {
    return {
      fullName: row.fullName?.trim(),
      relationType: row.relationType?.trim() || "OTHER",
      phone: row.phone?.trim(),
      email: row.email?.trim(),
      address: row.address?.trim(),
      occupation: row.occupation?.trim() || undefined,
      emergencyContact: String(row.emergencyContact || "false").toLowerCase() === "true",
      status: row.status?.trim() || "ACTIVE"
    };
  }

  const searchTerm = query.trim().toLowerCase();
  const visibleRows = rows.filter((row) => {
    const students = row.students || [];
    const searchable = [
      row.fullName,
      row.email,
      row.phone,
      formatRelationship(row.relationType),
      ...students.flatMap((student) => [
        student.studentName,
        student.admissionNumber,
        student.relationshipType && formatRelationship(student.relationshipType)
      ])
    ].filter(Boolean).join(" ").toLowerCase();
    return searchable.includes(searchTerm)
      && (statusFilter === "ALL" || row.status === statusFilter);
  });
  const activeCount = rows.filter((row) => row.status === "ACTIVE").length;
  const inactiveCount = rows.filter((row) => row.status === "INACTIVE").length;

  function resetFilters() {
    setQuery("");
    setStatusFilter("ALL");
  }

  return (
    <div className="guardians-management-page">
      <PageHeader
        title="Guardians"
        description="Manage parents, their contact details and linked students."
        actions={<>
          <button type="button" onClick={openCreate}>Add Guardian</button>
          <button type="button" className="secondary" onClick={() => setShowImport(true)}>Import CSV</button>
        </>}
      />

      {message && <p className="ok guardians-notice" role="status" aria-live="polite">{message}</p>}
      {error && <ErrorState title="Guardian information could not be loaded or updated" message={error} onRetry={() => load()} />}

      <section className="guardians-summary" aria-label="Guardian summary">
        <article className="card guardians-summary-card">
          <span>Total Guardians</span>
          <strong>{loading ? "—" : rows.length}</strong>
        </article>
        <article className="card guardians-summary-card">
          <span>Active Guardians</span>
          <strong>{loading ? "—" : activeCount}</strong>
        </article>
        <article className="card guardians-summary-card">
          <span>Inactive Guardians</span>
          <strong>{loading ? "—" : inactiveCount}</strong>
        </article>
      </section>

      <section className="card guardians-toolbar" aria-label="Search and filter guardians">
        <FormField label="Search guardians">
          <input
            type="search"
            placeholder="Name, phone, email, or student"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </FormField>
        <FormField label="Guardian status">
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </FormField>
        <button type="button" className="secondary guardians-reset" onClick={resetFilters}>Reset filters</button>
      </section>

      <ActionModal
        open={showForm}
        title={editingId ? "Edit guardian" : "Add guardian"}
        onClose={closeForm}
      >
        <form className="card form-card guardians-form" onSubmit={save}>
          {formError && <ErrorState title="Guardian could not be saved" message={formError} />}
          <FormField label="Full name" required>
            <input required value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} />
          </FormField>
          <FormField label="Relationship">
            <select value={form.relationType} onChange={(event) => setForm({ ...form, relationType: event.target.value })}>
              <option value="FATHER">Father</option><option value="MOTHER">Mother</option>
              <option value="LEGAL_GUARDIAN">Legal guardian</option><option value="OTHER">Other</option>
            </select>
          </FormField>
          <FormField label="Mobile number" required>
            <input required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </FormField>
          <FormField label="Email" required>
            <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </FormField>
          <FormField label="Address" required>
            <input required value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          </FormField>
          <FormField label="Occupation (optional)">
            <input value={form.occupation || ""} onChange={(event) => setForm({ ...form, occupation: event.target.value })} />
          </FormField>
          <label className="guardians-emergency-option">
            <input type="checkbox" checked={form.emergencyContact} onChange={(event) => setForm({ ...form, emergencyContact: event.target.checked })} />
            Emergency contact
          </label>
          <FormField label="Status">
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
          </FormField>
          <div className="guardians-form-actions">
            <button type="submit" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add guardian"}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={saving}>Cancel</button>
          </div>
        </form>
      </ActionModal>

      <BulkImportModal
        open={showImport}
        onClose={() => { setShowImport(false); load(); }}
        title="Import guardians"
        columns={["fullName", "relationType", "phone", "email", "address", "occupation", "emergencyContact", "status"]}
        requiredColumns={["fullName", "phone", "email", "address"]}
        existingKeys={guardianImportKeys}
        keyOf={(row) => `${row.fullName || ""}|${row.phone || ""}`.toLowerCase()}
        mapRow={mapImportedGuardian}
        createRow={(payload) => api("/api/guardians", "POST", payload)}
      />

      <section className="card guardians-table-section" aria-labelledby="guardian-list-heading">
        <div className="guardians-table-heading">
          <div>
            <h2 id="guardian-list-heading">Guardian list</h2>
            <p>{visibleRows.length} {visibleRows.length === 1 ? "guardian" : "guardians"} shown</p>
          </div>
        </div>
        {loading ? (
          <LoadingState>Loading guardians...</LoadingState>
        ) : error && !rows.length ? null : rows.length === 0 ? (
          <EmptyState
            title="No guardians yet"
            message="Add a guardian or import a CSV file to get started."
            action={<button type="button" onClick={openCreate}>Add Guardian</button>}
          />
        ) : visibleRows.length === 0 ? (
          <EmptyState title="No guardians match these filters" message="Try changing your search or status filter." />
        ) : (
          <TableWrap label="Guardian list">
            <table className="guardians-table">
              <thead>
                <tr>
                  <th scope="col">Guardian</th>
                  <th scope="col">Relationship</th>
                  <th scope="col">Phone number</th>
                  <th scope="col">Email</th>
                  <th scope="col">Associated students</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="guardians-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((guardian) => (
                  <tr key={guardian.id}>
                    <td>
                      <Link className="guardian-name-link" to={`/guardians/${guardian.id}`}>{guardian.fullName}</Link>
                    </td>
                    <td>{formatRelationship(guardian.relationType)}</td>
                    <td>
                      {guardian.phone
                        ? <a className="guardian-contact-link" href={`tel:${guardian.phone}`}>{guardian.phone}</a>
                        : "—"}
                    </td>
                    <td>
                      {guardian.email
                        ? <a className="guardian-contact-link" href={`mailto:${guardian.email}`}>{guardian.email}</a>
                        : "—"}
                    </td>
                    <td>
                      {guardian.students?.length ? (
                        <ul className="guardian-student-list">
                          {guardian.students.map((student) => (
                            <li key={student.studentId}>
                              <Link to={`/students/${student.studentId}`}>{student.studentName}</Link>
                              <span>Admission no. {student.admissionNumber || "—"}</span>
                              {student.relationshipType && <span>{formatRelationship(student.relationshipType)}</span>}
                            </li>
                          ))}
                        </ul>
                      ) : <span className="guardian-no-students">No student linked</span>}
                    </td>
                    <td><StatusBadge value={guardian.status} /></td>
                    <td>
                      <div className="guardian-row-actions">
                        <button type="button" className="secondary" onClick={() => edit(guardian)}>Edit</button>
                        <details className="guardian-more-actions">
                          <summary aria-label={`More actions for ${guardian.fullName}`}>More</summary>
                          <div>
                            <button
                              type="button"
                              disabled={changingStatusId === guardian.id}
                              onClick={() => toggleStatus(guardian)}
                            >
                              {guardian.status === "ACTIVE" ? "Deactivate" : "Activate"}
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
