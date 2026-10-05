import type { NextFunction, Request, Response } from 'express';
import { MenuImageStorageNotConfiguredError } from '../config/firebase';
import {
  MenuItemNotFoundError,
  MenuStoreUnavailableError,
  ValidationError,
} from '../services/menuService';
import { CategoryNotEmptyError } from '../services/menuCategoryService';
import { failure } from './responses';

/**
 * TEMPORARY pre-auth guard (until spec 003 tokens land): when
 * MENU_WRITE_TOKEN is configured, mutating calls must present it in the
 * `x-menu-write-token` header. When unset the guard FAILS CLOSED so an
 * unconfigured deployment never leaves mutations open; local development
 * must explicitly opt out via MENU_WRITE_ALLOW_OPEN=on (Infisical dev env).
 */
export function hasChefAuthority(req: Request): boolean {
  const expected = process.env.MENU_WRITE_TOKEN?.trim();
  if (!expected) {
    return process.env.MENU_WRITE_ALLOW_OPEN === 'on';
  }
  return req.header('x-menu-write-token') === expected;
}

/**
 * Maps domain errors thrown by the service layer onto API error responses;
 * anything unrecognized is forwarded to the global error handler.
 */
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
  // A missing Storage bucket is an operator fix, so it is reported plainly
  // instead of as an opaque 500 the chef can do nothing about.
  if (error instanceof MenuImageStorageNotConfiguredError) {
    failure(res, 503, 'PHOTO_STORAGE_UNAVAILABLE', error.message);
    return;
  }
  next(error);
}

/** Uniform 401 body for chef-gated mutations. */
export function denyUnauthorized(res: Response): void {
  failure(res, 401, 'UNAUTHORIZED', 'Chef authority required.');
}
