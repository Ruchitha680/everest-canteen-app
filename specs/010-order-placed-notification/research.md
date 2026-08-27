# Research: Order Placed Notification

**Feature**: 010-order-placed-notification
**Date**: 2026-08-25

## Research Questions

### 1. FCM Integration with Expo (Android + Web)

**Decision**: Use `expo-notifications` for client-side FCM token registration and `firebase-admin` messaging for server-side notification delivery.

**Rationale**:
- `expo-notifications` is already installed (`~57.0.14`) in the client
- `firebase-admin` is already installed (`12.7.0`) in the server
- Expo provides a unified API for both Android and Web push notifications
- FCM tokens can be obtained via `expo-notifications` `getDevicePushTokenAsync()` or `getExpoPushTokenAsync()`

**Implementation Approach**:
- Client requests notification permission using `expo-notifications`
- Client obtains FCM token via `getDevicePushTokenAsync()` (returns raw FCM token for Android/Web)
- Client sends FCM token to server to store in user profile
- Server uses `firebase-admin` `messaging().sendEach()` to deliver notifications

**Alternatives Considered**:
- Expo Push Notifications (Expo's managed service): Rejected because the project uses Firebase directly and adding Expo's push service adds unnecessary dependency
- OneSignal/Firebase Console: Rejected because it requires external service integration

### 2. FCM Token Storage and Management

**Decision**: Store FCM tokens in the user's Firestore profile document (`users/{uid}`).

**Rationale**:
- The profile already exists and contains user preferences
- Adding a `fcmTokens` field (array or map) keeps token management centralized
- Allows multiple devices per user (each device registers its own token)
- Server can look up tokens when sending notifications

**Implementation Approach**:
- Add `fcmTokens` field to user profile document (array of token strings)
- Client registers token on app launch and when token refreshes
- Server retrieves tokens from user profile when sending notifications
- Token cleanup: remove stale tokens when delivery fails (FCM returns `messaging/registration-token-not-registered`)

**Alternatives Considered**:
- Separate `deviceTokens` collection: Rejected because it adds unnecessary complexity for a single-chef application
- In-memory token cache: Rejected because tokens would be lost on server restart

### 3. Notification Sending Pattern

**Decision**: Use Firebase Admin SDK `messaging().sendEach()` for batch notification delivery.

**Rationale**:
- `sendEach()` supports sending to multiple tokens in a single API call (up to 500 tokens)
- Ideal for notifying both user and chef simultaneously
- Supports both Android and Web notification formats
- Returns per-message results for retry logic

**Implementation Approach**:
- After order creation, collect user's FCM token and chef's FCM token
- Build notification payloads (different content for user vs chef)
- Send via `messaging().sendEach()` with both tokens
- Process results: retry failed messages up to 3 times with exponential backoff

**Alternatives Considered**:
- `sendEachForMulticast()`: Similar to `sendEach()` but designed for same message to multiple tokens; rejected because user and chef notifications have different content
- Topic-based messaging: Rejected because there's only one chef and topics add unnecessary complexity

### 4. Retry with Exponential Backoff

**Decision**: Implement retry logic with exponential backoff (1s, 2s, 4s) for failed notification deliveries.

**Rationale**:
- FCM may fail temporarily due to network issues or rate limiting
- Exponential backoff prevents overwhelming the service
- 3 retries is sufficient for transient failures
- Permanent failures (invalid tokens) should not be retried

**Implementation Approach**:
- Wrap notification sending in a retry function
- Check FCM response for each message: retry on `messaging/unavailable`, `messaging/internal-error`, `messaging/sender-id-mismatch`
- Do NOT retry on `messaging/registration-token-not-registered` (permanent failure)
- Exponential backoff: 1000ms, 2000ms, 4000ms between retries
- After 3 failed retries, log the failure and continue (order is not affected)

**Alternatives Considered**:
- No retry: Rejected because transient failures would lose notifications
- Fixed interval retry: Rejected because exponential backoff is more efficient
- Unlimited retry: Rejected because it could cause indefinite processing

### 5. Notification Content Structure

**Decision**: Define notification payloads with order ID, items, quantities, total, and username (for chef).

**Rationale**:
- Aligns with spec requirements (FR-003, FR-004)
- Provides enough information for immediate action without requiring lookup
- Chef needs username to identify the customer

**Implementation Approach**:
- User notification: `{ title: "Order Confirmed", body: "Order #ORD-XXXX placed successfully", data: { orderId, items, total } }`
- Chef notification: `{ title: "New Order", body: "Order #ORD-XXXX from {username}", data: { orderId, items, total, username } }`
- Use FCM `notification` field for display and `data` field for app handling

**Alternatives Considered**:
- Minimal payload (order ID only): Rejected because it requires additional lookup
- Full order details: Rejected because it would make notifications too verbose

### 6. Notification Trigger Integration Point

**Decision**: Trigger notifications after successful order creation in `orderService.confirmPaymentAndCreateOrder()`.

**Rationale**:
- Order creation is the single point where we know the order succeeded
- Notification must not affect order creation (spec FR-008)
- Server-side trigger ensures notifications are sent even if client disconnects

**Implementation Approach**:
- After `orderModel.createOrder()` succeeds, call `notificationService.sendOrderPlacedNotification(order, user)`
- Notification sending is fire-and-forget with retry (errors are caught and logged)
- Use try-catch to ensure notification failures don't propagate to order creation response

**Alternatives Considered**:
- Client-side trigger: Rejected because client might disconnect before notifications are sent
- Cloud Function trigger: Rejected because it adds deployment complexity; can be added later if needed
- Firestore trigger: Rejected because it's over-engineered for this use case
