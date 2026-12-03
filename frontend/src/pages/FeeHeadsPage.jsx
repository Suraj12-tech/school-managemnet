import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import FormField from "../components/FormField.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";

export default function FeeHeadsPage() {
  const confirm = useConfirmation();
  const [rows, setRows] = useState([]);
  const empty = { name: "", code: "", description: "", status: "ACTIVE" };
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try { setRows(await api("/api/fee-heads")); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  function openForm(row) {
    if (row) {
      setEditing(row);
      setForm({ name: row.name, code: row.code, description: row.description || "", status: row.status || "ACTIVE" });
    } else {
      setEditing(null);
      setForm(empty);
    }
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(empty);
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      await api(editing ? `/api/fee-heads/${editing.id}` : "/api/fee-heads", editing ? "PUT" : "POST", form);
      closeForm();
      await load();
    } catch (err) { setError(err.message || "Unable to save fee head"); }
  }

  async function changeStatus(row) {
    try {
      await api(`/api/fee-heads/${row.id}/status`, "PATCH", { status: row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" });
      await load();
    } catch (err) { setError(err.message || "Unable to update status"); }
  }

  async function remove(row) {
    if (!await confirm({ title: "Delete fee head?", message: `Delete "${row.name}"?`, confirmLabel: "Delete fee head", destructive: true })) return;
    try { await api(`/api/fee-heads/${row.id}`, "DELETE"); await load(); }
    catch (err) { setError(err.message || "Unable to delete fee head"); }
  }
  const visibleRows = rows.filter((row) => `${row.name} ${row.code} ${row.description || ""}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="fee-heads-page">
      <PageHeader title="Fee heads" description="Define the charges used to build fee structures." actions={<button type="button" onClick={() => openForm()}>Add Fee Head</button>} />
      <ActionModal open={showForm} title={editing ? "Edit fee head" : "Create fee head"} onClose={closeForm}>
        <form className="card form-card" onSubmit={save}>
          <FormField label="Fee head name" required><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></FormField>
          <FormField label="Code" required><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></FormField>
          <FormField label="Description"><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></FormField>
          <FormField label="Status"><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></FormField>
          <button>{editing ? "Update fee head" : "Add fee head"}</button>
          {editing && <button type="button" className="secondary" onClick={closeForm}>Cancel</button>}
        </form>
      </ActionModal>
      <div className="card filter-bar fee-heads-search">
        <FormField label="Search fee heads" className="fee-heads-search-field">
          <input type="search" placeholder="Search by name, code or description" value={query} onChange={(e) => setQuery(e.target.value)} />
        </FormField>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? <LoadingState>Loading fee heads...</LoadingState> : error && !rows.length
        ? null : !visibleRows.length
        ? <EmptyState title="No fee heads found" message={query ? "Try a different search." : "Create a fee head to start building fee structures."} />
        : <TableWrap label="Fee heads">
          <table className="fee-heads-table">
            <colgroup>
              <col className="fee-heads-column-name" />
              <col className="fee-heads-column-code" />
              <col className="fee-heads-column-description" />
              <col className="fee-heads-column-status" />
              <col className="fee-heads-column-actions" />
            </colgroup>
            <thead><tr><th>Name</th><th>Code</th><th>Description</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{visibleRows.map((r) => <tr key={r.id}>
              <td className="fee-heads-name">{r.name}</td>
              <td>{r.code}</td>
              <td className="fee-heads-description">{r.description || "-"}</td>
              <td><StatusBadge value={r.status} /></td>
              <td>
                <div className="fee-heads-row-actions">
                  <button type="button" className="secondary fee-heads-action-view" onClick={() => setViewing(r)}>View</button>
                  <button type="button" className="secondary fee-heads-action-edit" onClick={() => openForm(r)}>Edit</button>
                  <button type="button" className="secondary fee-heads-action-status" onClick={() => changeStatus(r)}>{r.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>
                  <button type="button" className="danger fee-heads-action-delete" onClick={() => remove(r)}>Delete</button>
                </div>
              </td>
            </tr>)}</tbody>
          </table>
        </TableWrap>}
      <ActionModal open={Boolean(viewing)} title={viewing?.name || "Fee head details"} onClose={() => setViewing(null)}>
        {viewing && <div className="fee-head-details">
          <p><strong>Code:</strong> {viewing.code}</p>
          <p><strong>Description:</strong> {viewing.description || "No description"}</p>
          <p><strong>Status:</strong> <StatusBadge value={viewing.status} /></p>
        </div>}
      </ActionModal>
    </div>
  );
}
