import type { NextFunction, Request, Response } from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
} from '../services/menuCategoryService';
import type { CreateMenuCategoryRequest } from '../types/menu';
import {
  denyUnauthorized,
  handleDomainError,
  hasChefAuthority,
} from '../utils/httpGuards';
import { created, ok } from '../utils/responses';
import { writeSseStream } from '../utils/sse';
import { onMenuCategoriesChange } from '../services/menuCategoriesEvents';

export async function listCategoriesHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    ok(res, { categories: await listCategories() });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

/**
 * Streams the full (defaults + custom) category list as Server-Sent Events.
 * Pushes the current list on connect and re-reads on every chef change.
 */
export function menuCategoriesStreamHandler(req: Request, res: Response): void {
  writeSseStream(req, res, (send) => {
    void listCategories()
      .then((categories) => send({ categories }))
      .catch(() => undefined);
    return onMenuCategoriesChange(() => {
      void listCategories()
        .then((categories) => send({ categories }))
        .catch(() => undefined);
    });
  });
}

export async function createCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!hasChefAuthority(req)) {
      denyUnauthorized(res);
      return;
    }
    const body = (req.body ?? {}) as Partial<CreateMenuCategoryRequest>;
    created(res, {
      category: await createCategory(body as CreateMenuCategoryRequest),
    });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}

export async function deleteCategoryHandler(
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
    await deleteCategory(id);
    ok(res, { deleted: true });
  } catch (error) {
    handleDomainError(error, res, next);
  }
}
