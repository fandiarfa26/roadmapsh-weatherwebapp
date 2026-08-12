export interface RefreshButtonProps {
  loading: boolean;
  disabled: boolean;
  onRefresh: () => void;
}

export function RefreshButton({ loading, disabled, onRefresh }: RefreshButtonProps) {
  return (
    <button
      type="button"
      className="refresh-button"
      onClick={onRefresh}
      disabled={disabled || loading}
      aria-label="Refresh weather data"
    >
      {loading ? 'Refreshing…' : 'Refresh'}
    </button>
  );
}
