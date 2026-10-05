import type { NextFunction, Request, Response } from 'express';

import {
  deleteMenuItemImageByUrl,
  setMenuItemImageUrl,
  uploadMenuItemImage,
} from '../services/menuImageService';
import { findMenuItem } from '../services/menuService';
import {
  MenuItemNotFoundError,
  ValidationError,
} from '../services/menuService';
import {
  denyUnauthorized,
  handleDomainError,
  hasChefAuthority,
} from '../utils/httpGuards';
import { ok } from '../utils/responses';

function itemIdOf(req: Request): string {
  return typeof req.params.id === 'string' ? req.params.id : '';
}

/**
 * Stores a chef-picked photo for a menu item and persists its public URL in
 * `imageUrl`, which fans out to every client through the existing menu-change
 * event.
 */
export async function uploadMenuItemImageHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const id = itemIdOf(req);
    const file = req.file;
    if (!file) {
      throw new ValidationError('image file is required');
    }

    const imageUrl = await uploadMenuItemImage(id, file);
    ok(res, { item: await setMenuItemImageUrl(id, imageUrl) });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

/**
 * Removes the photo from a menu item. The Storage object is only touched
 * when `imageUrl` points at our own upload — a bundled seed image is left
 * exactly as it is — and a cleanup failure never fails the request, because
 * the chef's intent (no photo on the item) is satisfied either way.
 */
export async function deleteMenuItemImageHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const id = itemIdOf(req);

    const current = await findMenuItem(id);
    if (!current) {
      throw new MenuItemNotFoundError(id);
    }

    // Persist first so the item is correct even if the object lingers; the
    // orphan is then unreachable because reads are keyed off imageUrl.
    const item = await setMenuItemImageUrl(id, null);
    await deleteMenuItemImageByUrl(current.imageUrl);

    ok(res, { item });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}
