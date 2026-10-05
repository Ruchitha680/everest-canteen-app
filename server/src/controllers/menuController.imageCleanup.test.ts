jest.mock('../services/menuImageService', () => ({
  ...jest.requireActual('../services/menuImageService'),
  deleteMenuItemImageByUrl: jest.fn(),
}));

jest.mock('../services/menuService', () => ({
  ...jest.requireActual('../services/menuService'),
  deleteMenuItem: jest.fn(),
  findMenuItem: jest.fn(),
  createMenuItem: jest.fn(),
}));

jest.mock('../utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

import { deleteMenuItemHandler, createMenuItemHandler } from './menuController';
import {
  createMenuItem,
  deleteMenuItem,
  findMenuItem,
} from '../services/menuService';
import { deleteMenuItemImageByUrl } from '../services/menuImageService';
import {
  MenuItemNotFoundError,
  ValidationError,
} from '../services/menuService';
import { denyUnauthorized } from '../utils/httpGuards';

const mockDeleteItem = jest.mocked(deleteMenuItem);
const mockFindItem = jest.mocked(findMenuItem);
const mockCreateItem = jest.mocked(createMenuItem);
const mockDeleteByUrl = jest.mocked(deleteMenuItemImageByUrl);

const ITEM_ID = 'custom-biryani';
const STORAGE_URL =
  'https://firebasestorage.googleapis.com/v0/b/everest.appspot.com/o/menu-items%2Fcustom-biryani.jpg?alt=media';
const BUNDLED_URL = '/images/food/lunch-veg-biryani.jpg';

const ORIGINAL_ENV = process.env.MENU_WRITE_ALLOW_OPEN;

function makeReq(): Parameters<typeof deleteMenuItemHandler>[0] {
  return { params: { id: ITEM_ID }, header: () => undefined } as never;
}

function makeRes(): {
  res: Parameters<typeof deleteMenuItemHandler>[1];
  status: jest.Mock;
  json: jest.Mock;
} {
  const status = jest.fn();
  const json = jest.fn();
  const res = { status, json } as never;
  status.mockReturnValue(res);
  return { res, status, json };
}

const next = jest.fn();

describe('deleteMenuItemHandler image cleanup', () => {
  beforeAll(() => {
    delete process.env.MENU_WRITE_TOKEN;
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
  });

  afterAll(() => {
    process.env.MENU_WRITE_ALLOW_OPEN = ORIGINAL_ENV;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockDeleteItem.mockResolvedValue(undefined);
    mockDeleteByUrl.mockResolvedValue(true);
  });

  it('removes the stored photo when the deleted item had an upload', async () => {
    mockFindItem.mockResolvedValue({
      id: ITEM_ID,
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: '',
      price: 70,
      imageUrl: STORAGE_URL,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
    });
    const { res } = makeRes();

    await deleteMenuItemHandler(makeReq(), res, next);

    expect(mockDeleteItem).toHaveBeenCalledWith(ITEM_ID);
    expect(mockDeleteByUrl).toHaveBeenCalledWith(STORAGE_URL);
  });

  it('hands a bundled seed image to the cleanup, which no-ops for it', async () => {
    mockFindItem.mockResolvedValue({
      id: ITEM_ID,
      categoryId: 'lunch',
      name: 'Aloo Paratha',
      description: '',
      price: 20,
      imageUrl: BUNDLED_URL,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
    });
    const { res } = makeRes();

    await deleteMenuItemHandler(makeReq(), res, next);

    expect(mockDeleteByUrl).toHaveBeenCalledWith(BUNDLED_URL);
  });

  it('passes null when the item had no photo', async () => {
    mockFindItem.mockResolvedValue({
      id: ITEM_ID,
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: '',
      price: 70,
      imageUrl: null,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
    });
    const { res } = makeRes();

    await deleteMenuItemHandler(makeReq(), res, next);

    expect(mockDeleteByUrl).toHaveBeenCalledWith(null);
  });

  it('still reports success when the storage cleanup throws', async () => {
    mockFindItem.mockResolvedValue({
      id: ITEM_ID,
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: '',
      price: 70,
      imageUrl: STORAGE_URL,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
    });
    mockDeleteByUrl.mockRejectedValue(new Error('bucket unreachable'));
    const { res, status, json } = makeRes();

    await expect(
      deleteMenuItemHandler(makeReq(), res, next),
    ).resolves.toBeUndefined();

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ deleted: true });
    expect(next).not.toHaveBeenCalled();
  });

  it('skips cleanup when the item does not exist', async () => {
    mockFindItem.mockResolvedValue(null);
    mockDeleteItem.mockRejectedValue(new MenuItemNotFoundError(ITEM_ID));
    const { res, status, json } = makeRes();

    await deleteMenuItemHandler(makeReq(), res, next);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      error: { code: 'NOT_FOUND', message: `Menu item not found: ${ITEM_ID}` },
    });
    expect(mockDeleteByUrl).not.toHaveBeenCalled();
  });

  it('does not look up an image when the caller lacks chef authority', async () => {
    process.env.MENU_WRITE_TOKEN = 'expected-token';
    process.env.MENU_WRITE_ALLOW_OPEN = '';
    const { res, status } = makeRes();

    await deleteMenuItemHandler(makeReq(), res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(mockFindItem).not.toHaveBeenCalled();
    expect(mockDeleteItem).not.toHaveBeenCalled();

    delete process.env.MENU_WRITE_TOKEN;
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
  });
});

describe('createMenuItemHandler is unaffected by image cleanup', () => {
  beforeAll(() => {
    delete process.env.MENU_WRITE_TOKEN;
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
  });

  afterAll(() => {
    process.env.MENU_WRITE_ALLOW_OPEN = ORIGINAL_ENV;
  });

  it('never touches storage on create', async () => {
    mockCreateItem.mockResolvedValue({
      id: ITEM_ID,
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: '',
      price: 70,
      imageUrl: STORAGE_URL,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
    });
    const { res, status, json } = makeRes();

    await createMenuItemHandler(
      {
        params: {},
        header: () => undefined,
        body: {
          categoryId: 'lunch',
          name: 'Veg Biryani',
          description: '',
          price: 70,
          imageUrl: STORAGE_URL,
        },
      } as never,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalled();
    expect(mockDeleteByUrl).not.toHaveBeenCalled();
  });

  it('keeps the pre-existing denial behaviour', async () => {
    process.env.MENU_WRITE_TOKEN = 'expected-token';
    process.env.MENU_WRITE_ALLOW_OPEN = '';
    const { res, status } = makeRes();

    await createMenuItemHandler(
      { params: {}, header: () => undefined, body: {} } as never,
      res,
      next,
    );

    expect(denyUnauthorized).toBeDefined();
    expect(status).toHaveBeenCalledWith(401);

    delete process.env.MENU_WRITE_TOKEN;
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
  });
});

describe('validation errors still surface from delete', () => {
  beforeAll(() => {
    delete process.env.MENU_WRITE_TOKEN;
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
  });

  afterAll(() => {
    process.env.MENU_WRITE_ALLOW_OPEN = ORIGINAL_ENV;
  });

  it('maps a ValidationError to 400', async () => {
    mockFindItem.mockResolvedValue(null);
    mockDeleteItem.mockRejectedValue(new ValidationError('nope'));
    const { res, status, json } = makeRes();

    await deleteMenuItemHandler(makeReq(), res, next);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      error: { code: 'VALIDATION', message: 'nope' },
    });
  });
});
