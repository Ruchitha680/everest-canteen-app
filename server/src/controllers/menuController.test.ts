import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import request from 'supertest';
import {
  createMenuItemHandler,
  deleteMenuItemHandler,
  listMenuHandler,
  menuItemsStreamHandler,
  seedMenuHandler,
  updateMenuItemHandler,
} from './menuController';
import {
  MenuItemNotFoundError,
  MenuStoreUnavailableError,
  ValidationError,
  createMenuItem,
  deleteMenuItem,
  listMenuItems,
  seedMenuItems,
  updateMenuItem,
} from '../services/menuService';
import { emitMenuItemsChange } from '../services/menuItemsEvents';
import { writeSseStream } from '../utils/sse';

jest.mock('../services/menuService', () => ({
  ...jest.requireActual('../services/menuService'),
  listMenuItems: jest.fn(),
  createMenuItem: jest.fn(),
  updateMenuItem: jest.fn(),
  deleteMenuItem: jest.fn(),
  seedMenuItems: jest.fn(),
}));
jest.mock('../utils/sse', () => ({ writeSseStream: jest.fn() }));

const mockListMenuItems = jest.mocked(listMenuItems);
const mockCreateMenuItem = jest.mocked(createMenuItem);
const mockUpdateMenuItem = jest.mocked(updateMenuItem);
const mockDeleteMenuItem = jest.mocked(deleteMenuItem);
const mockSeedMenuItems = jest.mocked(seedMenuItems);
const mockWriteSseStream = jest.mocked(writeSseStream);

const CREATED_ID = 'custom-biryani';
const ITEM = {
  id: CREATED_ID,
  categoryId: 'lunch',
  name: 'Veg Biryani',
  description: '',
  price: 70,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
  maxQuantity: 20,
};

function mockResponse() {
  const sent: { statusCode: number; body: unknown } = {
    statusCode: 0,
    body: undefined,
  };
  return {
    status: (code: number) => {
      sent.statusCode = code;
      return {
        json: (body: unknown) => {
          sent.body = body;
        },
      };
    },
    json: (body: unknown) => {
      sent.body = body;
    },
    sent,
  };
}

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.get('/menu', listMenuHandler);
  app.get('/menu/stream', menuItemsStreamHandler);
  app.post('/menu', createMenuItemHandler);
  app.patch('/menu/:id', updateMenuItemHandler);
  app.delete('/menu/:id', deleteMenuItemHandler);
  app.post('/menu/seed', seedMenuHandler);
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: { code: 'INTERNAL', message: String((err as Error).message) },
    });
  });
  return app;
}

