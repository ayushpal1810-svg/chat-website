export default function Spinner({ label = 'Loading…' }) {
  return (
    <div className="spinner-page" role="status">
      <div className="spinner" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
