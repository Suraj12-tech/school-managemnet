import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getChildOverview } from '../services/api';
import type { AlertItem } from '../types/parent';

export function Layout() {
  const { profile, selectedChild, selectChild, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  useEffect(() => {
    if (!selectedChild) return;
    getChildOverview(selectedChild.studentId)
      .then(data => setAlerts(data.alerts || []))
      .catch(() => setAlerts([]));
  }, [selectedChild?.studentId]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navLinks = [
    { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/attendance', label: 'Attendance & Leave', icon: ClipboardCheck },
    { to: '/app/academics', label: 'Academics & Marks', icon: BookOpen },
    { to: '/app/timetable', label: 'Timetable', icon: CalendarClock },
    { to: '/app/fees', label: 'Fees & Receipts', icon: CreditCard },
    { to: '/app/ptm', label: 'PTM & Circulars', icon: MessageSquare },
    { to: '/app/profile', label: 'Profile & Gate Pass', icon: ShieldCheck },
  ];

  return (
    <div className="portal-shell">
      <div className={`mobile-overlay ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar-container ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="brand-logo">SE</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.15 }}>SchoolEnterprise</div>
              <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.65)' }}>Parent & Family Portal</div>
            </div>
          </div>
          <button
            className="mobile-menu-btn btn-icon"
            style={{ background: 'rgba(255,255,255,0.1)', color: 'white', border: 'none' }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navLinks.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <item.icon size={19} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {profile && (
          <div className="parent-profile-box">
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: 'var(--primary-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.95rem',
                flexShrink: 0,
              }}
            >
              {profile.fullName
                .split(' ')
                .slice(0, 2)
                .map(p => p[0])
                .join('')}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {profile.fullName}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.65)' }}>
                {profile.relationType} • {profile.children.length} {profile.children.length === 1 ? 'Child' : 'Children'}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={handleLogout}
          className="nav-item"
          style={{
            marginTop: '0.75rem',
            border: 'none',
            background: 'rgba(239, 68, 68, 0.14)',
            color: '#fca5a5',
            cursor: 'pointer',
          }}
        >
          <LogOut size={18} />
          <span>Sign Out</span>
        </button>
      </aside>

      <main className="main-area">
        <header className="top-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="mobile-menu-btn btn-icon" onClick={() => setSidebarOpen(true)}>
              <Menu size={20} />
            </button>

            {profile && profile.children.length > 0 && (
              <div className="child-switcher" role="group" aria-label="Switch Child">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0 0.5rem', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  <Users size={15} /> Child:
                </span>
                {profile.children.map(child => {
                  const active = selectedChild?.studentId === child.studentId;
                  return (
                    <button
                      key={child.studentId}
                      type="button"
                      onClick={() => selectChild(child.studentId)}
                      className={`child-chip ${active ? 'active' : ''}`}
                    >
                      <span>{child.fullName}</span>
                      <span className="child-chip-sub">
                        ({child.className} {child.sectionName})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginLeft: 'auto', position: 'relative' }}>
            {profile?.schoolName && (
              <span className="badge badge-neutral" style={{ textTransform: 'none', fontSize: '0.78rem' }}>
                {profile.schoolName} • {profile.academicYearName || 'Active Term'}
              </span>
            )}
            <button className="btn-icon" onClick={() => setNotifOpen(v => !v)} aria-label="Notifications">
              <Bell size={19} />
              {alerts.length > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '-2px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: 'var(--danger)',
                    color: 'white',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {alerts.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '50px',
                  width: 'min(340px, 88vw)',
                  zIndex: 1200,
                  padding: '1rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <strong>Alerts for {selectedChild?.firstName}</strong>
                  <button className="btn-icon" style={{ width: '28px', height: '28px' }} onClick={() => setNotifOpen(false)}>
                    <X size={15} />
                  </button>
                </div>
                {alerts.length === 0 ? (
                  <p style={{ fontSize: '0.88rem' }}>All caught up! No urgent alerts.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {alerts.map(a => (
                      <div
                        key={a.id}
                        onClick={() => {
                          setNotifOpen(false);
                          navigate(a.actionRoute);
                        }}
                        style={{
                          padding: '0.65rem',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-color)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{a.title}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{a.subtitle}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <div className="main-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