describe('menuController', () => {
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
    mockListMenuItems.mockReset();
    mockCreateMenuItem.mockReset();
    mockUpdateMenuItem.mockReset();
    mockDeleteMenuItem.mockReset();
    mockSeedMenuItems.mockReset();
    mockWriteSseStream.mockReset();
  });

  describe('listMenuHandler', () => {
    it('returns the menu items', async () => {
      mockListMenuItems.mockResolvedValue([ITEM]);

      const res = await request(app).get('/menu');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ items: [ITEM] });
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockListMenuItems.mockRejectedValue(new Error('boom'));

      const res = await request(app).get('/menu');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('createMenuItemHandler', () => {
    it('creates an item and returns 201', async () => {
      mockCreateMenuItem.mockResolvedValue(ITEM);

      const res = await request(app)
        .post('/menu')
        .set(AUTH)
        .send({ categoryId: 'lunch', name: 'Veg Biryani', price: 70 });

      expect(res.status).toBe(201);
      expect(res.body.item).toEqual(ITEM);
      expect(mockCreateMenuItem).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Veg Biryani' }),
      );
    });

    it('denies mutations without chef authority (401)', async () => {
      const res = await request(app)
        .post('/menu')
        .send({ categoryId: 'lunch', name: 'Veg Biryani', price: 70 });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockCreateMenuItem).not.toHaveBeenCalled();
    });

    it('maps a ValidationError to 400', async () => {
      mockCreateMenuItem.mockRejectedValue(
        new ValidationError('name is required'),
      );

      const res = await request(app)
        .post('/menu')
        .set(AUTH)
        .send({ categoryId: 'lunch' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('maps a store outage to 503', async () => {
      mockCreateMenuItem.mockRejectedValue(
        new MenuStoreUnavailableError('offline'),
      );

      const res = await request(app)
        .post('/menu')
        .set(AUTH)
        .send({ categoryId: 'lunch', name: 'X', price: 10 });

      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('MENU_STORE_UNAVAILABLE');
    });

    it('falls back to an empty body when none is supplied', async () => {
      mockCreateMenuItem.mockResolvedValue(ITEM);

      const res = await request(app).post('/menu').set(AUTH);

      expect(res.status).toBe(201);
      expect(mockCreateMenuItem).toHaveBeenCalledWith({});
    });
  });

  describe('updateMenuItemHandler', () => {
    it('updates the item addressed by the path id', async () => {
      mockUpdateMenuItem.mockResolvedValue({ ...ITEM, name: 'Deluxe' });

      const res = await request(app)
        .patch('/menu/custom-biryani')
        .set(AUTH)
        .send({ name: 'Deluxe' });

      expect(res.status).toBe(200);
      expect(res.body.item).toMatchObject({ name: 'Deluxe' });
      expect(mockUpdateMenuItem).toHaveBeenCalledWith('custom-biryani', {
        name: 'Deluxe',
      });
    });

    it('maps a missing item to 404', async () => {
      mockUpdateMenuItem.mockRejectedValue(
        new MenuItemNotFoundError('custom-biryani'),
      );

      const res = await request(app)
        .patch('/menu/custom-biryani')
        .set(AUTH)
        .send({ price: 10 });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('denies mutations without chef authority (401)', async () => {
      const res = await request(app)
        .patch('/menu/custom-biryani')
        .send({ price: 10 });

      expect(res.status).toBe(401);
      expect(mockUpdateMenuItem).not.toHaveBeenCalled();
    });

    it('falls back to an empty id when the path id is not a string', async () => {
      mockUpdateMenuItem.mockResolvedValue({ ...ITEM });
      const res = mockResponse();
      const next = jest.fn();
      const req = {
        params: { id: 123 },
        header: () => 'secret-token',
      };

      await updateMenuItemHandler(
        req as never,
        res as never,
        next as unknown as NextFunction,
      );

      expect(res.sent.statusCode).toBe(200);
      expect(mockUpdateMenuItem).toHaveBeenCalledWith('', expect.anything());
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('deleteMenuItemHandler', () => {
    it('deletes the item and confirms', async () => {
      mockDeleteMenuItem.mockResolvedValue(undefined);

      const res = await request(app).delete('/menu/custom-biryani').set(AUTH);

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ deleted: true });
      expect(mockDeleteMenuItem).toHaveBeenCalledWith('custom-biryani');
    });

    it('maps a missing item to 404', async () => {
      mockDeleteMenuItem.mockRejectedValue(
        new MenuItemNotFoundError('custom-biryani'),
      );

      const res = await request(app).delete('/menu/custom-biryani').set(AUTH);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('denies mutations without chef authority (401)', async () => {
      const res = await request(app).delete('/menu/custom-biryani');

      expect(res.status).toBe(401);
      expect(mockDeleteMenuItem).not.toHaveBeenCalled();
    });

    it('falls back to an empty id when the path id is not a string', async () => {
      mockDeleteMenuItem.mockResolvedValue(undefined);
      const res = mockResponse();
      const next = jest.fn();
      const req = {
        params: { id: 123 },
        header: () => 'secret-token',
      };

      await deleteMenuItemHandler(
        req as never,
        res as never,
        next as unknown as NextFunction,
      );

      expect(res.sent.statusCode).toBe(200);
      expect(mockDeleteMenuItem).toHaveBeenCalledWith('');
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('seedMenuHandler', () => {
    it('seeds items and reports added/skipped', async () => {
      mockSeedMenuItems.mockResolvedValue({ added: 1, skipped: 0 });

      const res = await request(app)
        .post('/menu/seed')
        .set(AUTH)
        .send({ items: [ITEM] });

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ added: 1, skipped: 0 });
      expect(mockSeedMenuItems).toHaveBeenCalledWith([ITEM]);
    });

    it('seeds an empty list when items is missing', async () => {
      mockSeedMenuItems.mockResolvedValue({ added: 0, skipped: 0 });

      const res = await request(app).post('/menu/seed').set(AUTH).send({});

      expect(res.status).toBe(200);
      expect(mockSeedMenuItems).toHaveBeenCalledWith([]);
    });

    it('seeds an empty list when no body is supplied at all', async () => {
      mockSeedMenuItems.mockResolvedValue({ added: 0, skipped: 0 });

      const res = await request(app).post('/menu/seed').set(AUTH);

      expect(res.status).toBe(200);
      expect(mockSeedMenuItems).toHaveBeenCalledWith([]);
    });

    it('denies mutations without chef authority (401)', async () => {
      const res = await request(app).post('/menu/seed').send({ items: [] });

      expect(res.status).toBe(401);
      expect(mockSeedMenuItems).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockSeedMenuItems.mockRejectedValue(new Error('boom'));

      const res = await request(app)
        .post('/menu/seed')
        .set(AUTH)
        .send({ items: [ITEM] });

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('menuItemsStreamHandler', () => {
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
      menuItemsStreamHandler({} as Request, {} as Response);
      return captured;
    }

    it('pushes the current menu on connect', async () => {
      mockListMenuItems.mockResolvedValue([ITEM]);
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenCalledWith({ items: [ITEM] });
    });

    it('re-pushes the menu when an item changes after connect', async () => {
      mockListMenuItems
        .mockResolvedValueOnce([ITEM])
        .mockResolvedValueOnce([ITEM, { ...ITEM, id: 'custom-lassi' }]);
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      emitMenuItemsChange();
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenNthCalledWith(1, { items: [ITEM] });
      expect(send).toHaveBeenNthCalledWith(2, {
        items: [ITEM, { ...ITEM, id: 'custom-lassi' }],
      });
    });

    it('silently swallows menu read failures without sending', async () => {
      mockListMenuItems.mockRejectedValue(new Error('db down'));
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      expect(send).not.toHaveBeenCalled();
    });

    it('swallows re-push failures after a change without sending again', async () => {
      mockListMenuItems
        .mockResolvedValueOnce([ITEM])
        .mockRejectedValueOnce(new Error('db down'));
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();
      expect(send).toHaveBeenCalledTimes(1);

      emitMenuItemsChange();
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenCalledTimes(1);
    });
  });
});
