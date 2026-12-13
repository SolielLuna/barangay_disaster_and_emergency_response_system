// A label, an input (passed as children), and an error message.
export default function FormField({ label, htmlFor, error, hint, children }) {
  return (
    <div className={`field ${error ? 'field--invalid' : ''}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && <small>{hint}</small>}
      {error && <span className="err" role="alert">{error}</span>}
    </div>
  )
}