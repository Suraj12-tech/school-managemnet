import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import FormField from "../components/FormField.jsx";

const emptyForm = { name: "", category: "GENERAL", academicYearId: "", classId: "", status: "ACTIVE", items: [] };

export default function FeeStructuresPage() {
  const confirm = useConfirmation();
  const [structures, setStructures] = useState([]);
  const [years, setYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [heads, setHeads] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  async function load() {
    const [structureRows, yearRows, classRows, headRows] = await Promise.all([
      api("/api/fee-structures"), api("/api/academic-years"),
      api("/api/classes"), api("/api/fee-heads")
    ]);
    setStructures(structureRows);
    setYears(yearRows);
    setClasses(classRows);
    setHeads(headRows.filter((head) => head.status === "ACTIVE"));
  }
  useEffect(() => { load().catch((err) => setError(err.message)); }, []);

  function setItem(index, field, value) {
    const items = form.items.map((item, i) => i === index ? { ...item, [field]: value } : item);
    setForm({ ...form, items });
  }

  function total(items) {
    return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  function openForm(row) {
    if (row) {
      setEditing(row);
      setForm({
        name: row.name, category: row.category, academicYearId: String(row.academicYearId),
        classId: String(row.classId), status: row.status || "ACTIVE",
        items: (row.items || []).map((item) => ({ feeHeadId: String(item.feeHeadId), amount: item.amount }))
      });
    } else {
      setEditing(null);
      setForm(emptyForm);
    }
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      if (!form.items.length) throw new Error("Add at least one fee item");
      await api(editing ? `/api/fee-structures/${editing.id}` : "/api/fee-structures",
        editing ? "PUT" : "POST", {
          ...form,
          academicYearId: Number(form.academicYearId),
          classId: Number(form.classId),
          items: form.items.map((item) => ({ feeHeadId: Number(item.feeHeadId), amount: Number(item.amount) }))
        });
      closeForm();
      await load();
    } catch (err) { setError(err.message || "Unable to save fee structure"); }
  }

  async function open(row) {
    try { setViewing(await api(`/api/fee-structures/${row.id}`)); }
    catch (err) { setError(err.message); }
  }

  function edit(row) {
    setViewing(null);
    openForm(row);
  }

  async function changeStatus(row) {
    try {
      await api(`/api/fee-structures/${row.id}/status`, "PATCH",
        { status: row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" });
      await load();
    } catch (err) { setError(err.message || "Unable to update status"); }
  }

  async function remove(row) {
    if (!await confirm({ title: "Delete fee structure?", message: `Delete "${row.name}"?`, confirmLabel: "Delete structure", destructive: true })) return;
    try { await api(`/api/fee-structures/${row.id}`, "DELETE"); await load(); }
    catch (err) { setError(err.message || "Unable to delete fee structure"); }
  }
  const visibleRows = structures.filter((row) =>
    `${row.name} ${row.category} ${row.academicYear} ${row.className}`.toLowerCase().includes(query.toLowerCase())
    && (statusFilter === "ALL" || row.status === statusFilter)
  );
  const hasActiveFilters = Boolean(query.trim()) || statusFilter !== "ALL";

  function resetFilters() {
    setQuery("");
    setStatusFilter("ALL");
  }

  return (
    <div className="fee-structures-page">
      <PageHeader title="Fee structures" description="Combine fee heads into charges for a class and academic year." actions={<button type="button" onClick={() => openForm()}>Add Fee Structure</button>} />
      <ActionModal open={showForm} title={editing ? "Edit fee structure" : "Create fee structure"} onClose={closeForm} size="lg">
        <form className="card form-card" onSubmit={save}>
          <FormField label="Structure name" required><input required value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} /></FormField>
          <FormField label="Category" required><select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            <option value="GENERAL">General</option><option value="STAFF_WARD">Staff ward</option><option value="SCHOLARSHIP">Scholarship</option>
          </select></FormField>
          <FormField label="Academic year" required><select required value={form.academicYearId} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}>
            <option value="">Academic year</option>
            {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
          </select></FormField>
          <FormField label="Class" required><select required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
            <option value="">Class</option>
            {classes.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}</option>)}
          </select></FormField>
          <FormField label="Status"><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
          </select></FormField>
          <h4>Fee items</h4>
          {form.items.map((item, index) => (
            <div className="form-row" key={index}>
              <FormField label={`Fee head ${index + 1}`} required><select required value={item.feeHeadId} onChange={(e) => setItem(index, "feeHeadId", e.target.value)}>
                <option value="">Fee head</option>
                {heads.map((head) => <option key={head.id} value={head.id}>{head.name} ({head.code})</option>)}
              </select></FormField>
              <FormField label={`Amount for fee head ${index + 1}`} required><input required min="0" type="number" step="0.01" value={item.amount}
                onChange={(e) => setItem(index, "amount", e.target.value)} /></FormField>
              <button type="button" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}>Remove</button>
            </div>
          ))}
          <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { feeHeadId: "", amount: "" }] })}>Add fee head</button>
          <strong>Total: {total(form.items).toFixed(2)}</strong>
          <button>{editing ? "Update structure" : "Create structure"}</button>
          {editing && <button type="button" className="secondary" onClick={closeForm}>Cancel</button>}
        </form>
      </ActionModal>
      <section className="card fee-structures-filters" aria-label="Find fee structures">
        <FormField label="Search fee structures" className="fee-structures-search-field">
          <input type="search" placeholder="Name, category, class, or academic year" value={query} onChange={(e) => setQuery(e.target.value)} />
        </FormField>
        <FormField label="Status" className="fee-structures-status-field">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
          </select>
        </FormField>
        <div className="fee-structures-filter-actions">
          <button type="button" className="secondary" onClick={resetFilters} disabled={!hasActiveFilters}>Reset</button>
        </div>
        <p className="fee-structures-result-count" aria-live="polite">
          Showing {visibleRows.length} of {structures.length} fee structures
        </p>
      </section>
      {error && <div className="error">{error}</div>}
      <TableWrap label="Fee structures">
        <table className="fee-structures-table">
          <colgroup>
            <col className="fee-structures-column-name" />
            <col className="fee-structures-column-category" />
            <col className="fee-structures-column-year" />
            <col className="fee-structures-column-class" />
            <col className="fee-structures-column-amount" />
            <col className="fee-structures-column-status" />
            <col className="fee-structures-column-actions" />
          </colgroup>
          <thead><tr><th>Name</th><th>Category</th><th>Academic Year</th><th>Class</th><th>Total Amount</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{visibleRows.map((row) => <tr key={row.id}>
            <td className="fee-structures-name">{row.name}</td>
            <td>{row.category}</td>
            <td>{row.academicYear || row.academicYearId}</td>
            <td>{row.className || row.classId}</td>
            <td className="fee-structures-amount">{Number(row.totalAmount || 0).toFixed(2)}</td>
            <td><StatusBadge value={row.status} /></td>
            <td>
              <div className="fee-structures-row-actions">
                <button type="button" className="secondary fee-structures-action-view" onClick={() => open(row)}>View</button>
                <button type="button" className="secondary fee-structures-action-edit" onClick={() => edit(row)}>Edit</button>
                <button type="button" className="secondary fee-structures-action-status" onClick={() => changeStatus(row)}>{row.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>
                <button type="button" className="danger fee-structures-action-delete" onClick={() => remove(row)}>Delete</button>
              </div>
            </td>
          </tr>)}{!visibleRows.length && <tr><td colSpan="7" className="muted fee-structures-empty">No fee structures found.</td></tr>}</tbody>
        </table>
      </TableWrap>
      {viewing && <div className="card">
        <h3>{viewing.name}</h3>
        <p>{viewing.category} | {viewing.academicYear} | {viewing.className} | Total: {Number(viewing.totalAmount || 0).toFixed(2)}</p>
        <ul>{(viewing.items || []).map((item) => <li key={item.id}>{item.feeHead}: {Number(item.amount).toFixed(2)}</li>)}</ul>
        <button type="button" onClick={() => setViewing(null)}>Close</button>
      </div>}
    </div>
  );
}
