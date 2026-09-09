import type { NextFunction, Request, Response } from 'express';
import {
  createMenuItem,
  deleteMenuItem,
  listMenuItems,
  seedMenuItems,
  updateMenuItem,
} from '../services/menuService';
import type {
  CreateMenuItemRequest,
  SeedMenuRequest,
  UpdateMenuItemRequest,
} from '../types/menu';
import {
  denyUnauthorized,
  handleDomainError,
  hasChefAuthority,
} from '../utils/httpGuards';
import { created, ok } from '../utils/responses';
import { writeSseStream } from '../utils/sse';
import { onMenuItemsChange } from '../services/menuItemsEvents';

export async function listMenuHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    ok(res, { items: await listMenuItems() });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

/**
 * Streams the full menu items list as Server-Sent Events. On connect it
 * pushes the current list, then re-reads and pushes on every chef change.
 */
export function menuItemsStreamHandler(req: Request, res: Response): void {
  writeSseStream(req, res, (send) => {
    void listMenuItems()
      .then((items) => send({ items }))
      .catch(() => undefined);
    return onMenuItemsChange(() => {
      void listMenuItems()
        .then((items) => send({ items }))
        .catch(() => undefined);
    });
  });
}

export async function createMenuItemHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const body = (req.body ?? {}) as Partial<CreateMenuItemRequest>;
    created(res, { item: await createMenuItem(body as CreateMenuItemRequest) });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

export async function updateMenuItemHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const body = (req.body ?? {}) as UpdateMenuItemRequest;
    ok(res, { item: await updateMenuItem(id, body) });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

export async function deleteMenuItemHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    await deleteMenuItem(id);
    ok(res, { deleted: true });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

export async function seedMenuHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const body = (req.body ?? {}) as Partial<SeedMenuRequest>;
    const items = Array.isArray(body.items) ? body.items : [];
    ok(res, await seedMenuItems(items));
  } catch (error) {
    handleDomainError(error, res, next);
  }
}
