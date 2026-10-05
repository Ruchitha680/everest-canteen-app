import { Router, type RequestHandler } from 'express';
import { statusHandler } from '../controllers/statusController';
import {
  loginHandler,
  setPasswordHandler,
} from '../controllers/authController';
import { registrationStatusHandler } from '../controllers/registrationStatusController';
import { registrationSessionHandler } from '../controllers/registrationSessionController';
import {
  getUserProfileHandler,
  patchUserProfileHandler,
  saveUserProfileHandler,
  deleteUserProfileHandler,
} from '../controllers/userProfileController';
import { userExistsHandler } from '../controllers/userExistsController';
import { featureFlagsController } from '../controllers/configController';
import {
  cartController,
  cartGetController,
  cartReplaceController,
} from '../controllers/cartController';
import {
  paymentsController,
  paymentsResolveController,
} from '../controllers/paymentsController';
import { razorpayWebhookController } from '../controllers/webhookController';
import {
  kitchenListController,
  kitchenStreamHandler,
  orderCancelController,
  orderStatusUpdateController,
  ordersCreateController,
  ordersListController,
  ordersStreamHandler,
} from '../controllers/ordersController';
import { requireAuth } from '../middleware/requireAuth';
import { requireChef } from '../middleware/requireChef';
import { requireRefundFeature } from '../middleware/requireRefundFeature';
import { safeguardResponse } from '../middleware/safeguardResponse';
import {
  createMenuItemHandler,
  deleteMenuItemHandler,
  listMenuHandler,
  menuItemsStreamHandler,
  seedMenuHandler,
  updateMenuItemHandler,
} from '../controllers/menuController';
import {
  deleteMenuItemImageHandler,
  uploadMenuItemImageHandler,
} from '../controllers/menuImageController';
import {
  handleMenuImageUploadError,
  uploadMenuImage,
} from '../middleware/uploadImage';
import {
  createCategoryHandler,
  deleteCategoryHandler,
  listCategoriesHandler,
  menuCategoriesStreamHandler,
} from '../controllers/menuCategoryController';
import {
  getCanteenStatusHandler,
  putCanteenStatusHandler,
  canteenStatusStreamHandler,
} from '../controllers/canteenStatusController';
import {
  resolveNamesController,
  ticketsCleanupController,
  ticketsCreateController,
  ticketsDeleteController,
  ticketsGetController,
  ticketsListController,
  ticketsResolveController,
  ticketsStreamHandler,
  ticketsUpdateController,
} from '../controllers/ticketsController';
import {
  registerFCMTokenHandler,
  removeFCMTokenHandler,
  setNotificationsEnabledHandler,
} from '../controllers/fcmTokenController';
import {
  checkSessionHandler,
  invalidateSessionHandler,
  logoutSessionHandler,
  sessionStatusHandler,
  heartbeatHandler,
  updateSessionFcmTokenHandler,
} from '../controllers/sessionController';

