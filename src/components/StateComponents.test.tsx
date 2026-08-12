import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

describe('state components', () => {
  it('renders an empty state with a status role', () => {
    render(<EmptyState />);
    expect(screen.getByRole('status')).toHaveTextContent(/search for a location/i);
  });

  it('renders a loading state with a status role', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading weather data/i);
  });

  it('renders an error message and triggers retry', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(<ErrorState message="Something went wrong." onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
