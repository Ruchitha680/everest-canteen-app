import type { Response } from 'express';
import type { ApiErrorCode, ApiErrorResponse } from '../types/http';

export function ok<T>(res: Response, payload: T): void {
  res.status(200).json(payload);
}

export function created<T>(res: Response, payload: T): void {
  res.status(201).json(payload);
}

export function failure(
  res: Response,
  statusCode: number,
  code: ApiErrorCode,
  message: string,
): void {
  const body: ApiErrorResponse = { error: { code, message } };
  res.status(statusCode).json(body);
}