export function createRouter(): Router {
  const router = Router();

  router.use(safeguardResponse);

  const noIdentityCache: RequestHandler = (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  };

  router.use('/api/v1/auth/registration-status', noIdentityCache);
  router.use('/api/v1/auth/registration-session', noIdentityCache);

  router.get('/api/status', statusHandler);
  router.get('/api/v1/auth/registration-status', registrationStatusHandler);
  router.post('/api/v1/auth/registration-session', registrationSessionHandler);
  router.post('/api/v1/auth/login', loginHandler);
  router.post('/api/v1/auth/password', requireAuth, setPasswordHandler);
  router.get('/api/v1/users/profile', requireAuth, getUserProfileHandler);
  router.post('/api/v1/users/profile', requireAuth, saveUserProfileHandler);
  router.patch('/api/v1/users/profile', requireAuth, patchUserProfileHandler);
  router.delete('/api/v1/users/profile', requireAuth, deleteUserProfileHandler);

  router.get('/api/v1/users/exists', userExistsHandler);

  router.post('/api/v1/cart/items', requireAuth, cartController);
  router.get('/api/v1/cart', requireAuth, cartGetController);
  router.put('/api/v1/cart', requireAuth, cartReplaceController);

  router.post('/api/v1/payments/order', requireAuth, paymentsController);
  router.post(
    '/api/v1/payments/resolve',
    requireAuth,
    paymentsResolveController,
  );
  router.post('/api/v1/webhooks/razorpay', razorpayWebhookController);

  router.post('/api/v1/orders', requireAuth, ordersCreateController);
  router.get('/api/v1/orders', requireAuth, ordersListController);

  router.get('/api/v1/config/features', requireAuth, featureFlagsController);

  router.get(
    '/api/v1/kitchen/orders',
    requireAuth,
    requireChef,
    kitchenListController,
  );

  router.patch(
    '/api/v1/orders/:orderId/status',
    requireAuth,
    requireChef,
    orderStatusUpdateController,
  );

  router.post(
    '/api/v1/orders/:orderId/cancel',
    requireAuth,
    requireRefundFeature,
    orderCancelController,
  );

  router.get('/api/v1/menu/items', listMenuHandler);
  router.get('/api/v1/menu/items/stream', menuItemsStreamHandler);

  router.post(
    '/api/v1/menu/items',
    requireAuth,
    requireChef,
    createMenuItemHandler,
  );
  router.patch(
    '/api/v1/menu/items/:id',
    requireAuth,
    requireChef,
    updateMenuItemHandler,
  );
  router.delete(
    '/api/v1/menu/items/:id',
    requireAuth,
    requireChef,
    deleteMenuItemHandler,
  );
  // Declared after `/items/:id` so the literal `image` segment is never
  // mistaken for an item id. The upload chain is multipart rather than JSON,
  // and its terminator shapes a malformed body as 400 instead of letting it
  // fall through to the global 500 handler.
  router.post(
    '/api/v1/menu/items/:id/image',
    requireAuth,
    requireChef,
    uploadMenuImage,
    uploadMenuItemImageHandler,
    handleMenuImageUploadError,
  );
  router.delete(
    '/api/v1/menu/items/:id/image',
    requireAuth,
    requireChef,
    deleteMenuItemImageHandler,
  );
  router.post('/api/v1/menu/seed', requireAuth, requireChef, seedMenuHandler);

  router.get('/api/v1/menu/categories', listCategoriesHandler);
  router.get('/api/v1/menu/categories/stream', menuCategoriesStreamHandler);
  router.post(
    '/api/v1/menu/categories',
    requireAuth,
    requireChef,
    createCategoryHandler,
  );
  router.delete(
    '/api/v1/menu/categories/:id',
    requireAuth,
    requireChef,
    deleteCategoryHandler,
  );

  router.get('/api/v1/canteen/status', getCanteenStatusHandler);
  router.put(
    '/api/v1/canteen/status',
    requireAuth,
    requireChef,
    putCanteenStatusHandler,
  );
  router.get('/api/v1/canteen/status/stream', canteenStatusStreamHandler);

  router.get('/api/v1/orders/stream', requireAuth, ordersStreamHandler);
  router.get(
    '/api/v1/kitchen/orders/stream',
    requireAuth,
    requireChef,
    kitchenStreamHandler,
  );

  router.get('/api/v1/tickets', requireAuth, ticketsListController);
  router.get('/api/v1/tickets/stream', requireAuth, ticketsStreamHandler);
  router.post('/api/v1/tickets', requireAuth, ticketsCreateController);
  router.get('/api/v1/tickets/:ticketId', requireAuth, ticketsGetController);
  router.patch(
    '/api/v1/tickets/:ticketId',
    requireAuth,
    ticketsUpdateController,
  );
  router.delete(
    '/api/v1/tickets/:ticketId',
    requireAuth,
    ticketsDeleteController,
  );
  router.post(
    '/api/v1/tickets/:ticketId/resolve',
    requireAuth,
    ticketsResolveController,
  );
  router.post(
    '/api/v1/tickets/cleanup',
    requireAuth,
    requireChef,
    ticketsCleanupController,
  );
  router.post(
    '/api/v1/users/resolve-names',
    requireAuth,
    resolveNamesController,
  );

  router.patch(
    '/api/v1/users/notification-preference',
    requireAuth,
    setNotificationsEnabledHandler,
  );

  router.post('/api/v1/users/fcm-token', requireAuth, registerFCMTokenHandler);
  router.delete('/api/v1/users/fcm-token', requireAuth, removeFCMTokenHandler);

  router.post('/api/v1/sessions/check', requireAuth, checkSessionHandler);
  router.post(
    '/api/v1/sessions/invalidate',
    requireAuth,
    invalidateSessionHandler,
  );
  router.post('/api/v1/sessions/logout', requireAuth, logoutSessionHandler);
  router.get('/api/v1/sessions/status', requireAuth, sessionStatusHandler);
  router.post('/api/v1/sessions/heartbeat', requireAuth, heartbeatHandler);
  router.post(
    '/api/v1/sessions/fcm-token',
    requireAuth,
    updateSessionFcmTokenHandler,
  );

  return router;
}
