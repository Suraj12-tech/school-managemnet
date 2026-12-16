import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Lock, Shield, Sparkles, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('parent');
  const [password, setPassword] = useState('Parent@123');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div className="login-shell">
      <div className="login-left">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div className="brand-logo">SE</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>SchoolEnterprise</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Parent & Guardian Portal</div>
              </div>
            </div>
            <span className="badge badge-primary">Live Sync</span>
          </div>

          <h1 style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', fontWeight: 600, marginBottom: '0.75rem' }}>
            Stay connected to your child's school day.
          </h1>
          <p style={{ maxWidth: '420px', marginBottom: '2rem' }}>
            Track daily attendance, submit leave notes, review published marks, pay fees with instant receipts, and book PTM slots in one place.
          </p>

          {error && (
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(239, 68, 68, 0.1)',
                color: '#dc2626',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                marginBottom: '1.25rem',
                fontSize: '0.9rem',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', maxWidth: '420px' }}>
            <div className="input-group">
              <label className="input-label">Parent Username or Email</label>
              <div style={{ position: 'relative' }}>
                <User size={18} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary-color)' }} />
                <input
                  type="text"
                  className="input-field"
                  style={{ paddingLeft: '2.65rem' }}
                  placeholder="parent@school.local"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input-field"
                  style={{ paddingLeft: '2.65rem', paddingRight: '2.65rem' }}
                  placeholder="Enter password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ padding: '0.85rem', fontSize: '1rem', marginTop: '0.35rem' }} disabled={submitting}>
              {submitting ? 'Signing In...' : 'Sign In to Parent Portal'}
            </button>
          </form>

          <div style={{ marginTop: '1.5rem', maxWidth: '420px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
              Quick Demo Parent Accounts:
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.82rem', padding: '0.45rem 0.8rem' }} onClick={() => quickFill('parent', 'Parent@123')}>
                <Sparkles size={14} /> Mrs. Meera Patel (2 Children)
              </button>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.82rem', padding: '0.45rem 0.8rem' }} onClick={() => quickFill('guardian.s2', 'Parent@123')}>
                <Shield size={14} /> Mr. Rajesh Das (S2)
              </button>
            </div>
          </div>
        </div>

        <div style={{ marginTop: '2rem', padding: '0.9rem 1.1rem', background: 'var(--bg-color)', borderRadius: 'var(--radius-lg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Synced live with Admin & Teacher Portals
          </span>
          <span className="badge badge-success">Guardian Scoped Security</span>
        </div>
      </div>

      <div className="login-right">
        <div>
          <span className="badge" style={{ background: 'rgba(255,255,255,0.16)', color: 'white', marginBottom: '1rem' }}>
            Family Experience Platform
          </span>
          <h2 style={{ color: 'white', fontSize: '2.15rem', fontWeight: 500, lineHeight: 1.25 }}>
            One unified dashboard for every milestone, attendance alert, and fee receipt.
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: 'rgba(255,255,255,0.12)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', backdropFilter: 'blur(10px)' }}>
          {[
            'Switch seamlessly between siblings in Grade 10 & Class 6',
            'Submit leave notes and track teacher approval live',
            'Pay school invoices online with printable PDF receipts',
            'Book 1-click PTM slots and issue early pickup gate passes',
          ].map(text => (
            <div key={text} style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', color: 'rgba(255,255,255,0.95)', fontSize: '0.95rem' }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              <span>{text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
