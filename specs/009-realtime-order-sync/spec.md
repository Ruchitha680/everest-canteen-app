# Feature Specification: Real-Time Order Sync Between Customer and Chef

**Feature Branch**: `009-realtime-order-sync`

**Created**: 2026-08-24

**Status**: Draft

**Input**: User description: "When a user places an order successfully it automatically appears on the chef screen; chef-only 'Mark as Done' button completes the order and reflects back to the respective customer."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chef Sees New Paid Orders Automatically (Priority: P1)

A chef opens the kitchen screen and sees all currently pending orders. When a customer completes payment for a new order anywhere in the canteen, that order appears on the chef's screen within seconds — without refreshing, reopening, or pulling to reload. Each queue entry shows the order reference, items with quantities, total amount, time placed, and who placed it. Pending orders are listed oldest-first so the kitchen works in fair order.

**Why this priority**: Without visibility of incoming orders the kitchen cannot operate; every other capability depends on this.

**Independent Test**: Place a paid order as a customer and observe the chef screen update on its own within a few seconds; fully valuable even if completion marking did not exist yet.

**Acceptance Scenarios**:

1. **Given** the chef screen is open showing the queue, **When** a customer completes payment successfully, **Then** the new order appears in the queue within 5 seconds with correct items, amount, time, and customer reference.
2. **Given** the chef app was closed while an order was placed, **When** the chef opens the kitchen screen, **Then** all pending orders including that one are shown exactly once (no duplicates, none missing).
3. **Given** twenty customers place orders in quick succession, **When** the chef views the queue, **Then** all twenty appear in chronological oldest-first order with none lost or duplicated.

---

### User Story 2 - Chef Marks an Order as Done (Priority: P1)

Every pending order card on the chef's screen shows a "Mark as Done" button that exists ONLY on the chef screen — customers never see any such control. Tapping it completes that specific order. The button shows activity while processing and cannot be double-submitted. If the completion fails to reach the server (e.g., network drop), the order visibly returns to pending and the chef is told to try again; nothing is half-completed.

**Why this priority**: This is the chef's primary action; the whole workflow exists so the kitchen can close out finished orders.

**Independent Test**: With at least one pending order visible, tap its Mark as Done button and verify the order leaves the pending queue; repeated attempts and interrupted-network attempts behave safely.

**Acceptance Scenarios**:

1. **Given** a pending order in the chef queue, **When** the chef taps "Mark as Done", **Then** the order is removed from the pending queue and recorded as completed.
2. **Given** the network is unavailable when the chef taps the button, **When** the request fails, **Then** the order stays pending in the UI, an error notice is shown, and a later retry succeeds.
3. **Given** two completion requests for the same order race (double-tap or two tabs), **When** both reach the server, **Then** the order ends up completed exactly once and the losing attempt reports a conflict without corrupting data.
4. **Given** a signed-in customer attempts the completion action directly, **When** the request reaches the server, **Then** it is rejected and the order status is unchanged.

---

### User Story 3 - Customer Sees Completion Automatically (Priority: P2)

After the chef marks a customer's order as done, that customer's Orders screen updates on its own: the order's badge changes from its pending label to its completed label, and the order moves from the ongoing list to the delivered list — no refresh required. If the customer was offline at the moment of completion, they see the completed state the next time their app reconnects.

**Why this priority**: Completes the feedback loop and removes "has my order finished?" guesswork, but the kitchen can operate fully without it.

**Independent Test**: As a customer with one ongoing order, have the chef complete it, then observe the customer's screen transition it to delivered without any manual refresh.

**Acceptance Scenarios**:

1. **Given** a customer viewing their ongoing order, **When** the chef marks that order done, **Then** the customer's screen shows the completed badge and the order moves to the delivered list within 5 seconds, without refresh.
2. **Given** the customer's device was offline when the order was completed, **When** connectivity returns and the Orders screen loads, **Then** the order appears under delivered (never reverting to pending afterward).
3. **Given** the same customer has the Orders screen open in two browser tabs, **When** the order is completed, **Then** both tabs show the completed state.

---

### Edge Cases

