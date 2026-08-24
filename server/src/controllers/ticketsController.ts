import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  TicketAccessDeniedError,
  TicketNotFoundError,
  TicketStateConflictError,
  TicketValidationError,
  editOwnTicket,
  getTicketDetails,
  listTicketsForViewer,
  reportTicket,
  resolveTicketAsChef,
} from '../services/ticketService';
import { hasChefAuthority } from '../utils/httpGuards';
import { created, failure, ok } from '../utils/responses';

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

/** Chef authority gates both the full list and resolve (menu guard reuse). */
function isChef(req: Request): boolean {
  return hasChefAuthority(req);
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
