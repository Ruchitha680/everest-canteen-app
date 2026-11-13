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

    const item = await setMenuItemImageUrl(id, null);
    await deleteMenuItemImageByUrl(current.imageUrl);

    ok(res, { item });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}
