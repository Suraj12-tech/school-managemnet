import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getChildOverview } from '../services/api';
import { ErrorState, LoadingState } from '../components/StateViews';
import type { ChildOverview } from '../types/parent';

export function DashboardPage() {
  const { profile, selectedChild } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<ChildOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    if (!selectedChild) return;
    setLoading(true);
    setError('');
    try {
      const data = await getChildOverview(selectedChild.studentId);
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedChild?.studentId]);

  if (!selectedChild) return <LoadingState message="Loading family profile..." />;
  if (loading) return <LoadingState message={`Loading ${selectedChild.firstName}'s dashboard...`} />;
  if (error || !overview) return <ErrorState message={error || 'Unable to load dashboard'} onRetry={load} />;

  const statusBadge =
    overview.todayAttendanceStatus === 'PRESENT'
      ? { cls: 'badge-success', text: 'Present Today' }
      : overview.todayAttendanceStatus === 'ABSENT'
        ? { cls: 'badge-danger', text: 'Absent Today' }
        : overview.todayAttendanceStatus === 'LATE'
          ? { cls: 'badge-warning', text: 'Marked Late' }
          : { cls: 'badge-neutral', text: 'Not Marked Yet' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Welcome & Student Banner */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(120deg, #19204e 0%, #2b3a8f 100%)', color: 'white', border: 'none' }}>
        <div>
          <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.75)', marginBottom: '0.25rem' }}>
            Welcome back, {profile?.fullName}
          </div>
          <h1 style={{ color: 'white', fontSize: 'clamp(1.45rem, 2.5vw, 1.95rem)', marginBottom: '0.35rem' }}>
            {overview.child.fullName}
          </h1>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.9rem', color: 'rgba(255,255,255,0.85)' }}>
            <span>
              <GraduationCap size={15} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
              {overview.child.className} — Section {overview.child.sectionName}
            </span>
            <span>Adm No: {overview.child.admissionNumber}</span>
            <span>Class Teacher: {overview.child.classTeacherName}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <span className={`badge ${statusBadge.cls}`} style={{ background: 'white' }}>
            {statusBadge.text}
          </span>
          <button className="btn btn-primary" onClick={() => navigate('/app/ptm')}>
            Book PTM Slot
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid-kpi">
        <div className="card" style={{ cursor: 'pointer' }} onClick={() => navigate('/app/attendance')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Attendance Rate</span>
            <CheckCircle2 size={20} style={{ color: 'var(--success)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {overview.attendancePercentage}%
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            {overview.presentDays} Present • {overview.absentDays} Absent • {overview.lateDays} Late
          </div>
        </div>

        <div className="card" style={{ cursor: 'pointer' }} onClick={() => navigate('/app/academics')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Academic Average</span>
            <Award size={20} style={{ color: 'var(--primary-color)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {overview.academicAverage}%
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            {overview.publishedAssessmentsCount} published exam result(s)
          </div>
        </div>

        <div className="card" style={{ cursor: 'pointer' }} onClick={() => navigate('/app/fees')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Pending Fee Balance</span>
            <CreditCard size={20} style={{ color: overview.outstandingFees > 0 ? 'var(--warning)' : 'var(--success)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: '0.4rem' }}>
            ₹{Number(overview.outstandingFees || 0).toLocaleString()}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            {overview.unpaidInvoicesCount} unpaid invoice(s)
          </div>
        </div>

        <div className="card" style={{ cursor: 'pointer' }} onClick={() => navigate('/app/attendance')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Leave Requests</span>
            <Calendar size={20} style={{ color: 'var(--info)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {overview.pendingLeaveRequestsCount}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Pending teacher review
          </div>
        </div>
      </div>

      {/* Main Split Columns */}
      <div className="grid-2">
        {/* Action Needed & Alerts */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={19} style={{ color: 'var(--primary-color)' }} /> Action Needed
            </h3>
            <span className="badge badge-primary">{overview.alerts.length} Items</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {overview.alerts.length === 0 ? (
              <p>Everything looks good! No pending actions right now.</p>
            ) : (
              overview.alerts.map(alert => (
                <div
                  key={alert.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-color)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{alert.title}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{alert.subtitle}</div>
                  </div>
                  <button className="btn btn-secondary" style={{ fontSize: '0.82rem', padding: '0.42rem 0.75rem' }} onClick={() => navigate(alert.actionRoute)}>
                    {alert.actionLabel} <ArrowRight size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Today's Class Schedule */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Clock size={19} style={{ color: 'var(--primary-color)' }} /> Today's Timetable
            </h3>
            <button className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }} onClick={() => navigate('/app/timetable')}>
              Full Week
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {overview.todaySchedule.length === 0 ? (
              <p>No scheduled periods for today.</p>
            ) : (
              overview.todaySchedule.map(slot => (
                <div
                  key={slot.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.75rem 0.9rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{slot.subjectName}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {slot.teacherName} • {slot.room}
                    </div>
                  </div>
                  <span className="badge badge-neutral">
                    {slot.startTime} - {slot.endTime}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Split: Published Exams & School Notices */}
      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3>Recent Published Marks</h3>
            <button className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }} onClick={() => navigate('/app/academics')}>
              All Marks
            </button>
          </div>
          {overview.upcomingOrRecentExams.length === 0 ? (
            <p>No published assessments available yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {overview.upcomingOrRecentExams.slice(0, 4).map(exam => (
                <div
                  key={exam.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.75rem',
                    background: 'var(--bg-color)',
                    borderRadius: 'var(--radius-md)',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{exam.title}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {exam.subjectName} • {exam.assessmentDate}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: 'var(--primary-color)' }}>
                      {exam.marksObtained} / {exam.maxMarks}
                    </div>
                    <span className="badge badge-success">Grade {exam.grade}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Bell size={19} style={{ color: 'var(--primary-color)' }} /> School & Class Circulars
            </h3>
            <button className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }} onClick={() => navigate('/app/ptm')}>
              View All
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {overview.announcements.slice(0, 3).map(ann => (
              <div key={ann.id} style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <strong style={{ fontSize: '0.94rem' }}>{ann.title}</strong>
                  <span className="badge badge-primary">{ann.category}</span>
                </div>
                <p style={{ fontSize: '0.84rem' }}>{ann.message}</p>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                  By {ann.publishedBy}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
