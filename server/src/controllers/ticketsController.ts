import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  TicketAccessDeniedError,
  TicketNotFoundError,
  TicketStateConflictError,
  TicketValidationError,
  deleteOwnTicket,
  editOwnTicket,
  getTicketDetails,
  listTicketsForViewer,
  purgeResolvedTickets,
  reportTicket,
  resolveTicketAsChef,
} from '../services/ticketService';
import { getUserContact } from '../models/ticketModel';
import { isChefIdentity } from '../middleware/requireChef';
import { created, failure, ok } from '../utils/responses';
import { writeSseStream } from '../utils/sse';
import { onTicketsChange } from '../services/ticketsEvents';

function requireUid(req: Request, res: Response): string | null {
  const { uid } = req as AuthenticatedRequest;
  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return null;
  }
  return uid;
}

function sendTicketError(err: unknown, res: Response): boolean {
  if (err instanceof TicketValidationError) {
    failure(res, 400, 'VALIDATION', err.message);
    return true;
  }
  if (err instanceof TicketNotFoundError) {
    failure(res, 404, 'NOT_FOUND', err.message);
    return true;
  }
  if (err instanceof TicketAccessDeniedError) {
    failure(res, 403, 'FORBIDDEN', err.message);
    return true;
  }
  if (err instanceof TicketStateConflictError) {
    failure(res, 409, 'CONFLICT', err.message);
    return true;
  }
  return false;
}

function readTicketId(req: Request): string {
  return typeof req.params.ticketId === 'string' ? req.params.ticketId : '';
}

/** Chef authority gates both the full list and resolve (identity-based). */
function isChef(req: Request): boolean {
  return isChefIdentity(req);
}

export function ticketsListController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  listTicketsForViewer(uid, isChef(req))
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (!sendTicketError(err, res)) {
        next(err);
      }
    });
}

export function ticketsCreateController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  const role = isChef(req) ? 'chef' : 'user';
  reportTicket(uid, role, req.body)
    .then((result) => created(res, result))
    .catch((err: unknown) => {
      if (!sendTicketError(err, res)) {
        next(err);
      }
    });
}

export function ticketsGetController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  getTicketDetails(readTicketId(req), uid, isChef(req))
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (!sendTicketError(err, res)) {
        next(err);
      }
    });
}

export function ticketsUpdateController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  editOwnTicket(readTicketId(req), uid, req.body)
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (!sendTicketError(err, res)) {
        next(err);
      }
    });
}

export function ticketsDeleteController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  deleteOwnTicket(readTicketId(req), uid)
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (!sendTicketError(err, res)) {
        next(err);
      }
    });
}

export function ticketsResolveController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!requireUid(req, res)) {
    return;
  }
  if (!isChef(req)) {
    failure(res, 401, 'UNAUTHORIZED', 'Chef authority required.');
    return;
  }
  resolveTicketAsChef(readTicketId(req))
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (!sendTicketError(err, res)) {
        next(err);
      }
    });
}

export function ticketsCleanupController(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  purgeResolvedTickets()
    .then((deleted) => ok(res, { deleted }))
    .catch(next);
}

/**
 * Streams the team-wide ticket queue as Server-Sent Events. Requires auth;
 * chef identity determines resolution visibility like the list endpoint.
 * Pushes the current list on connect, then re-reads on every ticket change.
 */
export function ticketsStreamHandler(req: Request, res: Response): void {
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  const chef = isChef(req);
  writeSseStream(req, res, (send) => {
    void listTicketsForViewer(uid, chef)
      .then(({ tickets }) => send({ tickets }))
      .catch(() => undefined);
    return onTicketsChange(() => {
      void listTicketsForViewer(uid, chef)
        .then(({ tickets }) => send({ tickets }))
        .catch(() => undefined);
    });
  });
}

export async function resolveNamesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const uids = Array.isArray(body.uids) ? body.uids : [];
    const validUids = uids.filter(
      (u): u is string => typeof u === 'string' && u.length > 0,
    );
    const names: Record<string, string> = {};
    const phones: Record<string, string> = {};
    await Promise.all(
      validUids.map(async (uid) => {
        const contact = await getUserContact(uid);
        if (contact.name) {
          names[uid] = contact.name;
        }
        if (contact.phone) {
          phones[uid] = contact.phone;
        }
      }),
    );
    ok(res, { names, phones });
  } catch (error) {
    next(error);
  }
}
