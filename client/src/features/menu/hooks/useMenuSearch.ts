import { useMemo, useState } from 'react';

import type { MenuItem } from '../types';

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
