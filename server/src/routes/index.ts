import { Router } from 'express';
import { statusHandler } from '../controllers/statusController';
import { registrationStatusHandler } from '../controllers/registrationStatusController';
import { registrationSessionHandler } from '../controllers/registrationSessionController';
import { resendVerificationHandler } from '../controllers/resendVerificationController';
import { registerUserHandler } from '../controllers/usersController';
import { saveUserProfileHandler } from '../controllers/userProfileController';
import { cartController } from '../controllers/cartController';
import { requireAuth } from '../middleware/requireAuth';

export function createRouter(): Router {
  const router = Router();

  router.get('/api/status', statusHandler);
  router.get('/api/v1/auth/registration-status', registrationStatusHandler);
  router.post('/api/v1/auth/registration-session', registrationSessionHandler);
  router.post('/api/v1/auth/resend-verification', resendVerificationHandler);
  router.post('/api/users/register', registerUserHandler);
  router.post('/api/v1/users/profile', saveUserProfileHandler);
  router.post('/api/v1/cart/items', requireAuth, cartController);

  return router;
}
