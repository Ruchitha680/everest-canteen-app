import { useMemo, useState } from 'react';

import type { Ticket } from '../types';

/**
 * Case-insensitive, plain-substring search across a ticket's title, location
 * and description. The query is trimmed before matching (whitespace-only
 * counts as empty); internal spaces are preserved so multi-word queries still
 * substring-match. Matching is .includes()-based, so regex-meaningful
 * characters stay literal. Status is never a filter: resolved tickets remain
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
              ticket.location.toLowerCase().includes(normalized) ||
              ticket.description.toLowerCase().includes(normalized),
          ),
    [tickets, normalized],
  );
  return { query, setQuery, results };
}
