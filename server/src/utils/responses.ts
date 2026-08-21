import type { Response } from 'express';
import type { ApiErrorCode } from '../types/http';

export function ok<T>(res: Response, payload: T): void {
  res.status(200).json(payload);
}

export function failure(
  res: Response,
  statusCode: number,
  code: ApiErrorCode,
  message: string,
): void {
  res.status(statusCode).json({ error: { code, message } });
}
