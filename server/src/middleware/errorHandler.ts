import type { NextFunction, Request, Response } from 'express';
import { failure } from '../utils/responses';

export function notFoundHandler(_req: Request, res: Response): void {
  failure(res, 404, 'NOT_FOUND', 'Route not found');
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error('[api] unhandled error:', err);
  failure(res, 500, 'INTERNAL', 'Internal server error');
}
