export default function FormField({ id, label, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {error && <p className="field-error" role="alert" id={id + "-error"}>{error}</p>}
    </div>
  );
}

