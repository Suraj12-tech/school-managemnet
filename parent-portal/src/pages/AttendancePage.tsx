import { useEffect, useState, type FormEvent } from 'react';
import { CalendarCheck2, CheckCircle2, Clock, Plus, X, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getChildAttendance, submitLeaveRequest } from '../services/api';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import type { AttendanceOverview } from '../types/parent';

export function AttendancePage() {
  const { selectedChild } = useAuth();
  const [data, setData] = useState<AttendanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const [leaveType, setLeaveType] = useState('SICK');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  const load = async () => {
    if (!selectedChild) return;
    setLoading(true);
    setError('');
    try {
      setData(await getChildAttendance(selectedChild.studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedChild?.studentId]);

  const handleSubmitLeave = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChild) return;
    setSaving(true);
    try {
      await submitLeaveRequest(selectedChild.studentId, { leaveType, startDate, endDate, reason });
      setModalOpen(false);
      setReason('');
      setToast('Leave / correction note submitted to the Class Teacher.');
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not submit leave request');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading attendance history..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load attendance'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem' }}>Attendance & Leave</h1>
          <p>Daily attendance record and leave requests for {selectedChild?.fullName}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={18} /> Submit Leave / Correction
        </button>
      </div>

      {toast && (
        <div className="card" style={{ background: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.3)', color: '#059669', flexDirection: 'row', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{toast}</span>
          <button style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#059669' }} onClick={() => setToast('')}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid-kpi">
        <div className="card">
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Overall Rate</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--primary-color)', marginTop: '0.35rem' }}>
            {data.attendancePercentage}%
          </div>
        </div>
        <div className="card">
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Present Days</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--success)', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <CheckCircle2 size={22} /> {data.presentDays}
          </div>
        </div>
        <div className="card">
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Absent Days</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--danger)', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <XCircle size={22} /> {data.absentDays}
          </div>
        </div>
        <div className="card">
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Late Arrivals</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--warning)', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Clock size={22} /> {data.lateDays}
          </div>
        </div>
      </div>

      {/* Day Cards Grid */}
      <div className="card">
        <h3 style={{ marginBottom: '1rem' }}>Recent Daily Attendance Log ({data.totalMarkedDays} Marked Days)</h3>
        {data.records.length === 0 ? (
          <EmptyState icon={<CalendarCheck2 size={40} />} title="No Attendance Recorded Yet" description="Attendance entries marked by the class teacher will appear here." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '0.8rem' }}>
            {data.records.map(r => {
              const badge =
                r.status === 'PRESENT'
                  ? 'badge-success'
                  : r.status === 'ABSENT'
                    ? 'badge-danger'
                    : 'badge-warning';
              return (
                <div key={r.id} style={{ padding: '0.85rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-color)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <strong style={{ fontSize: '0.9rem' }}>{r.date}</strong>
                    <span className={`badge ${badge}`}>{r.status}</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>By {r.markedBy}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Leave Requests Table */}
      <div className="card">
        <h3 style={{ marginBottom: '1rem' }}>Leave & Discrepancy Requests</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Dates</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Teacher Remarks</th>
              </tr>
            </thead>
            <tbody>
              {data.leaveRequests.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '1.5rem' }}>
                    No leave or correction requests submitted yet.
                  </td>
                </tr>
              ) : (
                data.leaveRequests.map(lr => (
                  <tr key={lr.id}>
                    <td><span className="badge badge-neutral">{lr.leaveType.replace('_', ' ')}</span></td>
                    <td>{lr.startDate}{lr.endDate !== lr.startDate ? ` → ${lr.endDate}` : ''}</td>
                    <td>{lr.reason}</td>
                    <td>
                      <span className={`badge ${lr.status === 'APPROVED' ? 'badge-success' : lr.status === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                        {lr.status}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{lr.teacherRemarks || 'Pending review'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3>Submit Leave / Correction Note</h3>
              <button className="btn-icon" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmitLeave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="input-group">
                <label className="input-label">Request Type</label>
                <select className="input-field" value={leaveType} onChange={e => setLeaveType(e.target.value)}>
                  <option value="SICK">Sick / Medical Leave</option>
                  <option value="CASUAL">Planned Family Leave</option>
                  <option value="ATTENDANCE_CORRECTION">Attendance Discrepancy Correction</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem' }}>
                <div className="input-group">
                  <label className="input-label">From Date</label>
                  <input type="date" className="input-field" value={startDate} onChange={e => setStartDate(e.target.value)} required />
                </div>
                <div className="input-group">
                  <label className="input-label">To Date</label>
                  <input type="date" className="input-field" value={endDate} onChange={e => setEndDate(e.target.value)} required />
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Reason / Details</label>
                <textarea className="input-field" rows={3} placeholder="Explain the leave or attendance correction note..." value={reason} onChange={e => setReason(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Submitting...' : 'Submit Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
