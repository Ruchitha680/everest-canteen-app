import { Router } from 'express';
import { statusHandler } from '../controllers/statusController';
import { registrationStatusHandler } from '../controllers/registrationStatusController';
import { resendVerificationHandler } from '../controllers/resendVerificationController';
import { registerUserHandler } from '../controllers/usersController';

export function createRouter(): Router {
  const router = Router();

  router.get('/api/status', statusHandler);
  router.get('/api/v1/auth/registration-status', registrationStatusHandler);
  router.post('/api/v1/auth/resend-verification', resendVerificationHandler);
  router.post('/api/users/register', registerUserHandler);

  return router;
}
