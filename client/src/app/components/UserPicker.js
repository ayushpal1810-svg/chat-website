'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import Avatar from './Avatar';

// Search-and-select list of users. `selected` is an array of {id, username}.
export default function UserPicker({ selected, onChange, excludeIds = [] }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(
      async () => {
        try {
          const { users } = await api.searchUsers(query.trim());
          if (!cancelled) {
            setResults(users);
            setError('');
          }
        } catch (err) {
          if (!cancelled) setError(err.message);
        } finally {
          if (!cancelled) setLoading(false);
        }
      },
      query ? 250 : 0
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const selectedIds = new Set(selected.map((u) => u.id));
  const visible = results.filter((u) => !excludeIds.includes(u.id));

  function toggle(person) {
    onChange(
      selectedIds.has(person.id)
        ? selected.filter((u) => u.id !== person.id)
        : [...selected, person]
    );
  }

  return (
    <div>
      {selected.length > 0 && (
        <div className="chips">
          {selected.map((person) => (
            <span key={person.id} className="chip">
              {person.username}
              <button
                type="button"
                aria-label={`Remove ${person.username}`}
                onClick={() => toggle(person)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <input
        className="input"
        type="search"
        placeholder="Search by username"
        aria-label="Search by username"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="picker-list">
        {error && <p className="picker-note">{error}</p>}
        {!error && loading && visible.length === 0 && <p className="picker-note">Searching…</p>}
        {!error && !loading && visible.length === 0 && (
          <p className="picker-note">No one to show. Try a different name.</p>
        )}
        {visible.map((person) => (
          <label key={person.id} className="picker-item">
            <input
              type="checkbox"
              checked={selectedIds.has(person.id)}
              onChange={() => toggle(person)}
            />
            <Avatar name={person.username} size={32} />
            <span>{person.username}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
