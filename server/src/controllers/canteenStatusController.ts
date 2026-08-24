import type { NextFunction, Request, Response } from 'express';
import {
  getCanteenStatus,
  setCanteenStatus,
  validateCanteenStatus,
} from '../services/canteenStatusService';
import type { UpdateCanteenStatusRequest } from '../types/menu';
import {
  denyUnauthorized,
  handleDomainError,
  hasChefAuthority,
} from '../utils/httpGuards';
import { ok } from '../utils/responses';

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
