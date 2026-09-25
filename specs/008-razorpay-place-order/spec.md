# Feature Specification: Razorpay Checkout & Place Order

**Feature Branch**: `008-razorpay-place-order`

**Created**: 2026-08-24

**Status**: Draft

**Input**: User description: "Add a Total summary section and Place Order button to the Cart screen, then let users with a valid cart pay through Razorpay. Successful payments confirm an order (ORD-####) that appears under Active Orders; cancelled, failed, or invalid payments must never confirm an order. Reuse Cart Summary, Button, and existing theme configuration; support Light and Dark themes; use ₹ currency."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review cart total and start checkout (Priority: P1)

A signed-in customer opens the Cart screen with items in their cart. Below the cart items they see a total summary showing the combined item count (e.g., "Total · 2 items", correctly singular for one item) and the grand total in Rupees (e.g., "₹20.98"), followed by a large full-width "Place Order · ₹20.98" button whose amount always matches the displayed total. The button uses the application's existing primary orange/yellow styling with large rounded corners and is easy to tap on mobile and clearly visible on desktop.

**Why this priority**: The Place Order control is the entry point to the entire purchase flow. Without an accurate total and a way to start checkout, no revenue can be collected.

**Independent Test**: Can be fully tested by adding items to the cart, verifying the item count, total amount, and button label update live as quantities change, and that the button is disabled when the cart is emptied.

**Acceptance Scenarios**:

