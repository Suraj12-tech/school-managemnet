import { AlertTriangle, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

export function LoadingState({ message = 'Loading parent workspace...' }: { message?: string }) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', padding: '3rem 1.5rem', textAlign: 'center' }}>
      <Loader2 size={32} style={{ color: 'var(--primary-color)', animation: 'spin 1s linear infinite' }} />
      <p style={{ fontWeight: 500 }}>{message}</p>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', padding: '2.5rem 1.5rem', textAlign: 'center', borderColor: 'rgba(239, 68, 68, 0.25)' }}>
      <AlertTriangle size={34} style={{ color: 'var(--danger)' }} />
      <h3>Unable to Load Data</h3>
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn-primary" onClick={onRetry}>
          Try Again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', padding: '2.5rem 1.5rem', textAlign: 'center' }}>
      <div style={{ color: 'var(--text-secondary)' }}>{icon}</div>
      <h4>{title}</h4>
      <p style={{ maxWidth: '42ch' }}>{description}</p>
    </div>
  );
}
