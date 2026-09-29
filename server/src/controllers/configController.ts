import type { Request, Response } from 'express';

import { refundFeatureEnabled } from '../config/env';
import type { AuthenticatedRequest } from '../types/http';
import { failure, ok } from '../utils/responses';

export interface FeatureFlagsResponse {
  flags: {
    refundFeature: boolean;
  };
}

export function exposedFeatureFlags(): FeatureFlagsResponse {
  return {
    flags: {
      refundFeature: refundFeatureEnabled(),
    },
  };
}

export function featureFlagsController(req: Request, res: Response): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  ok(res, exposedFeatureFlags());
}
