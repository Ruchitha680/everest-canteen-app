import type { NextFunction, Request, Response } from 'express';
import {
  createMenuItem,
  deleteMenuItem,
  findMenuItem,
  listMenuItems,
  seedMenuItems,
  updateMenuItem,
} from '../services/menuService';
import { deleteMenuItemImageByUrl } from '../services/menuImageService';
import { logger } from '../utils/logger';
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

    // Read the photo pointer first: once the record is gone it is gone.
    // A missing item means there is nothing to clean up, and the delete
    // below still reports 404 as before.
    const existing = await findMenuItem(id);

    await deleteMenuItem(id);

    if (existing) {
      await deleteStoredItemImage(existing.imageUrl);
    }

    ok(res, { deleted: true });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

/**
 * Best-effort Storage cleanup after a menu item is deleted. Bundled seed
 * images (`/images/...`) are handed over too — the image service no-ops for
 * anything outside the upload prefix. Failures are swallowed: the item is
 * already gone, and refusing the delete over an orphaned object would be a
 * worse outcome for the chef.
 */
async function deleteStoredItemImage(
  imageUrl: string | null | undefined,
): Promise<void> {
  try {
    await deleteMenuItemImageByUrl(imageUrl);
  } catch (error) {
    logger.warn('menuController: menu item image cleanup failed', error);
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
