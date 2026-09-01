import { useMemo, useState } from 'react';

import type { MenuItem } from '../types';
import { partialSearch } from '../../../utils/partialSearch';

/**
 * Case-insensitive, plain-substring search by item NAME via the shared
 * partialSearch helper: a query like "maggi" surfaces every matching variant
 * ("Masala Maggi", "Cheese Maggi", …) with items whose name starts with the
 * query ranked first. Availability is never a filter: hidden items stay
 * searchable for chefs and users alike.
 */
export function useMenuSearch(items: MenuItem[]) {
  const [query, setQuery] = useState('');
  const results = useMemo(
    () => partialSearch(items, query, (item) => [item.name]),
    [items, query],
  );
  return { query, setQuery, results };
}
