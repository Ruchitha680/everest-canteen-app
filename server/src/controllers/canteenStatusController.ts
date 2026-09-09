import type { NextFunction, Request, Response } from 'express';
import {
  getCanteenStatus,
  setCanteenStatus,
  validateCanteenStatus,
} from '../services/canteenStatusService';
import { onCanteenStatusChange } from '../services/canteenStatusEvents';
import type { UpdateCanteenStatusRequest } from '../types/menu';
import {
  denyUnauthorized,
  handleDomainError,
  hasChefAuthority,
} from '../utils/httpGuards';
import { ok } from '../utils/responses';
import { writeSseStream } from '../utils/sse';

export async function getCanteenStatusHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    ok(res, { status: await getCanteenStatus() });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

export async function putCanteenStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const body = (req.body ?? {}) as Partial<UpdateCanteenStatusRequest>;
    validateCanteenStatus(body.status);
    ok(res, { status: await setCanteenStatus(body.status) });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

/**
 * Streams canteen status changes as Server-Sent Events. Clients hold an
 * open connection; the server pushes `status: open` or `status: paused`
 * whenever the chef toggles, and sends a `:keepalive` comment every 15 s
 * so proxies and firewalls never close the idle connection.
 */
export function canteenStatusStreamHandler(req: Request, res: Response): void {
  writeSseStream(req, res, (send) =>
    onCanteenStatusChange((status) => {
      send({ status });
    }),
  );
}
