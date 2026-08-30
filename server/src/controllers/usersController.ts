import type { Request, Response } from 'express';
import {
  DuplicateEmailError,
  ValidationError,
  registerUser,
  toUserRecord,
} from '../services/usersService';
import type { RegisterUserRequest } from '../types/user';
import { created, failure } from '../utils/responses';

export function registerUserHandler(req: Request, res: Response): void {
  const body = (req.body ?? {}) as Partial<RegisterUserRequest>;

  try {
    const stored = registerUser({
      username: body.username ?? '',
      email: body.email ?? '',
      phoneNumber: body.phoneNumber ?? '',
      password: body.password ?? '',
    });
    created(res, { user: toUserRecord(stored) });
  } catch (error) {
    if (error instanceof ValidationError) {
      failure(res, 400, 'VALIDATION', error.message);
      return;
    }
    if (error instanceof DuplicateEmailError) {
      failure(res, 409, 'CONFLICT', error.message);
      return;
    }
    throw error;
  }
}
