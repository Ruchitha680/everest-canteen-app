import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import request from 'supertest';
import {
  createCategoryHandler,
  deleteCategoryHandler,
  listCategoriesHandler,
  menuCategoriesStreamHandler,
} from './menuCategoryController';
import {
  CategoryNotEmptyError,
  createCategory,
  deleteCategory,
  listCategories,
} from '../services/menuCategoryService';
import {
  MenuItemNotFoundError,
  ValidationError,
} from '../services/menuService';
import { emitMenuCategoriesChange } from '../services/menuCategoriesEvents';
import { writeSseStream } from '../utils/sse';

jest.mock('../services/menuCategoryService', () => ({
  ...jest.requireActual('../services/menuCategoryService'),
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));
jest.mock('../utils/sse', () => ({ writeSseStream: jest.fn() }));

const mockListCategories = jest.mocked(listCategories);
const mockCreateCategory = jest.mocked(createCategory);
const mockDeleteCategory = jest.mocked(deleteCategory);
const mockWriteSseStream = jest.mocked(writeSseStream);

const CATEGORY = {
  id: 'custom-desserts',
  label: 'Desserts',
  emoji: '🍰',
  isDefault: false,
};

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.get('/categories', listCategoriesHandler);
  app.get('/categories/stream', menuCategoriesStreamHandler);
  app.post('/categories', createCategoryHandler);
  app.delete('/categories/:id', deleteCategoryHandler);
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: { code: 'INTERNAL', message: String((err as Error).message) },
    });
  });
  return app;
}

describe('menuCategoryController', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  const AUTH = { 'x-menu-write-token': 'secret-token' };

  beforeAll(() => {
    process.env.MENU_WRITE_TOKEN = 'secret-token';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    app = buildApp();
    mockListCategories.mockReset();
    mockCreateCategory.mockReset();
    mockDeleteCategory.mockReset();
    mockWriteSseStream.mockReset();
  });

  describe('listCategoriesHandler', () => {
    it('returns the category list', async () => {
      mockListCategories.mockResolvedValue([CATEGORY]);

      const res = await request(app).get('/categories');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ categories: [CATEGORY] });
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockListCategories.mockRejectedValue(new Error('boom'));

      const res = await request(app).get('/categories');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('createCategoryHandler', () => {
    it('creates a category and returns 201', async () => {
      mockCreateCategory.mockResolvedValue(CATEGORY);

      const res = await request(app)
        .post('/categories')
        .set(AUTH)
        .send({ label: 'Desserts' });

      expect(res.status).toBe(201);
      expect(res.body.category).toEqual(CATEGORY);
      expect(mockCreateCategory).toHaveBeenCalledWith({ label: 'Desserts' });
    });

    it('denies mutations without chef authority (401)', async () => {
      const res = await request(app)
        .post('/categories')
        .send({ label: 'Desserts' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockCreateCategory).not.toHaveBeenCalled();
    });

    it('maps a duplicate label ValidationError to 400', async () => {
      mockCreateCategory.mockRejectedValue(
        new ValidationError('a category with this label already exists'),
      );

      const res = await request(app)
        .post('/categories')
        .set(AUTH)
        .send({ label: 'Breakfast' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('falls back to an empty body when none is supplied', async () => {
      mockCreateCategory.mockResolvedValue(CATEGORY);

      const res = await request(app).post('/categories').set(AUTH);

      expect(res.status).toBe(201);
      expect(mockCreateCategory).toHaveBeenCalledWith({});
    });
  });

  describe('deleteCategoryHandler', () => {
    it('deletes the category and confirms', async () => {
      mockDeleteCategory.mockResolvedValue(undefined);

      const res = await request(app)
        .delete('/categories/custom-desserts')
        .set(AUTH);

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ deleted: true });
      expect(mockDeleteCategory).toHaveBeenCalledWith('custom-desserts');
    });

    it('maps a missing category to 404', async () => {
      mockDeleteCategory.mockRejectedValue(
        new MenuItemNotFoundError('custom-x'),
      );

      const res = await request(app).delete('/categories/custom-x').set(AUTH);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('maps a non-empty category to 400', async () => {
      mockDeleteCategory.mockRejectedValue(
        new CategoryNotEmptyError('custom-desserts'),
      );

      const res = await request(app)
        .delete('/categories/custom-desserts')
        .set(AUTH);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('denies mutations without chef authority (401)', async () => {
      const res = await request(app).delete('/categories/custom-desserts');

      expect(res.status).toBe(401);
      expect(mockDeleteCategory).not.toHaveBeenCalled();
    });

    it('falls back to an empty id when the path id is not a string', async () => {
      mockDeleteCategory.mockResolvedValue(undefined);
      const sent: { statusCode: number; body: unknown } = {
        statusCode: 0,
        body: undefined,
      };
      const res = {
        status: (code: number) => {
          sent.statusCode = code;
          return { json: (_body: unknown) => undefined };
        },
      };
      const next = jest.fn();
      const req = {
        params: { id: 123 },
        header: () => 'secret-token',
      };

      await deleteCategoryHandler(
        req as never,
        res as never,
        next as unknown as NextFunction,
      );

      expect(mockDeleteCategory).toHaveBeenCalledWith('');
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('menuCategoriesStreamHandler', () => {
    let unsubscribe: () => void;

    afterEach(() => {
      unsubscribe?.();
    });

    function captureSubscribe(): (send: jest.Mock) => () => void {
      let captured: (send: jest.Mock) => () => void = () => () => undefined;
      mockWriteSseStream.mockImplementation((_req, _res, subscribe) => {
        captured = subscribe as (send: jest.Mock) => () => void;
        return () => undefined;
      });
      menuCategoriesStreamHandler({} as Request, {} as Response);
      return captured;
    }

    it('pushes the current categories on connect and on change', async () => {
      mockListCategories
        .mockResolvedValueOnce([CATEGORY])
        .mockResolvedValueOnce([
          CATEGORY,
          { ...CATEGORY, id: 'custom-shakes', label: 'Shakes' },
        ]);
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      emitMenuCategoriesChange();
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenNthCalledWith(1, { categories: [CATEGORY] });
      expect(send).toHaveBeenNthCalledWith(2, {
        categories: [
          CATEGORY,
          { ...CATEGORY, id: 'custom-shakes', label: 'Shakes' },
        ],
      });
    });

    it('silently swallows list failures without sending', async () => {
      mockListCategories.mockRejectedValue(new Error('db down'));
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      expect(send).not.toHaveBeenCalled();
    });

    it('swallows re-push failures after a change without sending again', async () => {
      mockListCategories
        .mockResolvedValueOnce([CATEGORY])
        .mockRejectedValueOnce(new Error('db down'));
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();
      expect(send).toHaveBeenCalledTimes(1);

      emitMenuCategoriesChange();
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenCalledTimes(1);
    });
  });
});
