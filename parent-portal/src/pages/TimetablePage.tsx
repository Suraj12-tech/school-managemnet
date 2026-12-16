import { useEffect, useState } from 'react';
import { CalendarClock, Clock, MapPin } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getChildTimetable } from '../services/api';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import type { TimetableSlot } from '../types/parent';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

export function TimetablePage() {
  const { selectedChild } = useAuth();
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();

  const load = async () => {
    if (!selectedChild) return;
    setLoading(true);
    setError('');
    try {
      setSlots(await getChildTimetable(selectedChild.studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load timetable');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedChild?.studentId]);

  if (loading) return <LoadingState message="Loading weekly timetable..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 style={{ fontSize: '1.85rem' }}>Weekly Class Timetable</h1>
        <p>
          {selectedChild?.fullName} • {selectedChild?.className} - Section {selectedChild?.sectionName}
        </p>
      </div>

      {slots.length === 0 ? (
        <EmptyState icon={<CalendarClock size={40} />} title="No Timetable Published Yet" description="Once school administration publishes periods for this section, the full schedule will appear here." />
      ) : (
        <div className="grid-cards">
          {DAYS.map(day => {
            const daySlots = slots.filter(s => s.dayOfWeek.toUpperCase() === day);
            if (daySlots.length === 0) return null;
            const isToday = day === todayName;
            return (
              <div
                key={day}
                className="card"
                style={{
                  borderColor: isToday ? 'var(--primary-color)' : 'var(--border-color)',
                  boxShadow: isToday ? 'var(--shadow-glow)' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem', paddingBottom: '0.6rem', borderBottom: '1px solid var(--border-color)' }}>
                  <h3 style={{ fontSize: '1.05rem', textTransform: 'capitalize' }}>
                    {day.charAt(0) + day.slice(1).toLowerCase()}
                  </h3>
                  {isToday && <span className="badge badge-primary">Today</span>}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {daySlots.map(slot => (
                    <div key={slot.id} style={{ padding: '0.7rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-color)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                        <strong style={{ fontSize: '0.94rem' }}>{slot.subjectName}</strong>
                        <span style={{ fontSize: '0.76rem', color: 'var(--primary-color)', fontWeight: 600 }}>
                          {slot.periodName || `Period ${slot.periodNumber}`}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-secondary)', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <span>{slot.teacherName}</span>
                        <span>
                          <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '0.2rem' }} />
                          {slot.startTime} - {slot.endTime}
                        </span>
                        {slot.room && (
                          <span>
                            <MapPin size={12} style={{ verticalAlign: 'middle', marginRight: '0.15rem' }} />
                            {slot.room}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
