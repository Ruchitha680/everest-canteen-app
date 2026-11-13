# Feature Specification: Chef Order Accept / Cancel (UI) behind a Refund Feature Flag

**Feature Branch**: `feature/implement-refunds-flag`

**Created**: 2026-09-29

**Status**: Draft

**Input**: User description:

> Add buttons to the chef order screen. When a user places an order, the chef must be able to Accept or Cancel it. Implement this behind a feature flag: when the flag is enabled only these buttons appear; when disabled the screen stays exactly as it is today. The flag is a refund feature flag, not an orders-only flag — when enabled the refund feature is present in the app. The cancel action must display a cancelled badge to the user, and the chef must also see the cancelled order. The API that reports whether the feature flag is on or off must be secured like the other APIs in the app.

## Clarifications

### Session 2026-09-29

- Q: What does the chef's "Accept" button do? → A: Moves the order to a new `Accepted` status (shown to the chef as **Preparing**). The order stays in the kitchen queue and `Mark as Done` becomes available.
- Q: What does "Cancel" do? → A: Moves the order to a new `Cancelled` status. The customer sees a **Cancelled** badge and the order moves to the Cancelled tab; the chef sees it on the Cancelled tab, never in the On going list.
- Q: Do Accept/Cancel replace `Mark as Done`? → A: No. On a Placed order the card shows `[Cancel] [Accept]`. Once Accepted it shows `[Mark as Done]`.
- Q: Where is the feature flag read? → A: Server-side, injected through Infisical. **Not** an `EXPO_PUBLIC_*` build-time variable.
- Q: Is the flag API public? → A: No — it must be secured like the other APIs (`requireAuth`).
- Q: The `Confirmed` badge currently reads "Confirmed" — rename? → A: Yes, it becomes **"Placed"**.
- Q: Which label does an `Accepted` order show to the customer? → A: **"Preparing"** (shared labels on both sides).
- Q: Can a chef cancel an order that is already Accepted/Preparing? → A: No. Cancel is only offered from **Placed**. Once Accepted the card locks to `[Mark as Done]`.
- Q: Does Cancel ask for confirmation? → A: Yes, a confirmation dialog. Accept does not.

## Scope Boundary (UI only)

This increment is **client UI only**. It adds one read-only server endpoint that reports the
flag. It deliberately does **not** add the accept/cancel server routes, the Razorpay refund
call, refund persistence, or notifications — those are a later server increment.

Consequence: with the flag **on**, `Accept` and `Cancel` call the existing
`PATCH /api/v1/orders/:orderId/status`, which today accepts only `{"status":"Done"}` and
rejects anything else with `400 VALIDATION`. The UI therefore renders correctly, but the
action surfaces its failure notice until the server increment lands. The flag defaults to
**off**, so production behaviour is unchanged.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chef Accepts a Placed Order (Priority: P1)

As the chef, when a customer places an order it appears in the incoming-orders list showing
a **Placed** badge. The chef can tap **Accept** to confirm they will prepare it. The order
then shows a **Preparing** badge and the only remaining action is **Mark as Done**.

**Why this priority**: The Accept action is the core of the request.

**Independent Test**: Enable the flag, sign in as the chef, place an order as a customer,
tap Accept on the kitchen card, and verify the badge changes to Preparing and the Accept /
Cancel buttons are replaced by Mark as Done.

**Acceptance Scenarios**:

1. **Given** the flag is enabled and an order shows a **Placed** badge, **When** the chef taps **Accept**, **Then** the card shows a **Preparing** badge and only the `Mark as Done` button remains.
2. **Given** the flag is disabled, **When** the chef views any order, **Then** the card shows exactly the single `Mark as Done` button that exists today.
3. **Given** an order is **Preparing**, **When** the chef views the card, **Then** no Accept or Cancel button is offered.

### User Story 2 - Chef Cancels a Placed Order (Priority: P1)

As the chef, if an order cannot be fulfilled I can tap **Cancel**. Because cancelling is
destructive, a confirmation dialog is shown first. After confirming, the card shows a red
**Cancelled** badge and the order moves to the **Cancelled** tab so the chef retains a record
of what happened without cluttering the On going list.

**Why this priority**: Equally core to the request, and the destructive path needs a guard.

**Independent Test**: Enable the flag, sign in as the chef, tap Cancel on a Placed order,
confirm the dialog, and verify the card shows a red Cancelled badge with no buttons on the
Cancelled tab and no longer appears in On going.

**Acceptance Scenarios**:

1. **Given** the flag is enabled and an order shows **Placed**, **When** the chef taps **Cancel**, **Then** a confirmation dialog is presented.
2. **Given** the confirmation dialog is open, **When** the chef dismisses it, **Then** no request is sent and the order remains Plated.
3. **Given** the dialog is confirmed, **Then** the card shows a red **Cancelled** badge with no action buttons and the order moves to the Cancelled tab.
4. **Given** the dialog is confirmed and the chef is offline or the API fails, **Then** a notice is shown and the order is not silently treated as cancelled.

### User Story 3 - Customer Sees Order Progress (Priority: P2)

As a customer, I can see what is happening to my order. The label reads **Placed** when it
has just been submitted, **Preparing** once the chef accepts it, **Delivered** when it is
done, and **Cancelled** if the chef cancels it. A cancelled order moves to the Cancelled
tab so I can still see it.

