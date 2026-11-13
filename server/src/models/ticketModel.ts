import { getAuth } from 'firebase-admin/auth';
import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import type { TicketDocument, TicketStatus } from '../types/ticket';
import { logger } from '../utils/logger';
import { normalizeIndianPhone } from '../utils/phone';

const TICKETS_COLLECTION = 'tickets';

function tickets() {
  return getCanteenFirestore().collection(TICKETS_COLLECTION);
}

export async function ticketIdExists(ticketId: string): Promise<boolean> {
  const snapshot = await tickets()
    .where('ticketId', '==', ticketId)
    .limit(1)
    .get();
  return !snapshot.empty;
}

export async function createTicket(doc: TicketDocument): Promise<void> {
  await tickets().doc(doc.ticketId).set(doc);
}

export async function getTicketById(
  ticketId: string,
): Promise<TicketDocument | null> {
  const snapshot = await tickets().doc(ticketId).get();
  if (!snapshot.exists) {
    return null;
  }
  return snapshot.data() as TicketDocument;
}

export async function listAllTickets(): Promise<TicketDocument[]> {
  const snapshot = await tickets().get();
  return snapshot.docs.map((entry) => entry.data() as TicketDocument);
}

/** Plain field patch (title/location/category/description edits); caller owns validation. */
export async function updateTicketFields(
  ticketId: string,
  fields: Partial<
    Pick<TicketDocument, 'title' | 'location' | 'category' | 'description'>
  >,
): Promise<void> {
  await tickets()
    .doc(ticketId)
    .update({ ...fields, updatedAt: new Date().toISOString() });
}

export type AtomicTicketOutcome =
  | { kind: 'missing' }
  | { kind: 'wrong-status'; status: TicketStatus }
  | { kind: 'applied'; document?: TicketDocument };

export async function resolveOpenTicketAtomically(
  ticketId: string,
): Promise<AtomicTicketOutcome> {
  const db = getCanteenFirestore();
  return db.runTransaction(async (transaction) => {
    const reference = tickets().doc(ticketId);
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists) {
      return { kind: 'missing' };
    }
    const document = snapshot.data() as TicketDocument;
    if (document.status !== 'Open') {
      return { kind: 'wrong-status', status: document.status };
    }
    const updatedAt = new Date().toISOString();
    transaction.update(reference, { status: 'Resolved', updatedAt });
    return {
      kind: 'applied',
      document: { ...document, status: 'Resolved', updatedAt },
    };
  });
}

export async function deleteResolvedTicketAtomically(
  ticketId: string,
): Promise<boolean> {
  const db = getCanteenFirestore();
  return db.runTransaction(async (transaction) => {
    const reference = tickets().doc(ticketId);
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists) {
      return false;
    }
    const document = snapshot.data() as TicketDocument;
    if (document.status !== 'Resolved') {
      return false;
    }
    transaction.delete(reference);
    return true;
  });
}

export async function deleteTicketById(ticketId: string): Promise<void> {
  await tickets().doc(ticketId).delete();
}

export async function listTicketIdsByStatus(
  status: TicketStatus,
): Promise<string[]> {
  const snapshot = await tickets().where('status', '==', status).get();
  return snapshot.docs.map((entry) => entry.data().ticketId as string);
}

export interface UserContactInfo {
  name?: string;
  phone?: string;
}

export async function getUserDisplayName(uid: string): Promise<string> {
  const contact = await getUserContact(uid);
  return contact.name ?? 'Unknown member';
}

export async function getUserContact(uid: string): Promise<UserContactInfo> {
  const snapshot = await getCanteenFirestore().doc(`users/${uid}`).get();
  const fullName: unknown = snapshot.get('fullName');
  const phone: unknown = snapshot.get('phoneNumber');
  const email: unknown = snapshot.get('email');

  let name: string | undefined;
  if (typeof fullName === 'string' && fullName.trim().length > 0) {
    name = fullName.trim();
  } else if (typeof email === 'string' && email.trim().length > 0) {
    name = email.trim().split('@')[0];
  }

  if (!name) {
    try {
      const authUser = await getAuth(ensureFirebaseAdminApp()).getUser(uid);
      if (
        typeof authUser.displayName === 'string' &&
        authUser.displayName.trim().length > 0
      ) {
        name = authUser.displayName.trim();
      } else if (
        typeof authUser.email === 'string' &&
        authUser.email.trim().length > 0
      ) {
        name = authUser.email.trim().split('@')[0];
      }
    } catch (error) {
      // The profile has no name and Auth could not supply one either; the
      // caller falls back to "Unknown member".
      logger.debug('Ticket raisedBy name lookup failed', error);
    }
  }

  return {
    ...(name ? { name } : {}),
    ...(typeof phone === 'string' && phone.trim().length > 0
      ? { phone: normalizeIndianPhone(phone.trim()) ?? phone.trim() }
      : {}),
  };
}

export async function patchTicketRaisedByName(
  ticketId: string,
  raisedByName: string,
): Promise<void> {
  await tickets().doc(ticketId).update({ raisedByName });
}

export async function claimTicketNotification(
  ticketId: string,
): Promise<boolean> {
  const db = getCanteenFirestore();
  return db.runTransaction(async (transaction) => {
    const reference = tickets().doc(ticketId);
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists) {
      return false;
    }
    const document = snapshot.data() as TicketDocument;
    if (document.notificationSent) {
      return false;
    }
    transaction.update(reference, {
      notificationSent: true,
      notifiedAt: new Date().toISOString(),
    });
    return true;
  });
}