1. **Given** a cart with 1 unique item at quantity 1, **When** the cart is viewed, **Then** the summary reads "Total · 1 item" (singular) with the correct Rupee amount.
2. **Given** a cart with 2 unique items where one has quantity 2, **When** the cart is viewed, **Then** the summary reads "Total · 3 items" (summed quantities, not unique lines).
3. **Given** any cart contents, **When** the total changes via steppers or removal, **Then** both the summary amount and the amount inside the Place Order label update immediately and stay identical.
4. **Given** an empty cart, **When** the Cart screen is shown, **Then** the Place Order action cannot be triggered (disabled state using the app's existing disabled styling).
5. **Given** light mode or dark mode, **When** the total section and button are rendered, **Then** they use only existing theme colors/typography (soft primary-tinted total band, primary-colored total amount, white text on primary button).

---

### User Story 2 - Pay successfully and see the order under Active Orders (Priority: P2)

A customer taps "Place Order". The Razorpay payment experience opens pre-filled with the exact cart amount. The customer completes payment successfully. The application receives the verified result, confirms the order server-side, clears the cart, and shows the new order in an "Active" view listing orders as cards: order reference (e.g., "ORD-2633"), placement day/time (e.g., "Today · 3:00 AM"), a "Confirmed" status badge, each line as "2× Egg & Veggie Plate" with its amount, and the order Total. Previously confirmed orders remain listed there across app restarts.

**Why this priority**: This is the core revenue path — money collected, order recorded, customer reassured. It depends on US1 but delivers the complete happy path.

**Independent Test**: Can be fully tested by completing a Razorpay test-mode payment from a populated cart and observing the confirmed order card appear under Active Orders while the cart empties; restarting the app shows the same order still listed.

**Acceptance Scenarios**:

1. **Given** a valid cart, **When** the user taps Place Order, **Then** the Razorpay payment sheet opens showing the exact cart total in INR.
2. **Given** the payment sheet is open, **When** the user completes payment successfully, **Then** the order is created with a unique ORD-reference, status "Confirmed", item snapshots, and the paid total.
3. **Given** a successful payment, **When** confirmation completes, **Then** the cart is cleared and the app displays the Active view with the new order at the top.
4. **Given** an earlier confirmed order exists, **When** the user reopens the app later, **Then** the order still appears under Active Orders with its original reference, time, items, and total.
5. **Given** the amount charged by Razorpay differs from the server-computed cart amount, **When** the result returns, **Then** the mismatch is detected and the order is not confirmed.

---

### User Story 3 - Cancelled or failed payment keeps the cart intact (Priority: P3)

A customer taps Place Order but then dismisses the payment sheet, or the payment fails (e.g., bank declines). No order is created and nothing is charged-and-lost silently. The customer sees a clear, friendly message distinguishing cancellation ("Payment cancelled") from failure ("Payment failed"), the message is dismissible/retryable, and the cart remains exactly as it was so they can try again.

**Why this priority**: Protects customers from accidental orders and lost trust; required before real money flows, but it is a guard path rather than new capability.

**Independent Test**: Can be tested by dismissing the payment sheet and by forcing a declined test payment, then verifying no order appears under Active Orders and all cart items/quantities are unchanged.

**Acceptance Scenarios**:

1. **Given** an open payment sheet, **When** the user closes/cancels it, **Then** no order is created and the cart retains all items and quantities.
2. **Given** an in-progress payment, **When** the payment fails, **Then** a visible payment-failure message is shown and no order is created.
3. **Given** either unhappy outcome, **When** the user views Active Orders, **Then** no new unconfirmed/partial order exists.
4. **Given** an unhappy outcome, **When** the user retries Place Order, **Then** checkout starts again normally for the unchanged cart.

---

### User Story 4 - Invalid payment results are rejected (Priority: P3)

If the application receives a payment result that cannot be trusted — tampered, forged, missing fields, or otherwise failing the payment provider's verification checks — the server refuses to confirm the order even if the client asks it to. Only genuine provider-verified successes may create Confirmed orders.

**Why this priority**: Security of the money path; invisible to honest users but essential so a malicious client cannot self-confirm orders without paying.

**Independent Test**: Can be tested by sending fabricated/altered payment confirmations directly to the order-confirmation endpoint and verifying every attempt is rejected with an error response and zero new orders stored.

**Acceptance Scenarios**:

1. **Given** a confirmation request with an invalid/tampered signature, **When** the server processes it, **Then** it rejects the request with an error and creates no order.
2. **Given** a confirmation request missing required payment identifiers, **When** the server processes it, **Then** it rejects the request with a validation error and creates no order.
3. **Given** repeated invalid confirmation attempts, **When** Active Orders is queried, **Then** its contents are unchanged.

### Edge Cases

- What happens when the user double-taps Place Order? Only one payment flow may open; further taps are ignored until the current attempt resolves.
- What happens when connectivity drops after payment succeeds but before confirmation completes? The app must not clear the cart nor show a confirmed order unless verification actually succeeded; the user sees an error and can retry safely without being double-charged (the provider treats one completed payment as one charge).
- What happens when menu prices change between adding to cart and placing the order? The authoritative amount charged must be recomputed from current menu data server-side at checkout time; the user's displayed total must match what they are asked to pay.
- What happens when the user's session expires mid-payment? Confirmation requires an authenticated session; an expired session yields a rejection, no order, and the normal sign-in flow applies.
- What happens when a cart contains an item that became unavailable or was deleted? Checkout must refuse to start (or fail cleanly) for stale items rather than charging for something that cannot be fulfilled.
- How does the system handle amounts? All monetary display uses the Indian Rupee symbol with two decimal places; the payable amount passed to the provider is expressed in the smallest currency unit (paise) without floating-point drift.
- What happens when a user has many orders? Active Orders lists orders newest-first and remains readable/performs acceptably at realistic history sizes.

## Requirements *(mandatory)*

### Functional Requirements

**Cart total & Place Order UI**

- **FR-001**: The Cart screen MUST display a total summary below the cart items containing the summed item count and grand total, visually separated from the items on a soft/light variant of the existing primary theme color.
- **FR-002**: The item count MUST equal the sum of item quantities (not the number of distinct products) and MUST use correct singular/plural wording ("1 item", "2 items").
- **FR-003**: The grand total MUST be computed dynamically from the cart (unit price × quantity summed over items) and displayed with the ₹ symbol and two decimals; hardcoded totals are prohibited.
- **FR-004**: There MUST be a single source of truth for the cart total shared by the total display, the button label, and the amount sent to payment.
- **FR-005**: A full-width "Place Order · ₹<total>" button MUST appear immediately below the total section, styled with the existing primary accent color, large rounded corners, bold white centered label, and comfortable spacing from the total section.
- **FR-006**: The button MUST be large enough for comfortable touch on mobile and scale appropriately on desktop widths, never overflowing horizontally.
- **FR-007**: When the cart is empty, the Place Order action MUST be disabled/unavailable using the existing disabled visual treatment, and pressing it MUST NOT start checkout.
- **FR-008**: The total section and button MUST reuse the existing theme (colors, typography, spacing, radii), centralized strings, and support Light and Dark themes; no new colors/fonts/design tokens MAY be introduced.
- **FR-009**: Existing cart item UI (image, title, price, quantity stepper, remove control), navigation, Menu, and Tickets screens MUST remain unchanged.

**Checkout & payment**

- **FR-010**: Tapping Place Order MUST start the Razorpay payment flow for the exact cart total in INR; the payment sheet MUST open on both Android and Web.
- **FR-011**: The amount requested for payment MUST be determined server-side from authoritative menu prices at checkout time; client-supplied totals MUST NOT be trusted for charging.
- **FR-012**: While a payment attempt is unresolved, the app MUST prevent starting another attempt (including double-taps) and indicate ongoing processing.
- **FR-013**: On successful payment, the result MUST be verified server-side against the payment provider's verification mechanism before any order is confirmed.
- **FR-014**: A Confirmed order MUST be recorded per authenticated user containing: a human-readable unique reference in the form ORD-#### , placement timestamp, "Confirmed" status, snapshot of ordered items (name, quantity, line amount), and the paid total.
- **FR-015**: After successful confirmation, the app MUST clear the cart and present the Active view with the newly confirmed order visible.
- **FR-016**: An "Active" tab MUST exist alongside the existing cart tabs; selecting it shows the user's confirmed orders newest-first as cards displaying: ORD reference, relative day/time ("Today · 3:00 AM" style), a "Confirmed" badge, item lines ("2× Egg & Veggie Plate" + amount), and the order total.
- **FR-017**: Confirmed orders MUST persist per user across sessions/devices; sign-out and sign-in show the same order history.
- **FR-018**: Cancelled payments MUST produce a clear cancellation message, create no order, and leave the cart untouched.
- **FR-019**: Failed payments MUST produce a clear failure message, create no order, and leave the cart untouched.
- **FR-020**: Invalid, incomplete, tampered, or unverifiable payment confirmations MUST be rejected server-side with an error and MUST NOT create an order.
- **FR-021**: Payment provider credentials/secrets MUST live exclusively server-side in environment configuration; the client may hold only public identifiers. Secrets MUST NOT be committed to the repository.
- **FR-022**: All user-facing copy (button label, tabs, statuses, messages) MUST come from the centralized strings file.
- **FR-023**: If the cart references an unavailable/deleted menu item at checkout time, checkout MUST fail cleanly with a helpful error and create no charge/order.

### Key Entities *(include if feature involves data)*

- **Order**: A confirmed purchase by a user. Attributes: unique ORD-#### display reference, owning user, placement timestamp, status (Confirmed), ordered item snapshots (name, unit price, quantity, line total), order total, currency (INR). Immutable once confirmed; listed newest-first in Active view.
- **Order Line Item**: Snapshot of one menu item inside an order (name, quantity, line amount), decoupled from the live menu so later price/name changes don't alter past orders.
- **Payment Attempt**: A checkout initiation linking the cart contents, server-computed amount, and the payment provider's order/session identifier; resolves to success (→ Order), failure, cancellation, or invalid result. Unsuccessful attempts leave no Order behind.
- **Cart** (existing): The user's current intended purchase (item → quantity). Input to checkout; cleared only after a verified successful payment.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A signed-in user can go from a populated cart to a confirmed order in under 2 minutes using test-mode payment credentials.
- **SC-002**: The displayed item count, total amount, and button-label amount match the actual cart contents in 100% of observed states (any combination of items/quantities), correct to two decimal places.
- **SC-003**: 100% of cancelled, failed, and invalid payment attempts result in zero confirmed orders (verified by inspecting the order list after each attempt).
- **SC-004**: After a successful payment, the confirmed order appears under Active Orders within 3 seconds and the cart shows empty.
- **SC-005**: Confirmed orders survive a full app restart and remain listed with identical content (reference, time, items, total).
- **SC-006**: In both Light and Dark themes, the total section, button, and order cards render with existing theme tokens only (zero new colors/fonts introduced).
- **SC-007**: Existing cart management (add/increment/decrement/remove), Menu, and Tickets behavior is unaffected (all pre-existing tests still pass).

## Assumptions

- Razorpay is the payment provider, used in test mode during development; live-mode activation is out of scope.
- Payments are in INR only; the app targets India-based canteen customers, so ₹ formatting applies everywhere including order cards.
- The existing authentication system identifies the ordering user; orders belong to exactly one authenticated account.
- Menu prices are whole rupees today, but totals are formatted with two decimals to satisfy the specified design and future-proof pricing.
- Android delivery of the payment sheet uses Razorpay's official native module (requiring a development build instead of Expo Go); Web uses Razorpay's hosted checkout script — this platform split is hidden behind one internal checkout interface.
- Order timestamps always render the placed date and time together in the device's local timezone, using a 12-hour clock with AM/PM. Same-day orders are labelled "Today · 3:00 AM"; any other day is labelled "23 Aug 2026 · 3:00 PM".
- ORD-#### references are 4-digit numeric identifiers generated server-side and guaranteed unique within the canteen's order history.
- Order history growth is modest (canteen scale); pagination is not required for v1 beyond newest-first ordering.
- Refunds, order cancellation, delivery/status progression beyond "Confirmed", and the Delivered tab's real data are out of scope for this feature.
