# Feature Specification: Order Completed Notification

**Feature Branch**: `011-order-completed-notification`

**Created**: 2026-08-28

**Status**: Draft

**Input**: User description: "Notify the user when their order is completed by the chef. When the chef marks an order as completed, only the customer who placed that order should be informed that their order is ready/completed."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - User Receives Order Completed Notification (Priority: P1)

As a customer, after the chef marks my order as done, I receive a notification informing me that my order is ready/completed, so I know when to pick it up.

**Why this priority**: This is the core value proposition — the user needs to know when their order is ready so they can collect it.

**Independent Test**: Chef marks an order as done and verify the owning user receives a notification with the order details.

**Acceptance Scenarios**:

1. **Given** a user has an order with status `Confirmed`, **When** the chef marks the order as done, **Then** the user who placed that order receives an Order Completed notification.
2. **Given** a user receives the completed notification, **When** they view it, **Then** the notification clearly indicates the order has been completed and contains the relevant order information (order ID, item names with quantities, total amount).
3. **Given** an order is marked as done, **When** the notification is sent, **Then** only the user who owns the order receives it (no chef notification for this event, since the chef is the actor).

---

### User Story 2 - No Notification When Status Update Fails (Priority: P1)

As a user, if the order status fails to update to `Done`, I should not receive an Order Completed notification, avoiding confusion.

**Why this priority**: The completion notification must never be sent for an order that did not actually complete.

**Independent Test**: Attempt to mark an order as done and have the status update fail; verify no notification is sent.

**Acceptance Scenarios**:

1. **Given** a chef attempts to mark an order as done, **When** the order status update to `Done` fails, **Then** no Order Completed notification is sent.
2. **Given** an order does not exist, **When** the chef attempts to mark it as done, **Then** the result is `not-found` and no notification is sent.
3. **Given** an order is already done, **When** the chef attempts to mark it as done again, **Then** the result is `conflict` and no duplicate notification is sent.

---

### User Story 3 - Notification Failure Does Not Affect Order Status (Priority: P2)

As a user, if the notification system fails after the order is marked as done, my order status should still be successfully updated to `Done`.

**Why this priority**: Ensures order completion reliability is not dependent on notification infrastructure.

**Independent Test**: Mark an order as done when the notification system is unavailable and verify the order is still `Done`.

**Acceptance Scenarios**:

1. **Given** a chef marks an order as done and the order status is successfully updated, **When** the notification system fails, **Then** the order remains `Done` and is not rolled back.

---

### User Story 4 - No Duplicate Notifications (Priority: P2)

As a user, I should not receive duplicate Order Completed notifications for the same order.

**Why this priority**: Prevents notification spam and maintains a clean user experience.

**Independent Test**: Trigger the completion event multiple times for the same order and verify only one notification is received.

**Acceptance Scenarios**:

1. **Given** an order has been marked as done, **When** the completion event is triggered again for the same order (e.g. duplicate or concurrent request), **Then** the user receives only one notification.

---

### Edge Cases

- When the user is offline, FCM queues the notification and delivers it when the device comes online.
- When the notification channel is unavailable, the system retries up to 3 times with exponential backoff.
- If the order status update succeeds but the notification trigger fails, the order remains `Done` and notification retries are attempted.
- Concurrent duplicate requests to mark the same order done are serialized by the atomic transactional update; only the first successful transition triggers a notification.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST send a notification to the owning user after their order status is successfully updated to `Done` by the chef.
- **FR-002**: The user notification MUST clearly indicate that the order has been completed.
- **FR-003**: The user notification MUST contain: order ID, item names with quantities, total amount.
- **FR-004**: The notification MUST be triggered only after the order status is successfully updated to `Done`.
- **FR-005**: No notification MUST be sent when the order status update to `Done` fails.
- **FR-006**: If notification delivery fails, the system MUST retry up to 3 times with exponential backoff.
- **FR-007**: If all retry attempts fail, the order status MUST NOT be affected or rolled back.
- **FR-008**: The system MUST prevent duplicate notifications for the same order completion.
- **FR-009**: Notifications MUST be delivered via FCM (Firebase Cloud Messaging) for Android and Web platforms.
- **FR-010**: Notifications MUST be sent only to the user who owns the order; no chef notification for the completion event.

### Key Entities

- **Order**: Represents a customer's order with items, quantities, and total. Key attributes: order ID, user ID, items, total amount, status, creation timestamp.
- **Notification**: Represents a message sent to a recipient about an order. Key attributes: notification ID, recipient ID, order ID, notification type, content, delivery status, timestamp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of successfully completed orders trigger a notification to the owning user.
- **SC-002**: 0% of failed order status updates trigger a completed notification.
- **SC-003**: Duplicate notification rate is 0% for the same order completion.
- **SC-004**: Notification delivery does not impact order status update success rate.
- **SC-005**: Users receive the completed notification within a reasonable time after the status update (under 30 seconds in normal conditions).
- **SC-006**: Failed notifications are retried up to 3 times before being marked as failed.

## Assumptions

- Notifications are delivered via FCM (Firebase Cloud Messaging) supporting both Android and Web platforms.
- The existing order status update flow (`Confirmed` → `Done`) is authoritative and reliable; this feature extends it with a completion notification trigger.
- Only the user who owns the order is notified on completion; the chef does not receive a completion notification (the chef is the actor).
- Users have valid notification preferences configured in the system (e.g. registered FCM tokens).
- FCM handles offline delivery by queuing notifications until the device comes online.

## Clarifications

### Session 2026-08-28

- Q: Which recipient(s) receive the completion notification? → A: Only the user who owns the order (`order.uid`). No chef notification for this event.
- Q: What notification delivery channel should be used? → A: FCM (Firebase Cloud Messaging) for Android and Web.
- Q: Should failed notifications be retried? → A: Retry up to 3 times with exponential backoff, without affecting the order status.
- Q: How to handle offline users? → A: Rely on FCM's built-in offline queuing.
- Q: How are duplicate notifications prevented? → A: The atomic transactional status update returns distinct outcomes for the first transition (`updated`) vs. a repeated attempt (`already-done`/`conflict`); a notification is only triggered on the first successful transition.
- Q: What notification content should be included? → A: Order ID, item names with quantities, total amount, and a clear indication the order is completed.
