import { Router } from 'express';
import { statusHandler } from '../controllers/statusController';

export function createRouter(): Router {
  const router = Router();

  router.get('/api/status', statusHandler);

  return router;
}
