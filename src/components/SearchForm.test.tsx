import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchForm } from './SearchForm';

describe('SearchForm', () => {
  it('submits the trimmed location when Enter is pressed', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<SearchForm onSubmit={onSubmit} isLoading={false} />);

    await user.type(screen.getByLabelText('Location'), '  London, UK  ');
    await user.keyboard('{Enter}');

    expect(onSubmit).toHaveBeenCalledWith('London, UK');
  });

  it('does not submit an empty value and shows an inline error', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<SearchForm onSubmit={onSubmit} isLoading={false} />);

    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a location');
  });

  it('rejects whitespace-only input', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<SearchForm onSubmit={onSubmit} isLoading={false} />);

    await user.type(screen.getByLabelText('Location'), '   ');
    await user.keyboard('{Enter}');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables the submit button while loading', () => {
    render(<SearchForm onSubmit={vi.fn()} isLoading />);
    expect(screen.getByRole('button', { name: 'Searching…' })).toBeDisabled();
  });
});
