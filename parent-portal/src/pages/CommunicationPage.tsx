import { useEffect, useState, type FormEvent } from 'react';
import { Bell, Calendar, MessageSquare, Plus, Trash2, Video, Users, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { bookPtmSlot, cancelPtmSlot, getChildPtm } from '../services/api';
import { ErrorState, LoadingState } from '../components/StateViews';
import type { PtmOverview } from '../types/parent';

const TIME_SLOTS = [
  '09:30 AM - 09:45 AM',
  '10:00 AM - 10:15 AM',
  '10:30 AM - 10:45 AM',
  '11:15 AM - 11:30 AM',
  '02:00 PM - 02:15 PM',
  '03:00 PM - 03:15 PM',
];

export function CommunicationPage() {
  const { selectedChild } = useAuth();
  const [data, setData] = useState<PtmOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const defaultDate = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
  const [staffId, setStaffId] = useState<number>(0);
  const [slotDate, setSlotDate] = useState(defaultDate);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1]);
  const [mode, setMode] = useState('IN_PERSON');
  const [topic, setTopic] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!selectedChild) return;
    setLoading(true);
    setError('');
    try {
      const res = await getChildPtm(selectedChild.studentId);
      setData(res);
      if (res.teachers.length > 0 && staffId === 0) {
        setStaffId(res.teachers[0].staffId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load communication hub');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStaffId(0);
    load();
  }, [selectedChild?.studentId]);

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChild || !staffId) return;
    setSaving(true);
    try {
      await bookPtmSlot(selectedChild.studentId, { staffId, slotDate, timeSlot, mode, topic });
      setModalOpen(false);
      setTopic('');
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to book slot');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (bookingId: number) => {
    try {
      await cancelPtmSlot(bookingId);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not cancel booking');
    }
  };

  if (loading) return <LoadingState message="Loading PTM slots and circulars..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load communication hub'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem' }}>PTM Slot Booking & Circulars</h1>
          <p>Schedule parent-teacher meetings and view upcoming school events for {selectedChild?.fullName}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModalOpen(true)} disabled={data.teachers.length === 0}>
          <Plus size={18} /> Book PTM Slot
        </button>
      </div>

      {/* Confirmed & Cancelled PTM Bookings */}
      <div className="card">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <MessageSquare size={19} style={{ color: 'var(--primary-color)' }} /> Your PTM Appointments
        </h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Date & Time</th>
                <th>Mode</th>
                <th>Topic</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.bookings.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>
                    No PTM appointments booked yet. Click "Book PTM Slot" to schedule one.
                  </td>
                </tr>
              ) : (
                data.bookings.map(b => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 600 }}>{b.teacherName}</td>
                    <td>{b.slotDate} • {b.timeSlot}</td>
                    <td>
                      <span className="badge badge-neutral">
                        {b.mode === 'VIDEO_CALL' ? <Video size={13} /> : <Users size={13} />}
                        {b.mode.replace('_', ' ')}
                      </span>
                    </td>
                    <td>{b.topic}</td>
                    <td>
                      <span className={`badge ${b.status === 'CONFIRMED' ? 'badge-success' : 'badge-danger'}`}>
                        {b.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {b.status === 'CONFIRMED' && (
                        <button className="btn btn-danger-ghost" style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }} onClick={() => handleCancel(b.id)}>
                          <Trash2 size={14} /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-2">
        {/* School Circulars */}
        <div className="card">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Bell size={19} style={{ color: 'var(--primary-color)' }} /> School & Class Notices
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {data.announcements.map(ann => (
              <div key={ann.id} style={{ padding: '0.9rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                  <strong>{ann.title}</strong>
                  <span className="badge badge-primary">{ann.category}</span>
                </div>
                <p style={{ fontSize: '0.86rem' }}>{ann.message}</p>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                  Published by {ann.publishedBy}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* School Calendar */}
        <div className="card">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Calendar size={19} style={{ color: 'var(--primary-color)' }} /> Upcoming School Calendar
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {data.calendarEvents.map(ev => (
              <div key={ev.id} style={{ padding: '0.9rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                  <strong>{ev.title}</strong>
                  <span className={`badge ${ev.eventType === 'HOLIDAY' ? 'badge-warning' : 'badge-success'}`}>
                    {ev.eventType}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--primary-color)', fontWeight: 600, marginBottom: '0.2rem' }}>
                  {ev.startDate}{ev.endDate && ev.endDate !== ev.startDate ? ` to ${ev.endDate}` : ''}
                </div>
                <p style={{ fontSize: '0.84rem' }}>{ev.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Book PTM Modal */}
      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3>Book Parent-Teacher Meeting</h3>
              <button className="btn-icon" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleBook} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="input-group">
                <label className="input-label">Select Teacher</label>
                <select className="input-field" value={staffId} onChange={e => setStaffId(Number(e.target.value))} required>
                  {data.teachers.map(t => (
                    <option key={t.staffId} value={t.staffId}>
                      {t.fullName} ({t.roleLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem' }}>
                <div className="input-group">
                  <label className="input-label">Preferred Date</label>
                  <input type="date" className="input-field" value={slotDate} onChange={e => setSlotDate(e.target.value)} required />
                </div>
                <div className="input-group">
                  <label className="input-label">Meeting Mode</label>
                  <select className="input-field" value={mode} onChange={e => setMode(e.target.value)}>
                    <option value="IN_PERSON">In-Person (Campus)</option>
                    <option value="VIDEO_CALL">Online Video Call</option>
                  </select>
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Time Slot</label>
                <select className="input-field" value={timeSlot} onChange={e => setTimeSlot(e.target.value)}>
                  {TIME_SLOTS.map(slot => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label">Discussion Topic</label>
                <input type="text" className="input-field" placeholder="e.g., Mid-term study plan and feedback" value={topic} onChange={e => setTopic(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Booking...' : 'Confirm Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
