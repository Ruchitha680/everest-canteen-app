import { Router } from 'express';
import { statusHandler } from '../controllers/statusController';
import {
  loginHandler,
  setPasswordHandler,
} from '../controllers/authController';
import { registrationStatusHandler } from '../controllers/registrationStatusController';
import { registrationSessionHandler } from '../controllers/registrationSessionController';
import { passwordResetInvalidateHandler } from '../controllers/passwordResetController';
import {
  getUserProfileHandler,
  patchUserProfileHandler,
  saveUserProfileHandler,
  deleteUserProfileHandler,
} from '../controllers/userProfileController';
import { userExistsHandler } from '../controllers/userExistsController';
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
  orderStatusUpdateController,
  ordersCreateController,
  ordersListController,
  ordersStreamHandler,
} from '../controllers/ordersController';
import { requireAuth } from '../middleware/requireAuth';
import { requireChef } from '../middleware/requireChef';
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
import {
  isRateLimitExemptPath,
  isStrictTierPath,
  rateLimit,
} from '../middleware/rateLimit';

export function createRouter(): Router {
  const router = Router();

  // Data-leak guard for every API registered below: strips internal/sensitive
  // fields from every `res.json` payload before it leaves the server.
  router.use(safeguardResponse);

  router.use(
    rateLimit('standard', {
      skip: (req) =>
        isRateLimitExemptPath(req.path) || isStrictTierPath(req.path),
    }),
  );
  for (const prefix of [
    '/api/v1/auth/registration-status',
    '/api/v1/auth/registration-session',
    '/api/v1/auth/password-reset-invalidate',
    '/api/v1/auth/login',
    '/api/v1/users/exists',
  ]) {
    router.use(prefix, rateLimit('strict'));
  }
  router.get('/api/status', statusHandler);
  router.get('/api/v1/auth/registration-status', registrationStatusHandler);
  router.post('/api/v1/auth/registration-session', registrationSessionHandler);
  router.post(
    '/api/v1/auth/password-reset-invalidate',
    passwordResetInvalidateHandler,
  );
  router.post('/api/v1/auth/login', loginHandler);
  router.post('/api/v1/auth/password', requireAuth, setPasswordHandler);
  // Profile reads/writes are self-scoped: the handlers derive the identity
  // from the verified ID token (requireAuth) and ignore any uid/email in the
  // request, so no caller can read or modify another member's account.
  router.get('/api/v1/users/profile', requireAuth, getUserProfileHandler);
  router.post('/api/v1/users/profile', requireAuth, saveUserProfileHandler);
  router.patch('/api/v1/users/profile', requireAuth, patchUserProfileHandler);
  router.delete('/api/v1/users/profile', requireAuth, deleteUserProfileHandler);
  // Pre-auth registration gate: answers only `{ exists: boolean }` and is
  // deliberately public so the sign-in/registration flow can run before the
  // caller has a Firebase session.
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

  router.get('/api/v1/menu/items', listMenuHandler);
  router.get('/api/v1/menu/items/stream', menuItemsStreamHandler);
  // Menu writes are chef-scoped just like kitchen/orders and canteen status:
  // a verified Firebase ID token whose email matches CHEF_EMAIL (requireAuth +
  // requireChef). The controllers additionally require the x-menu-write-token
  // header guard as a second authorization layer.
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

  // Ticket routes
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

  router.post(
    '/api/v1/users/notification-token',
    requireAuth,
    registerFCMTokenHandler,
  );
  router.delete(
    '/api/v1/users/notification-token',
    requireAuth,
    removeFCMTokenHandler,
  );
  router.patch(
    '/api/v1/users/notification-preference',
    requireAuth,
    setNotificationsEnabledHandler,
  );

  // Deprecated alias: the old FCM-only route. Kept so clients that still call
  // `/api/v1/users/fcm-token` keep registering; the unified handler stores
  // these as `kind: 'web'` records in the same per-user token list. Both names
  // land in the same controller and share the same token store as the order
  // notification flow.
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
