import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, Printer, Receipt, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getChildFees, payStudentInvoice } from '../services/api';
import { ErrorState, LoadingState } from '../components/StateViews';
import type { FeeOverview, InvoiceDetail, PaymentReceipt } from '../types/parent';

export function FeesPage() {
  const { selectedChild } = useAuth();
  const [data, setData] = useState<FeeOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payInvoice, setPayInvoice] = useState<InvoiceDetail | null>(null);
  const [payMethod, setPayMethod] = useState('UPI');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptModal, setReceiptModal] = useState<PaymentReceipt | null>(null);

  const load = async () => {
    if (!selectedChild) return;
    setLoading(true);
    setError('');
    try {
      setData(await getChildFees(selectedChild.studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedChild?.studentId]);

  const openPayModal = (inv: InvoiceDetail) => {
    setPayInvoice(inv);
    setPayAmount(String(inv.outstanding));
    setPayRef('');
  };

  const handlePaySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    setSubmitting(true);
    try {
      const receipt = await payStudentInvoice(payInvoice.id, {
        amount: Number(payAmount),
        method: payMethod,
        referenceNo: payRef || undefined,
      });
      setPayInvoice(null);
      setReceiptModal(receipt);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading fee ledger & receipts..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load fees'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 style={{ fontSize: '1.85rem' }}>Fees, Invoices & Receipts</h1>
        <p>Fee ledger for {selectedChild?.fullName} ({data.academicYear || 'Current Academic Year'})</p>
      </div>

      {/* KPI Summary */}
      <div className="grid-kpi">
        <div className="card">
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>Total Billed</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.35rem' }}>₹{Number(data.totalDue).toLocaleString()}</div>
        </div>
        <div className="card">
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>Concessions</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--primary-color)', marginTop: '0.35rem' }}>
            ₹{Number(data.concessionAmount).toLocaleString()}
          </div>
        </div>
        <div className="card">
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>Total Paid</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--success)', marginTop: '0.35rem' }}>
            ₹{Number(data.totalPaid).toLocaleString()}
          </div>
        </div>
        <div className="card">
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>Balance Due</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: data.outstanding > 0 ? 'var(--danger)' : 'var(--success)', marginTop: '0.35rem' }}>
            ₹{Number(data.outstanding).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Concessions applied */}
      {data.concessions.length > 0 && (
        <div className="card" style={{ background: 'rgba(92, 124, 250, 0.06)', borderColor: 'rgba(92, 124, 250, 0.25)' }}>
          <h4 style={{ marginBottom: '0.4rem' }}>Applied Scholarships & Concessions</h4>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            {data.concessions.map(c => (
              <span key={c.id} className="badge badge-primary">
                {c.reason}: ₹{Number(c.amount).toLocaleString()} Off
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Invoices List */}
      <div className="card">
        <h3 style={{ marginBottom: '1rem' }}>Fee Invoices</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Breakdown</th>
                <th>Due Date</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>
                    No fee invoices generated yet.
                  </td>
                </tr>
              ) : (
                data.invoices.map(inv => (
                  <tr key={inv.id}>
                    <td style={{ fontWeight: 600 }}>{inv.invoiceNumber}</td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.82rem' }}>
                        {inv.items.map(it => (
                          <span key={it.id}>{it.feeHeadName}: ₹{Number(it.amount).toLocaleString()}</span>
                        ))}
                      </div>
                    </td>
                    <td>{inv.dueDate}</td>
                    <td>₹{Number(inv.totalAmount).toLocaleString()}</td>
                    <td style={{ color: 'var(--success)', fontWeight: 600 }}>₹{Number(inv.paidAmount).toLocaleString()}</td>
                    <td style={{ fontWeight: 700, color: inv.outstanding > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
                      ₹{Number(inv.outstanding).toLocaleString()}
                    </td>
                    <td>
                      <span className={`badge ${inv.status === 'PAID' ? 'badge-success' : inv.status === 'PARTIAL' ? 'badge-warning' : 'badge-danger'}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {inv.outstanding > 0 ? (
                        <button className="btn btn-primary" style={{ padding: '0.42rem 0.85rem', fontSize: '0.84rem' }} onClick={() => openPayModal(inv)}>
                          <CreditCard size={15} /> Pay Now
                        </button>
                      ) : (
                        <span style={{ color: 'var(--success)', fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <CheckCircle2 size={15} /> Settled
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Receipts History */}
      <div className="card">
        <h3 style={{ marginBottom: '1rem' }}>Payment History & Receipts</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Date</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Amount Paid</th>
                <th style={{ textAlign: 'right' }}>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>
                    No completed payments recorded yet.
                  </td>
                </tr>
              ) : (
                data.payments.map(p => (
                  <tr key={p.paymentId}>
                    <td style={{ fontWeight: 600 }}>{p.receiptNumber || `RCP-${p.paymentId}`}</td>
                    <td>{p.paidOn}</td>
                    <td><span className="badge badge-neutral">{p.method}</span></td>
                    <td style={{ color: 'var(--text-secondary)' }}>{p.referenceNo || '—'}</td>
                    <td style={{ fontWeight: 700, color: 'var(--success)' }}>₹{Number(p.amount).toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-secondary" style={{ padding: '0.38rem 0.75rem', fontSize: '0.82rem' }} onClick={() => setReceiptModal(p)}>
                        <Receipt size={14} /> View Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pay Modal */}
      {payInvoice && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3>Pay Invoice {payInvoice.invoiceNumber}</h3>
              <button className="btn-icon" onClick={() => setPayInvoice(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handlePaySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="input-group">
                <label className="input-label">Amount to Pay (Max ₹{payInvoice.outstanding})</label>
                <input
                  type="number"
                  step="0.01"
                  max={payInvoice.outstanding}
                  min={1}
                  className="input-field"
                  value={payAmount}
                  onChange={e => setPayAmount(e.target.value)}
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label">Payment Method</label>
                <select className="input-field" value={payMethod} onChange={e => setPayMethod(e.target.value)}>
                  <option value="UPI">UPI Instant Pay</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="NETBANKING">NetBanking</option>
                </select>
              </div>
              <div className="input-group">
                <label className="input-label">Transaction Reference (Optional)</label>
                <input type="text" className="input-field" placeholder="Auto-generated if left blank" value={payRef} onChange={e => setPayRef(e.target.value)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setPayInvoice(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Processing...' : `Confirm Pay ₹${Number(payAmount || 0).toLocaleString()}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3>Official Fee Receipt</h3>
              <button className="btn-icon" onClick={() => setReceiptModal(null)}><X size={18} /></button>
            </div>
            <div style={{ border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
                <div>
                  <strong style={{ fontSize: '1.1rem' }}>SchoolEnterprise</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Official Payment Receipt</div>
                </div>
                <span className="badge badge-success">PAID</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', fontSize: '0.9rem' }}>
                <div><strong>Receipt #:</strong> {receiptModal.receiptNumber}</div>
                <div><strong>Date:</strong> {receiptModal.paidOn}</div>
                <div><strong>Student:</strong> {selectedChild?.fullName}</div>
                <div><strong>Class:</strong> {selectedChild?.className} {selectedChild?.sectionName}</div>
                <div><strong>Method:</strong> {receiptModal.method}</div>
                <div><strong>Ref #:</strong> {receiptModal.referenceNo || 'ONLINE'}</div>
              </div>
              <div style={{ marginTop: '0.5rem', padding: '0.85rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Amount Received</strong>
                <strong style={{ fontSize: '1.3rem', color: 'var(--success)' }}>₹{Number(receiptModal.amount).toLocaleString()}</strong>
              </div>
            </div>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1rem' }}>
              <button className="btn btn-secondary" onClick={() => window.print()}>
                <Printer size={16} /> Print Receipt
              </button>
              <button className="btn btn-primary" onClick={() => setReceiptModal(null)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
