import { useMemo, useState } from 'react';

import type { Ticket } from '../types';
import { partialSearch } from '../../../utils/partialSearch';

/**
 * Case-insensitive, plain-substring search across a ticket's title, location
 * and description via the shared partialSearch helper. Matching is
 * .includes()-based, so regex-meaningful characters stay literal; matches
 * that start with the query rank first. Status is never a filter: resolved
 * tickets remain searchable.
 */
export function useTicketSearch(tickets: Ticket[]) {
  const [query, setQuery] = useState('');
  const results = useMemo(
    () =>
      partialSearch(tickets, query, (ticket) => [
        ticket.title,
        ticket.location,
        ticket.description,
      ]),
    [tickets, query],
  );
  return { query, setQuery, results };
}
