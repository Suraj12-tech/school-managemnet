export default function FormField({ label, htmlFor, hint, required = false, children, className = "" }) {
  return (
    <label className={`form-field${className ? ` ${className}` : ""}`} htmlFor={htmlFor}>
      <span className="form-field-label">
        {label}{required && <span aria-hidden="true"> *</span>}
      </span>
      {children}
      {hint && <span className="form-field-hint">{hint}</span>}
    </label>
  );
}
