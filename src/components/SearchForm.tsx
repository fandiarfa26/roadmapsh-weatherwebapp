import { useState } from 'react';
import type { FormEvent } from 'react';

export interface SearchFormProps {
  onSubmit: (location: string) => void;
  isLoading: boolean;
}

export function SearchForm({ onSubmit, isLoading }: SearchFormProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const location = value.trim();
    if (!location) {
      setError('Enter a location to search for weather.');
      return;
    }
    setError(null);
    onSubmit(location);
  };

  return (
    <form className="search-form" onSubmit={handleSubmit} noValidate>
      <label className="search-form__label" htmlFor="location-search">
        Location
      </label>
      <div className="search-form__row">
        <input
          id="location-search"
          className="search-form__input"
          type="search"
          name="location"
          placeholder="Search for a city or address"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'search-error' : undefined}
        />
        <button className="search-form__submit" type="submit" disabled={isLoading}>
          {isLoading ? 'Searching…' : 'Search'}
        </button>
      </div>
      {error ? (
        <p id="search-error" className="search-form__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
