import type { Request, Response } from 'express';
import { getStatus } from '../services/statusService';
import { ok } from '../utils/responses';

export function statusHandler(_req: Request, res: Response): void {
  ok(res, getStatus());
}
