import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import request from 'supertest';
import {
  getCanteenStatusHandler,
  putCanteenStatusHandler,
} from './canteenStatusController';
import {
  getCanteenStatus,
  setCanteenStatus,
} from '../services/canteenStatusService';

jest.mock('../services/canteenStatusService', () => ({
  ...jest.requireActual('../services/canteenStatusService'),
  getCanteenStatus: jest.fn(),
  setCanteenStatus: jest.fn(),
}));

const mockGetCanteenStatus = jest.mocked(getCanteenStatus);
const mockSetCanteenStatus = jest.mocked(setCanteenStatus);

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.get('/status', getCanteenStatusHandler);
  app.put('/status', putCanteenStatusHandler);
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: { code: 'INTERNAL', message: String((err as Error).message) },
    });
  });
  return app;
}

describe('canteenStatusController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockGetCanteenStatus.mockReset();
    mockSetCanteenStatus.mockReset();
  });

  describe('getCanteenStatusHandler', () => {
    it('returns the current status', async () => {
      mockGetCanteenStatus.mockResolvedValue('open');

      const res = await request(app).get('/status');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ status: 'open' });
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockGetCanteenStatus.mockRejectedValue(new Error('boom'));

      const res = await request(app).get('/status');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('putCanteenStatusHandler', () => {
    it('validates and persists a new status', async () => {
      mockSetCanteenStatus.mockResolvedValue('paused');

      const res = await request(app).put('/status').send({ status: 'paused' });

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ status: 'paused' });
      expect(mockSetCanteenStatus).toHaveBeenCalledWith('paused');
    });

    it('rejects an invalid status with 400 without touching the service', async () => {
      const res = await request(app).put('/status').send({ status: 'closed' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(mockSetCanteenStatus).not.toHaveBeenCalled();
    });

    it('rejects a missing body with 400', async () => {
      const res = await request(app).put('/status');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(mockSetCanteenStatus).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockSetCanteenStatus.mockRejectedValue(new Error('boom'));

      const res = await request(app).put('/status').send({ status: 'open' });

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });
});
