import { getCanteenFirestore } from '../config/firebase';
import type { TicketDocument, TicketStatus } from '../types/ticket';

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

export async function listTicketsByUid(uid: string): Promise<TicketDocument[]> {
  const snapshot = await tickets().where('uid', '==', uid).get();
  return snapshot.docs.map((entry) => entry.data() as TicketDocument);
}

export async function listAllTickets(): Promise<TicketDocument[]> {
  const snapshot = await tickets().get();
  return snapshot.docs.map((entry) => entry.data() as TicketDocument);
}

/** Plain field patch (title/location/category edits); caller owns validation. */
export async function updateTicketFields(
  ticketId: string,
  fields: Partial<Pick<TicketDocument, 'title' | 'location' | 'category'>>,
): Promise<void> {
  await tickets()
    .doc(ticketId)
    .update({ ...fields, updatedAt: new Date().toISOString() });
}

/**
 * Resolve outcome of the transactional status guards shared by resolve and
 * cleanup so callers can map results onto domain errors without re-reading.
 */
export type AtomicTicketOutcome =
  | { kind: 'missing' }
  | { kind: 'wrong-status'; status: TicketStatus }
  | { kind: 'applied'; document?: TicketDocument };

/**
 * Flips an Open ticket to Resolved inside a transaction — the stored status is
 * re-checked in the same unit of work as the write, so concurrent resolves or
 * edits can never double-apply.
 */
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

/**
 * Removes one ticket only while its stored status is still `Resolved`,
 * verified inside the delete's transaction. Returns false when the ticket is
 * gone or no longer Resolved, so the daily job never deletes live reports.
 */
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

/** Ids of every ticket currently marked Resolved (cleanup candidates). */
export async function listTicketIdsByStatus(
  status: TicketStatus,
): Promise<string[]> {
  const snapshot = await tickets().where('status', '==', status).get();
  return snapshot.docs.map((entry) => entry.data().ticketId as string);
}

/** Display name for the "Raised by" field; falls back when profile missing. */
export async function getUserDisplayName(uid: string): Promise<string> {
  const snapshot = await getCanteenFirestore().doc(`users/${uid}`).get();
  const fullName = snapshot.get('fullName');
  return typeof fullName === 'string' && fullName.trim().length > 0
    ? fullName.trim()
    : 'Unknown member';
}