- What happens when an order is placed while the chef device is asleep or the app is backgrounded? → It appears on the next wake-up/poll cycle without duplication.
- What happens to orders that existed BEFORE this feature ships (all created as pending)? → They remain valid pending orders the chef can complete normally; nothing crashes and the queue is never stuck.
- What happens when the canteen is paused with orders still pending? → Existing pending orders stay visible and completable (pausing affects new sales only).
- What happens when the chef's session expires mid-action? → A clear sign-in-required message consistent with the app's existing expired-session handling; no silent failure.
- What happens when the chef queue is empty? → A friendly empty-state message.
- What happens when two customers' orders share the identical timestamp? → Deterministic ordering (stable tiebreaker) so the queue order never flips between refreshes.
- What happens when a completion succeeds but the confirmation response is lost? → Both chef and customer views eventually converge to completed; the system never shows a completed order as pending again.
- What about notifications or sounds on new orders? → Explicitly out of scope for v1 (visual update only).

## Requirements *(mandatory)*

### Functional Requirements

**Order Visibility (Chef)**

- **FR-001**: System MUST display every newly paid order on the chef's kitchen screen automatically within 5 seconds, without manual refresh.
- **FR-002**: The kitchen queue MUST show, per order: order reference, items with quantities, total amount, elapsed/placed time, and the ordering customer's identifier.
- **FR-003**: The kitchen queue MUST list pending orders oldest-first with a deterministic tiebreaker.
- **FR-004**: The kitchen screen MUST NOT offer menu-editing or cart actions; it is exclusively for order fulfilment.

**Order Completion (Chef-only)**

- **FR-005**: Only the chef interface MUST render the "Mark as Done" control; customer interfaces MUST NOT contain any order-completion control.
- **FR-006**: Tapping "Mark as Done" MUST change exactly that one order from pending to completed; other orders are unaffected.
- **FR-007**: Queue access and completion MUST be enforced by the server: it MUST verify the caller's authenticated sign-in email matches the configured chef email before serving the pending queue or accepting a completion; any other caller MUST be rejected and the order left unchanged.
- **FR-008**: Completing an already-completed order MUST be safely ignored / reported as a conflict, never applied twice.
- **FR-009**: A failed completion MUST leave the order pending and inform the chef, with retry available.

**Customer Reflection**

- **FR-010**: The ordering customer MUST see their order's status change to completed automatically within 5 seconds of the chef's action, without refresh.
- **FR-011**: Completed orders MUST move from the ongoing list to the delivered list, replacing the current placeholder empty state.
- **FR-012**: Order badges MUST display the true status of each order rather than a fixed label.

**Consistency & Reliability**

- **FR-013**: The system MUST guarantee zero lost or duplicated orders across concurrent placements and across reconnects.
- **FR-014**: Any out-of-date view (stale cache, offline device, second tab) MUST converge to the authoritative status once updated, and a completed order MUST never revert to pending in any view.

### Key Entities *(include if feature involves data)*

- **Order**: A paid food order. Attributes: unique order reference, ordering customer, line items (name, quantity, unit price), total amount, creation time, and status limited to exactly two values: Pending ("Confirmed") and Completed ("Done"). Created by the existing payment-success flow; the only permitted status change is Confirmed → Done.
- **Kitchen Queue**: A derived view of all Confirmed orders, oldest-first; not separately stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A successfully paid order is visible on the chef screen within 5 seconds of payment success, with no manual refresh, on both supported platforms.
- **SC-002**: A customer sees their order marked complete within 5 seconds of the chef's action, with no manual refresh.
- **SC-003**: Unauthorized (non-chef) attempts to view the kitchen queue or complete orders are rejected 100% of the time in automated tests.
- **SC-004**: 20 rapid sequential test orders produce exactly 20 queue entries — zero lost, zero duplicated — across reconnects.
- **SC-005**: Interrupted completions always leave the order pending with a visible error, verified in automated tests.

## Assumptions

- Exactly two statuses exist (per product decision): "Confirmed" (pending) and "Done" (completed); no intermediate stages such as "Preparing".
- Push notifications, sounds, and vibration alerts are out of scope for v1.
- Orders created before this feature (status "Confirmed") are treated as normal pending orders and can be completed by the chef; no data migration.
- Pausing canteen service blocks new sales (existing behavior) but does not hide or lock existing pending orders.
- The chef email used for chef sign-in today is reused as the single source of truth for server-side chef verification (Q1 decision: email allowlist).
- The app's existing live-update delivery mechanism (already proven for menu and canteen-status sync, with periodic-refresh fallback where live updates aren't supported) will be reused for orders.
- Requires extending the existing order records with the new "Done" status and adding chef-verified access paths; existing payment/order-creation behavior remains unchanged.
