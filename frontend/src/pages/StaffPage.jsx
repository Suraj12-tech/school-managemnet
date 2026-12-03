import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import ActionModal from "../components/ActionModal.jsx";
import BulkImportModal from "../components/BulkImportModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";
import { exportCsv } from "../utils/exportCsv.js";
import FormField from "../components/FormField.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";

const emptyForm = {
  employeeId: "", fullName: "", designation: "", staffCategory: "", departmentId: "", email: "", phone: "", status: "ACTIVE"
};

export default function StaffPage() {
  const confirm = useConfirmation();
  const location = useLocation();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatusId, setChangingStatusId] = useState(null);

  async function load() {
    setLoading(true);
    try {
      setError("");
      const [staff, departmentData] = await Promise.all([
        api("/api/staff"), api("/api/departments")
      ]);
      setRows(staff || []);
      setDepartments(departmentData || []);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const editId = new URLSearchParams(location.search).get("edit");
    const staff = rows.find((row) => String(row.id) === editId);
    if (staff) {
      edit(staff);
      navigate("/staff", { replace: true });
    }
  }, [location.search, rows]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...form,
        departmentId: Number.parseInt(form.departmentId, 10),
        phone: form.phone || undefined
      };
      const wasEditing = Boolean(editingId);
      await api(editingId ? `/api/staff/${editingId}` : "/api/staff",
        editingId ? "PUT" : "POST", payload);
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setMessage(wasEditing ? "Staff details saved." : "Staff member added.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function departmentLabel(staff) {
    return staff.departmentName
      || departments.find((department) => String(department.id) === String(staff.departmentId))?.name
      || "Not Assigned";
  }

  function edit(staff) {
    setEditingId(staff.id);
    setForm({
      employeeId: staff.employeeId || "", fullName: staff.fullName || "",
      designation: staff.designation || "", departmentId: staff.departmentId || "",
      staffCategory: staff.staffCategory || "", email: staff.email || "", phone: staff.phone || "", status: staff.status || "ACTIVE"
    });
    setShowForm(true);
  }

  async function toggleStatus(staff) {
    if (changingStatusId === staff.id) return;
    const nextStatus = staff.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const accepted = await confirm({
      title: `${nextStatus === "ACTIVE" ? "Activate" : "Deactivate"} ${staff.fullName}?`,
      message: nextStatus === "ACTIVE"
        ? "This staff member will be marked active again."
        : "This staff member will be marked inactive. Existing teaching assignments may prevent this change.",
      confirmLabel: `${nextStatus === "ACTIVE" ? "Activate" : "Deactivate"} staff`,
      destructive: nextStatus === "INACTIVE"
    });
    if (!accepted) return;

    setChangingStatusId(staff.id);
    setError("");
    setMessage("");
    try {
      await api(`/api/staff/${staff.id}/status`, "PATCH", { status: nextStatus });
      setMessage(`Staff member ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setChangingStatusId(null);
    }
  }
  const staffImportKeys = new Set(rows.map((staff) => String(staff.employeeId || "").trim().toLowerCase()));
  function mapImportedStaff(row) {
    const departmentId = Number(row.departmentId);
    if (!Number.isInteger(departmentId) || departmentId <= 0) throw new Error("departmentId must be a positive number");
    return {
      employeeId: row.employeeId?.trim(),
      fullName: row.fullName?.trim(),
      designation: row.designation?.trim(),
      staffCategory: row.staffCategory?.trim() || "",
      departmentId,
      email: row.email?.trim(),
      phone: row.phone?.trim() || undefined,
      status: row.status?.trim() || "ACTIVE"
    };
  }
  const searchTerm = query.trim().toLowerCase();
  const visibleRows = rows.filter((staff) => {
    const matchesSearch = `${staff.employeeId || ""} ${staff.fullName || ""} ${staff.designation || ""} ${staff.email || ""}`
      .toLowerCase().includes(searchTerm);
    const matchesCategory = categoryFilter === "ALL"
      || (staff.staffCategory || "UNCLASSIFIED") === categoryFilter;
    const matchesDepartment = departmentFilter === "ALL"
      || String(staff.departmentId) === departmentFilter;
    return matchesSearch && matchesCategory && matchesDepartment
      && (statusFilter === "ALL" || staff.status === statusFilter);
  });
  const teachingCount = rows.filter((staff) => staff.staffCategory === "TEACHING").length;
  const nonTeachingCount = rows.filter((staff) => staff.staffCategory === "NON_TEACHING").length;

  function resetFilters() {
    setQuery("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setDepartmentFilter("ALL");
  }

  function exportVisibleStaff() {
    exportCsv("staff.csv", visibleRows.map((staff) => ({
      employeeId: staff.employeeId,
      name: staff.fullName,
      designation: staff.designation,
      staffCategory: staff.staffCategory || "",
      department: departmentLabel(staff),
      email: staff.email,
      status: staff.status
    })));
  }

  return (
    <div className="staff-management-page">
      <PageHeader title="Staff" description="Manage teachers and other school employees." actions={<>
        <button type="button" onClick={openCreate}>Add Staff</button>
        <button type="button" className="secondary" onClick={() => setShowImport(true)}>Import CSV</button>
      </>} />
      {message && <p className="ok staff-notice" role="status" aria-live="polite">{message}</p>}
      {error && <ErrorState title="Staff information could not be loaded or updated" message={error} onRetry={load} />}

      <section className="staff-summary" aria-label="Staff summary">
        <article className="card staff-summary-card">
          <span>Total Staff</span>
          <strong>{loading ? "—" : rows.length}</strong>
        </article>
        <article className="card staff-summary-card">
          <span>Teaching Staff</span>
          <strong>{loading ? "—" : teachingCount}</strong>
        </article>
        <article className="card staff-summary-card">
          <span>Non-Teaching Staff</span>
          <strong>{loading ? "—" : nonTeachingCount}</strong>
        </article>
      </section>

      <section className="card staff-toolbar" aria-label="Search and filter staff">
        <FormField label="Search staff">
          <input type="search" placeholder="Name, employee ID, designation, or email" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </FormField>
        <FormField label="Category">
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
            <option value="ALL">All categories</option>
            <option value="TEACHING">Teaching</option>
            <option value="NON_TEACHING">Non-Teaching</option>
            <option value="UNCLASSIFIED">Unclassified</option>
          </select>
        </FormField>
        <FormField label="Department">
          <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
            <option value="ALL">All departments</option>
            {departments.map((department) =>
              <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </FormField>
        <FormField label="Status">
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </FormField>
        <div className="staff-toolbar-actions">
          <button type="button" className="secondary" onClick={resetFilters}>Reset filters</button>
          <button type="button" className="secondary" onClick={exportVisibleStaff} disabled={!visibleRows.length}>
            Export
          </button>
        </div>
      </section>

      <ActionModal open={showForm} title={editingId ? "Edit staff" : "Add staff"} onClose={closeForm}>
        <form className="card form-card staff-form" onSubmit={save}>
          <FormField label="Employee ID" required><input required value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })} /></FormField>
          <FormField label="Full name" required><input required value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></FormField>
          <FormField label="Designation" required><input required value={form.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })} /></FormField>
          <FormField label="Staff category"><select value={form.staffCategory}
            onChange={(e) => setForm({ ...form, staffCategory: e.target.value })}>
            <option value="">Unclassified</option>
            <option value="TEACHING">Teaching</option>
            <option value="NON_TEACHING">Non-teaching</option>
          </select></FormField>
          <FormField label="Department" required><select required value={form.departmentId}
            onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
            <option value="">Choose a department</option>
            {departments.filter((d) => d.status !== "INACTIVE" || String(d.id) === String(form.departmentId)).map((d) =>
              <option key={d.id} value={d.id}>{d.name}</option>)}
          </select></FormField>
          <FormField label="Email" required><input required type="email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} /></FormField>
          <FormField label="Phone (optional)"><input value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })} /></FormField>
          <FormField label="Status"><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
          </select></FormField>
          <div className="staff-form-actions">
            <button type="submit" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add staff"}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={saving}>Cancel</button>
          </div>
        </form>
      </ActionModal>
      <BulkImportModal
        open={showImport}
        onClose={() => { setShowImport(false); load(); }}
        title="Import staff"
        columns={["employeeId", "fullName", "designation", "staffCategory", "departmentId", "email", "phone", "status"]}
        requiredColumns={["employeeId", "fullName", "designation", "departmentId", "email"]}
        existingKeys={staffImportKeys}
        keyOf={(row) => row.employeeId?.trim().toLowerCase()}
        mapRow={mapImportedStaff}
        createRow={(payload) => api("/api/staff", "POST", payload)}
      />
      <section className="card staff-table-section" aria-labelledby="staff-list-heading">
        <div className="staff-table-heading">
          <div>
            <h2 id="staff-list-heading">Staff list</h2>
            <p>{visibleRows.length} {visibleRows.length === 1 ? "staff member" : "staff members"} shown</p>
          </div>
        </div>
        {loading ? (
          <LoadingState>Loading staff records...</LoadingState>
        ) : error && !rows.length ? null : rows.length === 0 ? (
          <EmptyState title="No staff yet" message="Add a staff member or import a CSV file to get started."
            action={<button type="button" onClick={openCreate}>Add Staff</button>} />
        ) : visibleRows.length === 0 ? (
          <EmptyState title="No staff match these filters" message="Try changing your search or filters." />
        ) : (
          <TableWrap label="Staff list">
            <table className="staff-table">
              <thead>
                <tr>
                  <th scope="col">Employee ID</th><th scope="col">Name</th>
                  <th scope="col">Designation</th><th scope="col">Category</th>
                  <th scope="col">Department</th><th scope="col">Email</th>
                  <th scope="col">Status</th><th scope="col"><span className="staff-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((staff) => {
                  const category = staff.staffCategory === "TEACHING" ? "TEACHING"
                    : staff.staffCategory === "NON_TEACHING" ? "NON_TEACHING" : "UNCLASSIFIED";
                  const categoryLabel = category === "NON_TEACHING" ? "Non-Teaching"
                    : category === "UNCLASSIFIED" ? "Unclassified" : "Teaching";
                  return (
                    <tr key={staff.id}>
                      <td><span className="staff-employee-id">{staff.employeeId || "—"}</span></td>
                      <td><span className="staff-name">{staff.fullName || "—"}</span></td>
                      <td>{staff.designation || "Not Assigned"}</td>
                      <td><span className={`staff-category-badge ${category.toLowerCase().replace("_", "-")}`}>{categoryLabel}</span></td>
                      <td>{departmentLabel(staff)}</td>
                      <td>{staff.email
                        ? <a className="staff-email-link" href={`mailto:${staff.email}`}>{staff.email}</a>
                        : "—"}</td>
                      <td><StatusBadge value={staff.status} /></td>
                      <td>
                        <div className="staff-row-actions">
                          <Link className="staff-profile-action" to={`/staff/${staff.id}`}>View Profile</Link>
                          <button type="button" className="secondary" onClick={() => edit(staff)}>Edit</button>
                          <details className="staff-more-actions">
                            <summary aria-label={`More actions for ${staff.fullName}`}>More</summary>
                            <div>
                              <button type="button" disabled={changingStatusId === staff.id}
                                onClick={() => toggleStatus(staff)}>
                                {staff.status === "ACTIVE" ? "Deactivate" : "Activate"}
                              </button>
                            </div>
                          </details>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>
    </div>
  );
}
