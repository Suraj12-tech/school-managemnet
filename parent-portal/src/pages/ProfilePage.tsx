import { useEffect, useState, type FormEvent } from 'react';
import { FileText, Phone, Plus, QrCode, ShieldCheck, Trash2, UserCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { cancelGatePass, createGatePass, getStudentProfileBundle } from '../services/api';
import { ErrorState, LoadingState } from '../components/StateViews';
import type { StudentProfileBundle } from '../types/parent';

export function ProfilePage() {
  const { selectedChild } = useAuth();
  const [data, setData] = useState<StudentProfileBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const [pickupDate, setPickupDate] = useState(todayStr);
  const [pickupTime, setPickupTime] = useState('01:30 PM');
  const [pickupPersonName, setPickupPersonName] = useState('');
  const [pickupPersonRelation, setPickupPersonRelation] = useState('Mother');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!selectedChild) return;
    setLoading(true);
    setError('');
    try {
      setData(await getStudentProfileBundle(selectedChild.studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedChild?.studentId]);

  const handleIssuePass = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChild) return;
    setSaving(true);
    try {
      await createGatePass(selectedChild.studentId, {
        pickupDate,
        pickupTime,
        pickupPersonName,
        pickupPersonRelation,
        reason,
      });
      setModalOpen(false);
      setPickupPersonName('');
      setReason('');
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not issue gate pass');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPass = async (id: number) => {
    try {
      await cancelGatePass(id);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not cancel gate pass');
    }
  };

  if (loading) return <LoadingState message="Loading student profile & documents..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load profile'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem' }}>Student Profile, Documents & Gate Pass</h1>
          <p>Guardian records, official documents, and authorized campus pickup passes</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={18} /> Issue Pickup Gate Pass
        </button>
      </div>

      {/* Digital Pickup Gate Passes */}
      <div className="card">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <QrCode size={19} style={{ color: 'var(--primary-color)' }} /> Authorized Early-Pickup Gate Passes
        </h3>
        {data.gatePasses.length === 0 ? (
          <p>No active pickup gate passes issued for {data.student.firstName}.</p>
        ) : (
          <div className="grid-cards">
            {data.gatePasses.map(gp => (
              <div key={gp.id} style={{ padding: '1rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', background: 'var(--bg-color)', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="badge badge-neutral">{gp.pickupDate} • {gp.pickupTime}</span>
                  <span className={`badge ${gp.status === 'ACTIVE' ? 'badge-success' : 'badge-danger'}`}>{gp.status}</span>
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>{gp.pickupPersonName} ({gp.pickupPersonRelation})</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{gp.reason}</div>
                </div>
                <div style={{ marginTop: '0.4rem', padding: '0.65rem', background: 'white', borderRadius: 'var(--radius-md)', border: '1px dashed var(--primary-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>SECURITY GATE OTP</div>
                    <strong style={{ fontSize: '1.25rem', letterSpacing: '0.16em', color: 'var(--primary-color)' }}>{gp.verificationCode}</strong>
                  </div>
                  {gp.status === 'ACTIVE' && (
                    <button className="btn btn-danger-ghost" style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }} onClick={() => handleCancelPass(gp.id)}>
                      <Trash2 size={14} /> Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid-2">
        {/* Guardian & Emergency Contacts */}
        <div className="card">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <UserCheck size={19} style={{ color: 'var(--primary-color)' }} /> Registered Guardians
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {data.guardians.map(g => (
              <div key={g.id} style={{ padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <strong>{g.fullName}</strong>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <span className="badge badge-primary">{g.relationType}</span>
                    {g.emergencyContact && <span className="badge badge-warning">Emergency</span>}
                  </div>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <span><Phone size={13} style={{ verticalAlign: 'middle', marginRight: '0.25rem' }} /> {g.phone || 'Not provided'} • {g.email || 'No email'}</span>
                  {g.address && <span>Address: {g.address}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Document Vault */}
        <div className="card">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <FileText size={19} style={{ color: 'var(--primary-color)' }} /> Student Document Vault
          </h3>
          {data.documents.length === 0 ? (
            <p>No official documents uploaded for {data.student.firstName} yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {data.documents.map(doc => (
                <div key={doc.id} style={{ padding: '0.85rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{doc.fileName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Type: {doc.documentType}</div>
                  </div>
                  <span className="badge badge-success">
                    <ShieldCheck size={13} /> Verified
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Issue Gate Pass Modal */}
      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3>Issue Early-Pickup Gate Pass</h3>
              <button className="btn-icon" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleIssuePass} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem' }}>
                <div className="input-group">
                  <label className="input-label">Pickup Date</label>
                  <input type="date" className="input-field" value={pickupDate} onChange={e => setPickupDate(e.target.value)} required />
                </div>
                <div className="input-group">
                  <label className="input-label">Pickup Time</label>
                  <input type="text" className="input-field" placeholder="e.g., 01:30 PM" value={pickupTime} onChange={e => setPickupTime(e.target.value)} required />
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Authorized Pickup Person Name</label>
                <input type="text" className="input-field" placeholder="Full Name of Parent / Guardian" value={pickupPersonName} onChange={e => setPickupPersonName(e.target.value)} required />
              </div>
              <div className="input-group">
                <label className="input-label">Relationship to Student</label>
                <input type="text" className="input-field" placeholder="e.g., Father, Mother, Uncle" value={pickupPersonRelation} onChange={e => setPickupPersonRelation(e.target.value)} required />
              </div>
              <div className="input-group">
                <label className="input-label">Reason for Early Pickup</label>
                <input type="text" className="input-field" placeholder="e.g., Medical checkup" value={reason} onChange={e => setReason(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Generating Code...' : 'Generate Gate Pass'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
