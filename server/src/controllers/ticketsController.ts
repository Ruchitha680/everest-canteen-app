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
  resolveTicketMemberContacts,
  type TicketListFilters,
} from '../services/ticketService';
import { isChefIdentity } from '../middleware/requireChef';
import { created, failure, ok } from '../utils/responses';
import { writeSseStream } from '../utils/sse';
import { onTicketsChange } from '../services/ticketsEvents';

function requireUid(req: Request, res: Response): string | null {
  const { uid } = req as AuthenticatedRequest;
  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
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

function readQueryValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
function readTicketFilters(req: Request): TicketListFilters | undefined {
  const query = req.query ?? {};
  const rawStatus = readQueryValue(query.status);
  const rawCategory = readQueryValue(query.category);
  const status =
    rawStatus === 'Open' || rawStatus === 'Resolved' ? rawStatus : undefined;
  const category =
    rawCategory === undefined || rawCategory === 'all'
      ? undefined
      : rawCategory;
  if (status === undefined && category === undefined) {
    return undefined;
  }
  return { status, category };
}

function fetchTicketList(
  uid: string,
  chef: boolean,
  filters?: TicketListFilters,
): ReturnType<typeof listTicketsForViewer> {
  return filters === undefined
    ? listTicketsForViewer(uid, chef)
    : listTicketsForViewer(uid, chef, filters);
}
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
  fetchTicketList(uid, isChef(req), readTicketFilters(req))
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
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!requireUid(req, res)) {
    return;
  }
  purgeResolvedTickets()
    .then((deleted) => ok(res, { deleted }))
    .catch(next);
}

export function ticketsStreamHandler(req: Request, res: Response): void {
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  const chef = isChef(req);
  const filters = readTicketFilters(req);
  writeSseStream(req, res, (send) => {
    void fetchTicketList(uid, chef, filters)
      .then(({ tickets }) => send({ tickets }))
      .catch(() => undefined);
    return onTicketsChange(() => {
      void fetchTicketList(uid, chef, filters)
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
  const uid = requireUid(req, res);
  if (!uid) {
    return;
  }
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const result = await resolveTicketMemberContacts(
      uid,
      isChef(req),
      Array.isArray(body.uids) ? body.uids : [],
    );
    ok(res, result);
  } catch (error) {
    if (!sendTicketError(error, res)) {
      next(error);
    }
  }
}
