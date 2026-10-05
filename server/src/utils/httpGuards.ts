import type { NextFunction, Request, Response } from 'express';
import { MenuImageStorageNotConfiguredError } from '../config/firebase';
import {
  MenuItemNotFoundError,
  MenuStoreUnavailableError,
  ValidationError,
} from '../services/menuService';
import { CategoryNotEmptyError } from '../services/menuCategoryService';
import { failure } from './responses';

export function hasChefAuthority(req: Request): boolean {
  const expected = process.env.MENU_WRITE_TOKEN?.trim();
  if (!expected) {
    return process.env.MENU_WRITE_ALLOW_OPEN === 'on';
  }
  return req.header('x-menu-write-token') === expected;
}

export function handleDomainError(
  error: unknown,
  res: Response,
  next: NextFunction,
): void {
  if (error instanceof ValidationError) {
    failure(res, 400, 'VALIDATION', error.message);
    return;
  }
  if (error instanceof MenuItemNotFoundError) {
    failure(res, 404, 'NOT_FOUND', error.message);
    return;
  }
  if (error instanceof CategoryNotEmptyError) {
    failure(res, 400, 'VALIDATION', error.message);
    return;
  }
  if (error instanceof MenuStoreUnavailableError) {
    failure(res, 503, 'MENU_STORE_UNAVAILABLE', error.message);
    return;
  }
  if (error instanceof MenuImageStorageNotConfiguredError) {
    failure(res, 503, 'PHOTO_STORAGE_UNAVAILABLE', error.message);
    return;
  }
  next(error);
}

export function denyUnauthorized(res: Response): void {
  failure(res, 401, 'UNAUTHORIZED', 'Chef authority required.');
}
