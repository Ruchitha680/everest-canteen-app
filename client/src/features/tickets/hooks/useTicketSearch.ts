import { useMemo, useState } from 'react';

import type { Ticket } from '../types';

/**
 * Case-insensitive, plain-substring search across the two fields visible on a
 * ticket card: title and location. The query is trimmed before matching
 * (whitespace-only counts as empty); internal spaces are preserved so
 * multi-word queries still substring-match. Matching is .includes()-based, so
 * regex-meaningful characters stay literal. The description is deliberately
 * excluded so a hidden (card-invisible) mention cannot surface an otherwise
 * unrelated ticket. Status is never a filter: resolved tickets remain
 * searchable.
 */
export function useTicketSearch(tickets: Ticket[]) {
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();
  const results = useMemo(
    () =>
      normalized.length === 0
        ? tickets
        : tickets.filter(
            (ticket) =>
              ticket.title.toLowerCase().includes(normalized) ||
              ticket.location.toLowerCase().includes(normalized),
          ),
    [tickets, normalized],
  );
  return { query, setQuery, results };
}
