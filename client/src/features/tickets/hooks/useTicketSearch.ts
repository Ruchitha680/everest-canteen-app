import { useMemo, useState } from 'react';

import type { Ticket } from '../types';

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
