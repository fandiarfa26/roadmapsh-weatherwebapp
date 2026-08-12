export interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="card error-state" role="alert">
      <p>{message}</p>
      <button type="button" className="error-state__retry" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
