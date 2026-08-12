import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RefreshButton } from './RefreshButton';

describe('RefreshButton', () => {
  it('triggers onRefresh on click', async () => {
    const onRefresh = vi.fn();
    const user = userEvent.setup();
    render(<RefreshButton loading={false} disabled={false} onRefresh={onRefresh} />);
    await user.click(screen.getByRole('button', { name: 'Refresh weather data' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('is disabled while loading or disabled', () => {
    const { rerender } = render(<RefreshButton loading onRefresh={vi.fn()} disabled={false} />);
    expect(screen.getByRole('button', { name: 'Refresh weather data' })).toBeDisabled();
    rerender(<RefreshButton loading={false} disabled onRefresh={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Refresh weather data' })).toBeDisabled();
  });
});
