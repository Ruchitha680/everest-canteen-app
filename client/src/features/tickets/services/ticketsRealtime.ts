import { Platform } from 'react-native';
import { collection, onSnapshot, query } from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { subscribeToSseStream } from '../../../services/api/sseClient';
import { logger } from '../../../utils/logger';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { currentTokenOrNull, fetchTickets, toTicket } from './ticketApi';
import type { Ticket, TicketFilters } from '../types';

export const TICKETS_POLL_INTERVAL_MS = 5000;
