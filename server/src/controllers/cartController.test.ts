import express, { type Express } from 'express';
import request from 'supertest';

import { errorHandler } from '../middleware/errorHandler';
import {
  addItemToCart,
  CartValidationError,
  getCartForUser,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
  setCart,
} from '../services/cartService';
import {
  cartController,
  cartGetController,
  cartReplaceController,
} from './cartController';

jest.mock('../services/cartService', () => ({
  addItemToCart: jest.fn(),
  getCartForUser: jest.fn(),
  setCart: jest.fn(),
  CartValidationError: class CartValidationError extends Error {},
  MenuItemNotFoundError: class MenuItemNotFoundError extends Error {},
  MenuItemUnavailableError: class MenuItemUnavailableError extends Error {},
}));

const mockAddItemToCart = jest.mocked(addItemToCart);
const mockGetCartForUser = jest.mocked(getCartForUser);
const mockSetCart = jest.mocked(setCart);

function buildApp(withUid = true): Express {
  const app = express();
  app.use(express.json());
  if (withUid) {
    app.use((req, _res, next) => {
      (req as { uid?: string }).uid = 'user-1';
      next();
    });
  }
  app.post('/api/v1/cart/items', cartController);
  app.get('/api/v1/cart', cartGetController);
  app.put('/api/v1/cart', cartReplaceController);
  app.use(errorHandler);
  return app;
}

describe('cartController GET /api/v1/cart', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockGetCartForUser.mockReset();
  });

  it('answers 200 with the stored cart when a document exists', async () => {
    const cart = {
      items: [
        { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15, qty: 1 },
      ],
      updatedAt: 1755937200000,
    };
    mockGetCartForUser.mockResolvedValue({ cart });

    const res = await request(app).get('/api/v1/cart');

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ cart });
  });

  it('answers 200 with cart:null when the user has no cart', async () => {
    mockGetCartForUser.mockResolvedValue({ cart: null });

    const res = await request(app).get('/api/v1/cart');

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ cart: null });
  });

  it('scopes the read by the authenticated uid', async () => {
    mockGetCartForUser.mockResolvedValue({ cart: null });

    await request(app).get('/api/v1/cart');

    expect(mockGetCartForUser).toHaveBeenCalledTimes(1);
    expect(mockGetCartForUser).toHaveBeenCalledWith('user-1');
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);

    const res = await request(noUidApp).get('/api/v1/cart');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockGetCartForUser).not.toHaveBeenCalled();
  });

  it('lets unexpected failures reach the global handler as 500 INTERNAL', async () => {
    mockGetCartForUser.mockRejectedValue(new Error('firestore down'));

    const res = await request(app).get('/api/v1/cart');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });
});

describe('cartController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockAddItemToCart.mockReset();
    mockSetCart.mockReset();
  });

  it('answers 400 VALIDATION when the body has no itemId', async () => {
    mockAddItemToCart.mockRejectedValue(
      new CartValidationError('itemId is required'),
    );

    const res = await request(app).post('/api/v1/cart/items').send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('answers 200 with the updated cart on success', async () => {
    const cart = {
      items: [
        { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15, qty: 1 },
      ],
      updatedAt: 1755937200000,
    };
    mockAddItemToCart.mockResolvedValue({ cart });

    const res = await request(app)
      .post('/api/v1/cart/items')
      .send({ itemId: 'snacks-samosa' });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ cart });
  });

  it('maps CartValidationError to 400 VALIDATION', async () => {
    mockAddItemToCart.mockRejectedValue(
      new CartValidationError('itemId is required'),
    );

    const res = await request(app)
      .post('/api/v1/cart/items')
      .send({ itemId: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('maps MenuItemNotFoundError to 404 NOT_FOUND', async () => {
    mockAddItemToCart.mockRejectedValue(new MenuItemNotFoundError('missing'));

    const res = await request(app)
      .post('/api/v1/cart/items')
      .send({ itemId: 'ghost' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('maps MenuItemUnavailableError to 409 CONFLICT', async () => {
    mockAddItemToCart.mockRejectedValue(new MenuItemUnavailableError('paused'));

    const res = await request(app)
      .post('/api/v1/cart/items')
      .send({ itemId: 'snacks-samosa' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('lets unexpected failures reach the global handler as 500 INTERNAL', async () => {
    mockAddItemToCart.mockRejectedValue(new Error('firestore down'));

    const res = await request(app)
      .post('/api/v1/cart/items')
      .send({ itemId: 'snacks-samosa' });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);

    const res = await request(noUidApp)
      .post('/api/v1/cart/items')
      .send({ itemId: 'snacks-samosa' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockAddItemToCart).not.toHaveBeenCalled();
  });
});

describe('cartReplaceController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockSetCart.mockReset();
  });

  it('answers 200 with the replaced cart on success', async () => {
    const cart = {
      items: [
        { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15, qty: 3 },
      ],
      updatedAt: 1755937200000,
    };
    mockSetCart.mockResolvedValue({ cart });
    const payload = [{ itemId: 'snacks-samosa', qty: 3 }];

    const res = await request(app).put('/api/v1/cart').send({ items: payload });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ cart });
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);

    const res = await request(noUidApp).put('/api/v1/cart').send({ items: [] });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockSetCart).not.toHaveBeenCalled();
  });

  it('maps CartValidationError to 400 VALIDATION', async () => {
    mockSetCart.mockRejectedValue(
      new CartValidationError('items must be an array'),
    );

    const res = await request(app).put('/api/v1/cart').send({ items: 'nope' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('maps MenuItemNotFoundError to 404 NOT_FOUND', async () => {
    mockSetCart.mockRejectedValue(new MenuItemNotFoundError('missing'));

    const res = await request(app)
      .put('/api/v1/cart')
      .send({ items: [{ itemId: 'ghost', qty: 1 }] });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('maps MenuItemUnavailableError to 409 CONFLICT', async () => {
    mockSetCart.mockRejectedValue(new MenuItemUnavailableError('paused'));

    const res = await request(app)
      .put('/api/v1/cart')
      .send({ items: [{ itemId: 'snacks-samosa', qty: 1 }] });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('lets unexpected failures reach the global handler as 500 INTERNAL', async () => {
    mockSetCart.mockRejectedValue(new Error('firestore down'));

    const res = await request(app)
      .put('/api/v1/cart')
      .send({ items: [{ itemId: 'snacks-samosa', qty: 1 }] });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });
});

describe('cartController single-cart-per-user invariant', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockAddItemToCart.mockReset();
    mockSetCart.mockReset();
  });

  it('scopes the add-item cart by the authenticated uid, never the body', async () => {
    mockAddItemToCart.mockResolvedValue({
      cart: { items: [], updatedAt: 1755937200000 },
    });

    await request(app)
      .post('/api/v1/cart/items')
      .send({ itemId: 'snacks-samosa' });

    expect(mockAddItemToCart).toHaveBeenCalledTimes(1);
    expect(mockAddItemToCart).toHaveBeenCalledWith('user-1', 'snacks-samosa');
  });

  it('scopes a full cart replacement by the authenticated uid', async () => {
    mockSetCart.mockResolvedValue({
      cart: { items: [], updatedAt: 1755937200000 },
    });

    const payload = [{ itemId: 'snacks-samosa', qty: 3 }];
    await request(app).put('/api/v1/cart').send({ items: payload });

    expect(mockSetCart).toHaveBeenCalledTimes(1);
    expect(mockSetCart).toHaveBeenCalledWith('user-1', payload);
  });
});