**Why this priority**: The shared badge labels change for existing orders, so the customer
must be verified to see consistent wording.

**Independent Test**: Enable the flag, place an order, drive it through accept / done and
cancel from the chef screen, and verify the badge wording on the customer Orders screen at
each step.

**Acceptance Scenarios**:

1. **Given** a newly placed order, **When** the customer opens On going, **Then** the badge reads **Placed** (not "Confirmed").
2. **Given** the chef accepted the order, **Then** the badge reads **Preparing**.
3. **Given** the chef cancelled the order, **Then** the badge reads **Cancelled** and the order is listed in the Cancelled tab, not On going.
4. **Given** the flag is disabled, **Then** the customer sees exactly today's badges and lists.

### User Story 4 - Feature Flag Is Resolved From the Server (Priority: P1)

The app asks the server whether the refund feature is enabled. The request is authenticated
exactly like every other API in the app. The resolved value is cached locally so the app
works offline, and defaults to **off** whenever the value is unknown.

**Why this priority**: Every other story is gated by this one; without a correct
fail-closed default the flag would leak into production.

**Independent Test**: Call the endpoint without credentials and expect 401; with credentials
and `REFUND_FEATURE` set, expect the flag reported; with the client offline and no cache,
verify the refund UI is hidden.

**Acceptance Scenarios**:

1. **Given** a request with no `Authorization` header, **When** the flag endpoint is called, **Then** it responds `401 UNAUTHORIZED`.
2. **Given** an authenticated request and `REFUND_FEATURE` unset, **Then** the response reports the flag as disabled.
3. **Given** an authenticated request and `REFUND_FEATURE=on`, **Then** the response reports the flag as enabled.
4. **Given** the client is offline with no cached value, **Then** the refund UI is hidden.
5. **Given** the flag endpoint response, **Then** it contains only the derived boolean and never the raw environment value.

## Functional Requirements

- **FR-001**: The system MUST resolve a `refundFeature` flag from the server and expose it to the client.
- **FR-002**: The flag endpoint MUST require authentication (`requireAuth`) and reject unauthenticated and invalid-token requests with `401 UNAUTHORIZED`.
- **FR-003**: The flag endpoint MUST be read-only. No enable/disable write endpoint may exist, because Cloud Functions freeze `process.env` at cold start and a runtime write would be a no-op.
- **FR-004**: The flag endpoint MUST return a hard-coded allowlist of derived booleans and MUST NOT reflect `process.env` or expose raw environment values.
- **FR-005**: `REFUND_FEATURE` MUST be configurable through Infisical and MUST be injected into Cloud Functions via `scripts/write-functions-env.mjs`.
- **FR-006**: `REFUND_FEATURE` MUST accept `on`, `true`, `1`, or `yes` (case-insensitive, trimmed) and MUST default to disabled when unset.
- **FR-007**: The client MUST cache the resolved flag locally and MUST default to disabled when the value is unknown or the fetch fails (fail closed).
- **FR-008**: When the flag is disabled, the chef order screen MUST render exactly as it does today, including the single `Mark as Done` button and the existing badge wording for states that exist.
- **FR-009**: When the flag is enabled, a `Confirmed` order MUST show `[Cancel]` and `[Accept]`.
- **FR-010**: When the flag is enabled, an `Accepted` order MUST show only `[Mark as Done]`.
- **FR-011**: When the flag is enabled, a `Cancelled` order MUST show no action buttons.
- **FR-012**: Cancelling MUST be preceded by a confirmation dialog; accepting MUST NOT.
- **FR-013**: Cancelling MUST move the order out of the kitchen On going list; the order MUST appear on the kitchen Cancelled tab.
- **FR-014**: Order badges MUST read Placed (`Confirmed`), Preparing (`Accepted`), Delivered (`Done`) and Cancelled (`Cancelled`), on both the chef and the customer screen.
- **FR-015**: A cancelled order MUST appear only in the customer Cancelled tab.
- **FR-016**: All user-facing strings MUST come from `client/src/constants/strings.json`.
- **FR-017**: The order-summary runtime guard MUST be shared from a single module and MUST accept every member of the extended `OrderStatus` union, so a single unrecognised cached order can never invalidate the whole cached list.
- **FR-018**: Actions MUST expose their in-flight state and MUST ignore repeat taps for the same order.

## Out of Scope

- Razorpay refund **webhooks**. Everything else in this bullet has since shipped
  (server-side accept/cancel routes, order-status transitions, refund
  persistence, Razorpay refund calls, and accept/cancel notifications).
- A runtime toggle endpoint or Firestore-backed flag store.
- Partial refunds or chef-entered refund amounts.

## Acceptance Criteria

1. Flag off ⇒ chef and customer screens are unchanged.
2. Flag on ⇒ Placed orders offer Cancel + Accept; Accepted offers only Mark as Done; Cancelled offers nothing.
3. Cancelling is confirmed by a dialog that can be dismissed without any request.
4. Badges read Placed / Preparing / Delivered / Cancelled on both screens.
5. The flag endpoint 401s without a valid bearer token and never leaks environment values.
6. Client tests, server tests, both typechecks, both lints and both format checks pass.
