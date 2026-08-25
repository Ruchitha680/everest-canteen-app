# Feature Specification: Scheduled Completed Order Cleanup

**Feature Branch**: `011-order-cleanup`

**Created**: 2026-08-25

**Status**: Draft

**Input**: User description: "Automatically remove orders with Completed/Delivered status from the active order data at 10:00 PM IST for both User and Chef."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Completed Orders Auto-Removed at 10 PM (Priority: P1)

At 10:00 PM IST every day, a server-side scheduled function runs and permanently deletes all orders with status `'Done'` from the Firestore `orders` collection. This applies to both the User's "Delivered" tab and the Chef's "Delivered" tab. The existing client-side Firestore `onSnapshot` subscriptions automatically reflect the deletions — no client code changes are required. Ongoing (Confirmed) orders are never touched.

**Why this priority**: This is the entire feature; there is no secondary story.

**Independent Test**: Create several Done orders, wait for or manually trigger the 10 PM cleanup, verify they are deleted from Firestore and disappear from both User and Chef delivered views.

**Acceptance Scenarios**:

1. **Given** multiple orders with status `'Done'` exist in Firestore, **When** 10:00 PM IST arrives and the scheduled function runs, **Then** all `'Done'` orders are permanently deleted from the `orders` collection.
2. **Given** orders with status `'Confirmed'` exist in Firestore, **When** the cleanup function runs at 10:00 PM IST, **Then** all `'Confirmed'` orders remain untouched.
3. **Given** no `'Done'` orders exist, **When** the cleanup function runs, **Then** the function completes successfully with zero deletions and no errors.
4. **Given** the cleanup function fails (e.g., Firestore unavailable), **When** the error is caught, **Then** no orders are incorrectly deleted and the error is logged.

---

### Edge Cases

- What happens if the function runs twice (e.g., retry)? → Deleting already-deleted documents is a no-op; no error.
- What happens if a user is actively viewing the Delivered tab when cleanup runs? → The Firestore onSnapshot fires and the order disappears from the UI automatically.
- What happens if a chef marks an order Done at 9:59 PM? → That order is deleted at 10:00 PM (1-minute lifetime in delivered tab).
- What happens if the function takes longer than expected? → Firestore batch deletes with limits ensure each execution completes within the Cloud Functions timeout.
- What happens if there are more Done orders than can be deleted in one execution? → The function paginates and processes in batches.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST run a scheduled server-side function daily at 10:00 PM IST (16:30 UTC).
- **FR-002**: The function MUST query all orders with `status == 'Done'` in the Firestore `orders` collection.
- **FR-003**: The function MUST permanently delete each matched order document from Firestore.
- **FR-004**: The function MUST NOT delete or modify any order with `status == 'Confirmed'`.
- **FR-005**: The function MUST handle zero matching documents gracefully (no error, clean exit).
- **FR-006**: The function MUST handle partial failures gracefully — log errors but continue processing remaining documents.
- **FR-007**: The function MUST be triggered automatically by Firebase Cloud Scheduler with no manual intervention.
- **FR-008**: Client-side Firestore `onSnapshot` subscriptions MUST automatically reflect deletions without any client code changes.
- **FR-009**: The function MUST use batched deletes to stay within Firestore and Cloud Functions execution limits.

### Key Entities

- **Order**: Existing Firestore document in `orders` collection. Attributes: `orderId`, `uid`, `status` (`'Confirmed'` | `'Done'`), `createdAt`, `items`, `amountPaise`, `currency`. Cleanup targets documents where `status == 'Done'`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 10:00 PM IST, 100% of Done orders are deleted from Firestore within 60 seconds.
- **SC-002**: Zero Confirmed orders are affected by the cleanup function.
- **SC-003**: The cleanup function completes successfully even when zero Done orders exist.
- **SC-004**: Client-side User and Chef delivered views update automatically within 5 seconds of cleanup.
- **SC-005**: The function runs daily without manual triggering or intervention.

## Assumptions

- Firebase Cloud Functions v2 with `onSchedule` trigger is available and configured in the project.
- The `firebase.json` and `server/src/functions.ts` entry point will be extended to export the new scheduled function.
- Firestore batch operations support up to 500 operations per batch (standard Firestore limit).
- The server's existing Firebase Admin SDK initialization is reused for the cleanup function.
- IST is the application's primary timezone (app serves an Indian canteen).
- No historical order data retention is required; hard delete is acceptable.
