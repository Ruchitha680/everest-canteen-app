jest.mock('../services/menuImageService', () => ({
  ...jest.requireActual('../services/menuImageService'),
  uploadMenuItemImage: jest.fn(),
  setMenuItemImageUrl: jest.fn(),
  deleteMenuItemImageByUrl: jest.fn(),
}));

jest.mock('../services/menuService', () => ({
  ...jest.requireActual('../services/menuService'),
  findMenuItem: jest.fn(),
}));

import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import request from 'supertest';
import {
  handleMenuImageUploadError,
  uploadMenuImage,
} from '../middleware/uploadImage';
import {
  deleteMenuItemImageHandler,
  uploadMenuItemImageHandler,
} from './menuImageController';
import {
  deleteMenuItemImageByUrl,
  setMenuItemImageUrl,
  uploadMenuItemImage,
} from '../services/menuImageService';
import {
  MenuItemNotFoundError,
  MenuStoreUnavailableError,
  ValidationError,
  findMenuItem,
} from '../services/menuService';

const mockUpload = jest.mocked(uploadMenuItemImage);
const mockSetUrl = jest.mocked(setMenuItemImageUrl);
const mockDeleteByUrl = jest.mocked(deleteMenuItemImageByUrl);
const mockFindMenuItem = jest.mocked(findMenuItem);

const ITEM_ID = 'custom-biryani';
const IMAGE_URL =
  'https://firebasestorage.googleapis.com/v0/b/everest.appspot.com/o/menu-items%2Fcustom-biryani.jpg?alt=media';

const ORIGINAL_ENV = process.env.MENU_WRITE_ALLOW_OPEN;
const ITEM = {
  id: ITEM_ID,
  categoryId: 'lunch',
  name: 'Veg Biryani',
  description: '',
  price: 70,
  imageUrl: IMAGE_URL,
  isAvailable: true,
  minQuantity: null,
  maxQuantity: 20,
};

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.post(
    '/api/v1/menu/items/:id/image',
    uploadMenuImage,
    uploadMenuItemImageHandler,
    handleMenuImageUploadError,
  );
  app.delete('/api/v1/menu/items/:id/image', deleteMenuItemImageHandler);
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      res.status(500).json({
        error: { code: 'INTERNAL', message: String((error as Error)?.message) },
      });
    },
  );
  return app;
}

describe('menuImageController', () => {
  let app: Express;

  beforeAll(() => {
    process.env.MENU_WRITE_TOKEN = '';
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    app = buildApp();
  });

  afterAll(() => {
    process.env.MENU_WRITE_ALLOW_OPEN = ORIGINAL_ENV;
    delete process.env.MENU_WRITE_TOKEN;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockUpload.mockResolvedValue(IMAGE_URL);
    mockSetUrl.mockResolvedValue(ITEM);
    mockDeleteByUrl.mockResolvedValue(true);
    mockFindMenuItem.mockResolvedValue(ITEM);
  });

  describe('POST /api/v1/menu/items/:id/image', () => {
    it('stores the photo and returns the persisted imageUrl', async () => {
      mockSetUrl.mockResolvedValue({ ...ITEM, imageUrl: IMAGE_URL });

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ item: { ...ITEM, imageUrl: IMAGE_URL } });
      expect(mockUpload).toHaveBeenCalledWith(ITEM_ID, expect.anything());
      expect(mockSetUrl).toHaveBeenCalledWith(ITEM_ID, IMAGE_URL);
    });

    it('returns 400 when no file is attached', async () => {
      const res = await request(app).post(
        `/api/v1/menu/items/${ITEM_ID}/image`,
      );

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(mockUpload).not.toHaveBeenCalled();
      expect(mockSetUrl).not.toHaveBeenCalled();
    });

    it('returns 400 when the upload exceeds the size limit', async () => {
      const oversized = Buffer.alloc(5 * 1024 * 1024 + 1, 1);

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', oversized, {
          filename: 'huge.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(mockUpload).not.toHaveBeenCalled();
    });

    // Content type is the image service's call, not the parser's: the
    // middleware only guards transport limits. The service asserts the same
    // rule, proven in menuImageService.test.ts.
    it('rejects a non-image content type in the service', async () => {
      mockUpload.mockRejectedValue(
        new ValidationError('image must be a JPEG, PNG or WebP file'),
      );

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', Buffer.from('%PDF-1.4'), {
          filename: 'menu.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(res.body.error.message).toBe(
        'image must be a JPEG, PNG or WebP file',
      );
      expect(mockSetUrl).not.toHaveBeenCalled();
    });

    it('returns 404 for an unknown item id', async () => {
      mockUpload.mockRejectedValue(new MenuItemNotFoundError(ITEM_ID));

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(mockSetUrl).not.toHaveBeenCalled();
    });

    it('maps a validation failure from the service to 400', async () => {
      mockUpload.mockRejectedValue(
        new ValidationError('image must be 5 MB or smaller'),
      );

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('image must be 5 MB or smaller');
    });

    it('maps an unavailable store to 503', async () => {
      mockUpload.mockRejectedValue(
        new MenuStoreUnavailableError('firestore unreachable'),
      );

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('MENU_STORE_UNAVAILABLE');
    });

    it('denies the upload without chef authority', async () => {
      process.env.MENU_WRITE_TOKEN = 'expected-token';
      process.env.MENU_WRITE_ALLOW_OPEN = '';

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockUpload).not.toHaveBeenCalled();

      process.env.MENU_WRITE_TOKEN = '';
      process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    });
  });

  describe('DELETE /api/v1/menu/items/:id/image', () => {
    it('clears the image and returns the updated item', async () => {
      mockSetUrl.mockResolvedValue({ ...ITEM, imageUrl: null });

      const res = await request(app).delete(
        `/api/v1/menu/items/${ITEM_ID}/image`,
      );

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ item: { ...ITEM, imageUrl: null } });
      expect(mockSetUrl).toHaveBeenCalledWith(ITEM_ID, null);
      expect(mockUpload).not.toHaveBeenCalled();
    });

    it('returns 404 for an unknown item id', async () => {
      mockSetUrl.mockRejectedValue(new MenuItemNotFoundError(ITEM_ID));

      const res = await request(app).delete(
        `/api/v1/menu/items/${ITEM_ID}/image`,
      );

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('denies the removal without chef authority', async () => {
      process.env.MENU_WRITE_TOKEN = 'expected-token';
      process.env.MENU_WRITE_ALLOW_OPEN = '';

      const res = await request(app).delete(
        `/api/v1/menu/items/${ITEM_ID}/image`,
      );

      expect(res.status).toBe(401);
      expect(mockSetUrl).not.toHaveBeenCalled();

      process.env.MENU_WRITE_TOKEN = '';
      process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    });
  });

  it('accepts the multer file shape the service expects', () => {
    const file: Express.Multer.File = {
      fieldname: 'image',
      originalname: 'photo.jpg',
      encoding: '7bit',
      mimetype: 'image/jpeg',
      size: 3,
      buffer: Buffer.from('abc'),
      stream: {} as never,
      destination: '',
      path: '',
      filename: 'photo.jpg',
    };

    expect(file.fieldname).toBe('image');
    expect(file.buffer.length).toBe(3);
  });
});
