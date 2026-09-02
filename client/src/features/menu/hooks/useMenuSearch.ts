import { useMemo, useState } from 'react';

import type { MenuItem } from '../types';

/**
 * Case-insensitive, plain-substring search by item NAME. The query is
 * trimmed before matching (whitespace-only counts as empty); internal
 * spaces are preserved so multi-word names still substring-match.
 * Matching is .includes()-based, so regex-meaningful characters stay
 * literal. Availability is never a filter: hidden items stay searchable
 * for chefs and users alike.
 */
export function useMenuSearch(items: MenuItem[]) {
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();
  const results = useMemo(
    () =>
      normalized.length === 0
        ? items
        : items.filter((item) => item.name.toLowerCase().includes(normalized)),
    [items, normalized],
  );
  return { query, setQuery, results };
}
