import type { NextFunction, Request, Response } from 'express';
import {
  getCanteenStatus,
  setCanteenStatus,
  validateCanteenStatus,
} from '../services/canteenStatusService';
import { onCanteenStatusChange } from '../services/canteenStatusEvents';
import type { UpdateCanteenStatusRequest } from '../types/menu';
import { handleDomainError } from '../utils/httpGuards';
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
    const body = (req.body ?? {}) as Partial<UpdateCanteenStatusRequest>;
    validateCanteenStatus(body.status);
    ok(res, { status: await setCanteenStatus(body.status) });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

export function canteenStatusStreamHandler(req: Request, res: Response): void {
  writeSseStream(req, res, (send) =>
    onCanteenStatusChange((status) => {
      send({ status });
    }),
  );
}
