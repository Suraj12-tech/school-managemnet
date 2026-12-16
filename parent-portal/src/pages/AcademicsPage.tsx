import { useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getChildAcademics } from '../services/api';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import type { AcademicsOverview } from '../types/parent';

export function AcademicsPage() {
  const { selectedChild } = useAuth();
  const [data, setData] = useState<AcademicsOverview | null>(null);
  const [tab, setTab] = useState<'results' | 'subjects'>('results');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    if (!selectedChild) return;
    setLoading(true);
    setError('');
    try {
      setData(await getChildAcademics(selectedChild.studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedChild?.studentId]);

  if (loading) return <LoadingState message="Loading marks and subjects..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load academics'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem' }}>Academics & Exam Results</h1>
          <p>Published assessment marks and enrolled subjects for {selectedChild?.fullName}</p>
        </div>
        <div className="card" style={{ padding: '0.75rem 1.25rem', flexDirection: 'row', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Award size={24} style={{ color: 'var(--primary-color)' }} />
          <div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>Overall Average</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{data.overallPercentage}%</div>
          </div>
        </div>
      </div>

      <div className="tabs-scrollable">
        <button className={`btn ${tab === 'results' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('results')}>
          <CheckCircle2 size={17} /> Published Exam Results ({data.assessments.length})
        </button>
        <button className={`btn ${tab === 'subjects' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('subjects')}>
          <BookOpen size={17} /> Subjects & Teachers ({data.subjects.length})
        </button>
      </div>

      {tab === 'results' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3>Published Report Card Summary</h3>
            <span className="badge badge-neutral">Draft Exams Hidden Until Published</span>
          </div>
          {data.assessments.length === 0 ? (
            <EmptyState icon={<Award size={40} />} title="No Published Results Yet" description="Once teachers publish exam marks, they will appear here automatically." />
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Assessment</th>
                    <th>Subject</th>
                    <th>Date</th>
                    <th>Score</th>
                    <th>Percentage</th>
                    <th>Grade</th>
                    <th>Teacher Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {data.assessments.map(exam => (
                    <tr key={exam.id}>
                      <td style={{ fontWeight: 600 }}>{exam.title}</td>
                      <td>
                        {exam.subjectName}{' '}
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>({exam.subjectCode})</span>
                      </td>
                      <td>{exam.assessmentDate}</td>
                      <td style={{ fontWeight: 700 }}>{exam.marksObtained} / {exam.maxMarks}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ width: '70px', height: '7px', background: 'var(--border-color)', borderRadius: '99px', overflow: 'hidden' }}>
                            <div style={{ width: `${exam.percentage}%`, height: '100%', background: exam.percentage >= 80 ? 'var(--success)' : 'var(--primary-color)' }} />
                          </div>
                          <span>{exam.percentage}%</span>
                        </div>
                      </td>
                      <td><span className="badge badge-success">{exam.grade}</span></td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>{exam.remarks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'subjects' && (
        <div className="grid-cards">
          {data.subjects.map(s => (
            <div key={s.subjectId} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4>{s.name}</h4>
                <span className="badge badge-primary">{s.code}</span>
              </div>
              <p style={{ fontSize: '0.86rem' }}>{s.description || 'Core school curriculum subject'}</p>
              <div style={{ marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                <strong>Teacher:</strong> {s.teacherName}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
