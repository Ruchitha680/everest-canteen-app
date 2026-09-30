import type { NextFunction, Request, Response } from 'express';

import { refundFeatureEnabled } from '../config/env';
import type { AuthenticatedRequest } from '../types/http';
import { failure } from '../utils/responses';

export function requireRefundFeature(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  if (!refundFeatureEnabled()) {
    failure(
      res,
      403,
      'FORBIDDEN',
      'Cancelling orders is not enabled on this deployment',
    );
    return;
  }

  next();
}
