import { useEffect, useRef, useState } from 'react';

import strings from '../../../constants/strings.json';
import { ApiError } from '../../../services/api/apiClient';
import type { Ticket } from '../types';
import { fetchTicketDetails } from '../services/ticketApi';

export type TicketDetailsState =
  | { kind: 'loading' }
  | { kind: 'ready'; ticket: Ticket }
  | { kind: 'error'; message: string };

function errorMessageFor(error: unknown): string {
  if (error instanceof ApiError && error.code === 'NOT_FOUND') {
    return strings.tickets.detailsNotFound;
  }
  if (error instanceof ApiError && error.code === 'FORBIDDEN') {
    return strings.tickets.detailsUnauthorized;
  }
  return strings.tickets.detailsLoadFailed;
}

export function useTicketDetails(
  visible: boolean,
  ticketId: string | null,
  isChef: boolean,
): TicketDetailsState {
  const [state, setState] = useState<TicketDetailsState>({ kind: 'loading' });
  const prevVisibleRef = useRef(false);

  if (visible && !prevVisibleRef.current) {
    prevVisibleRef.current = true;
    setState({ kind: 'loading' });
  } else if (!visible) {
    prevVisibleRef.current = false;
  }

  useEffect(() => {
    if (!visible || !ticketId) {
      return undefined;
    }
    let active = true;
    setState({ kind: 'loading' });
    fetchTicketDetails(ticketId)
      .then((ticket) => {
        if (!active) {
          return;
        }
        if (ticket) {
          setState({ kind: 'ready', ticket });
        } else {
          setState({
            kind: 'error',
            message: strings.tickets.detailsLoadFailed,
          });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({ kind: 'error', message: errorMessageFor(error) });
        }
      });
    return () => {
      active = false;
    };
  }, [visible, ticketId, isChef]);

  return state;
}
