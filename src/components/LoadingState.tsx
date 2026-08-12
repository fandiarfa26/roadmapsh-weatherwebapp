export function LoadingState() {
  return (
    <div className="card loading-state" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>Loading weather data…</p>
    </div>
  );
}
