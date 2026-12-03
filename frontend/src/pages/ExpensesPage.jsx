import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import ActionModal from "../components/ActionModal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TableWrap from "../components/TableWrap.jsx";
import { useConfirmation } from "../components/ConfirmationProvider.jsx";
import FormField from "../components/FormField.jsx";

const empty = {
  title: "",
  category: "",
  amount: "",
  expenseDate: "",
  description: "",
  status: "PENDING",
  paymentMethod: "",
  referenceNo: ""
};

const emptyFilters = { query: "", status: "ALL", paymentMethod: "ALL" };
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const formatAmount = (value) => currency.format(Number(value) || 0);

function formatDate(value) {
  if (!value) return "Not recorded";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(year, month - 1, day));
}

function sumAmounts(records) {
  return records.reduce((sum, row) =>
    sum + Math.round((Number(row.amount) || 0) * 100), 0) / 100;
}

export default function ExpensesPage() {
  const confirm = useConfirmation();
  const { can } = useAuth();
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setError("");
      const expenses = await api("/api/expenses");
      setRows(Array.isArray(expenses) ? expenses : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(empty);
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setForm({
      title: row.title || "",
      category: row.category || "",
      amount: row.amount ?? "",
      expenseDate: row.expenseDate || "",
      description: row.description || "",
      status: row.status || "PENDING",
      paymentMethod: row.paymentMethod || "",
      referenceNo: row.referenceNo || ""
    });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(empty);
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      setError("");
      setMessage("");
      await api(
        editingId ? `/api/expenses/${editingId}` : "/api/expenses",
        editingId ? "PUT" : "POST",
        { ...form, amount: Number(form.amount) }
      );
      setMessage(editingId ? "Expense updated." : "Expense added.");
      closeForm();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!await confirm({
      title: "Delete expense?",
      confirmLabel: "Delete expense",
      destructive: true
    })) return;
    try {
      setError("");
      setMessage("");
      await api(`/api/expenses/${id}`, "DELETE");
      setMessage("Expense deleted.");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const paymentMethods = useMemo(() =>
    [...new Set(rows.map((row) => row.paymentMethod).filter(Boolean))]
      .sort((first, second) => first.localeCompare(second)),
  [rows]);

  const visibleRows = useMemo(() => {
    const search = filters.query.trim().toLowerCase();
    return rows.filter((row) =>
      `${row.title || ""} ${row.category || ""} ${row.description || ""}`
        .toLowerCase().includes(search)
      && (filters.status === "ALL" || row.status === filters.status)
      && (filters.paymentMethod === "ALL" || row.paymentMethod === filters.paymentMethod));
  }, [rows, filters]);

  const paidRows = visibleRows.filter((row) => row.status === "PAID");
  const pendingRows = visibleRows.filter((row) => row.status === "PENDING");
  const hasActiveFilters = Boolean(filters.query.trim())
    || filters.status !== "ALL"
    || filters.paymentMethod !== "ALL";
  const activeFilterLabels = [
    filters.query.trim() ? `Search: ${filters.query.trim()}` : "",
    filters.status !== "ALL" ? filters.status[0] + filters.status.slice(1).toLowerCase() : "",
    filters.paymentMethod !== "ALL" ? filters.paymentMethod : ""
  ].filter(Boolean);

  function resetFilters() {
    setFilters({ ...emptyFilters });
  }

  return (
    <div className="expenses-page">
      <PageHeader
        title="Expenses"
        description="Track school expenses and their payment status."
        actions={can("finance", "create")
          && <button type="button" onClick={openCreate}>Add Expense</button>}
      />
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p className="ok" role="status">{message}</p>}

      <section className="card expenses-filters" aria-label="Find expenses">
        <FormField label="Search by name or category">
          <input
            type="search"
            placeholder="Expense name or category"
            value={filters.query}
            onChange={(event) => setFilters((current) => ({
              ...current,
              query: event.target.value
            }))}
          />
        </FormField>
        <FormField label="Payment status">
          <select
            value={filters.status}
            onChange={(event) => setFilters((current) => ({
              ...current,
              status: event.target.value
            }))}
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </FormField>
        <FormField label="Payment method">
          <select
            value={filters.paymentMethod}
            onChange={(event) => setFilters((current) => ({
              ...current,
              paymentMethod: event.target.value
            }))}
          >
            <option value="ALL">All methods</option>
            {paymentMethods.map((method) =>
              <option key={method} value={method}>{method}</option>)}
          </select>
        </FormField>
        <div className="expenses-filter-actions">
          <button type="button" className="secondary" onClick={resetFilters}
            disabled={!hasActiveFilters}>Reset</button>
        </div>
        <p className="expenses-applied-filters" aria-live="polite">
          <strong>Showing:</strong> {activeFilterLabels.length
            ? activeFilterLabels.join(" · ")
            : "All expenses"}
        </p>
      </section>

      <section className="expenses-summary" aria-label="Expense summary">
        <article className="stat-card expenses-summary-card">
          <span>Total Expenses</span>
          <strong>{loading ? "—" : formatAmount(sumAmounts(visibleRows))}</strong>
          <small>Total amount in these records</small>
        </article>
        <article className="stat-card expenses-summary-card expenses-summary-paid">
          <span>Paid Expenses</span>
          <strong>{loading ? "—" : formatAmount(sumAmounts(paidRows))}</strong>
          <small>Expenses marked as paid</small>
        </article>
        <article className="stat-card expenses-summary-card expenses-summary-pending">
          <span>Pending Expenses</span>
          <strong>{loading ? "—" : formatAmount(sumAmounts(pendingRows))}</strong>
          <small>Expenses still waiting for payment</small>
        </article>
        <article className="stat-card expenses-summary-card">
          <span>Expense Records</span>
          <strong>{loading ? "—" : visibleRows.length}</strong>
          <small>Number of expenses shown</small>
        </article>
      </section>

      <section className="card expenses-records">
        <div className="expenses-records-heading">
          <div>
            <h3>Expense Records</h3>
            <p className="muted">See where the school's money is being spent.</p>
          </div>
          <span>{loading ? "Loading…" : `${visibleRows.length} records`}</span>
        </div>
        {loading ? <p className="muted expenses-table-state" role="status">Loading expenses...</p>
          : error ? <p className="muted expenses-table-state">Expenses could not be loaded.</p>
            : visibleRows.length ? <TableWrap label="Expense records"><table className="expenses-table">
              <thead><tr>
                <th>Date</th><th>Expense Name</th><th>Category</th><th>Amount</th>
                <th>Payment Method</th><th>Status</th><th>Actions</th>
              </tr></thead>
              <tbody>{visibleRows.map((row) => <tr key={row.id}>
                <td>{formatDate(row.expenseDate)}</td>
                <td className="expenses-name">{row.title || "Untitled expense"}</td>
                <td>{row.category || "Not assigned"}</td>
                <td className="expenses-amount">{formatAmount(row.amount)}</td>
                <td>{row.paymentMethod || "Not recorded"}</td>
                <td><StatusBadge value={row.status} /></td>
                <td className="expenses-row-actions">
                  {can("finance", "edit") && <button type="button" className="secondary"
                    onClick={() => openEdit(row)}>Edit</button>}
                  {can("finance", "delete") && <button type="button" className="danger"
                    onClick={() => remove(row.id)}>Delete</button>}
                </td>
              </tr>)}</tbody>
            </table></TableWrap>
              : <div className="expenses-empty-state">
                <h4>No expenses found</h4>
                <p>{hasActiveFilters
                  ? "No expenses match these filters. Try changing them or reset the filters."
                  : "There are no expense records yet."}</p>
                {hasActiveFilters
                  ? <button type="button" className="secondary" onClick={resetFilters}>Reset Filters</button>
                  : can("finance", "create")
                    && <button type="button" onClick={openCreate}>Add Expense</button>}
              </div>}
      </section>

      <ActionModal open={showForm} title={editingId ? "Edit expense" : "Add expense"}
        onClose={closeForm} size="lg">
        <form className="expense-form" onSubmit={save}>
          <div className="expense-form-section">
            <h3>Expense details</h3>
            <FormField label="Expense name" required>
              <input required value={form.title} onChange={(event) => update("title", event.target.value)} />
            </FormField>
            <FormField label="Category" required>
              <input required value={form.category} onChange={(event) => update("category", event.target.value)} />
            </FormField>
            <FormField label="Amount" required>
              <input required min="0.01" step="0.01" type="number" value={form.amount}
                onChange={(event) => update("amount", event.target.value)} />
            </FormField>
            <FormField label="Date" required>
              <input required type="date" value={form.expenseDate}
                onChange={(event) => update("expenseDate", event.target.value)} />
            </FormField>
            <FormField label="Description">
              <textarea value={form.description} onChange={(event) => update("description", event.target.value)} />
            </FormField>
          </div>
          <div className="expense-form-section">
            <h3>Payment details</h3>
            <FormField label="Payment status">
              <select value={form.status} onChange={(event) => update("status", event.target.value)}>
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </FormField>
            <FormField label="Payment method">
              <input value={form.paymentMethod} onChange={(event) => update("paymentMethod", event.target.value)} />
            </FormField>
            <FormField label="Reference (optional)">
              <input value={form.referenceNo} onChange={(event) => update("referenceNo", event.target.value)} />
            </FormField>
          </div>
          <div className="expense-form-actions">
            <button type="button" className="secondary" onClick={closeForm} disabled={saving}>Cancel</button>
            <button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save changes" : "Add Expense"}
            </button>
          </div>
        </form>
      </ActionModal>
    </div>
  );
}
