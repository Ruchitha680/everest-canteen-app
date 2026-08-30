# HTTP API Contract: 011-order-cleanup

No new HTTP API endpoints are introduced by this feature. The cleanup runs as
a Firebase Cloud Scheduler function, not an API endpoint.

## Unchanged endpoints

All existing endpoints remain unchanged:

| Endpoint | Change |
|----------|--------|
| `POST /api/v1/orders` | None |
| `GET /api/v1/orders` | None — responses may now have fewer Done orders after cleanup |
| `GET /api/v1/kitchen/orders` | None — responses may now have fewer Done orders after cleanup |
| `PATCH /api/v1/orders/:orderId/status` | None |
| `POST /api/v1/payments/order` | None |

## Scheduled function (not an API endpoint)

The cleanup function is exported as `scheduledCleanup` from `server/src/functions.ts`
and triggered by Firebase Cloud Scheduler. It does not accept HTTP requests.

Configuration:
- Schedule: `30 16 * * *` (UTC) = 10:00 PM IST daily
- Timezone: `Asia/Kolkata`
- Function type: `onSchedule` from `firebase-functions/v2/scheduler`
