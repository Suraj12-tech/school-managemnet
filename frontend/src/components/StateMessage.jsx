export function LoadingState({ children = "Loading...", className = "" }) {
  return (
    <div className={`state-message state-loading${className ? ` ${className}` : ""}`} role="status" aria-live="polite">
      <span className="state-spinner" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message, onRetry, className = "" }) {
  return (
    <section className={`state-message state-error${className ? ` ${className}` : ""}`} role="alert">
      <strong>{title}</strong>
      {message && <p>{message}</p>}
      {onRetry && <button type="button" className="secondary" onClick={onRetry}>Try again</button>}
    </section>
  );
}

export function EmptyState({ title = "Nothing to show yet", message, action, className = "" }) {
  return (
    <section className={`state-message state-empty${className ? ` ${className}` : ""}`}>
      <strong>{title}</strong>
      {message && <p>{message}</p>}
      {action}
    </section>
  );
}
