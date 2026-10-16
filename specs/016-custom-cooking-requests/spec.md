# Feature Specification: Custom Cooking Requests on Orders

**Feature Branch**: `feature/custom-cooking-requests`

**Created**: 2026-10-05

**Status**: Draft

**Input**: User description:

> Allow users to add custom cooking requests to their orders through a text input popup. Display the customization option below each item card and highlight the requests in the Chef's Orders screen so they are easily noticed while preparing the order.
>
> Acceptance Criteria
>
> - Add a Customize Order option below each item card for users to enter cooking requests.
> - Open a popup with a text input field for entering special cooking instructions.
> - Allow users to save or cancel their cooking requests.
> - Display the saved cooking request below the respective item card.
> - Highlight cooking requests in the Chef's Orders screen so they are easily visible.
> - Ensure the Chef can view each item's cooking request while preparing the order.
> - Support empty requests without affecting normal order placement.
> - Keep existing order and payment functionality unchanged.

## Scope Boundary

This increment adds one per-item data capability end to end: a customer-authored cooking
request that is attached to a cart item, travels with the item into the placed order, and is
rendered on the chef's kitchen card while the order is being prepared.

It deliberately does **not** add: a way to edit or remove a request after the order is
placed, chef-authored notes, reactions/acknowledgements to a request, preset quick-request
templates, any change to new-order notification content, or any change to pricing, quantities,
payment, cancellation or refund behaviour.

## Clarifications

### Session 2026-10-05

- Q: Where does the "Customize Order" option appear — cart only, menu only, or both? → A: Cart only — below each cart line item during order review; menu browsing cards are untouched.
- Q: How are saved requests stored before the order is placed? → A: Persist locally alongside cart quantities, never in the server cart; submitted only when the order is placed.
- Q: What input content is allowed in the request? → A: Free text — any characters including emoji and line breaks, up to the 200-character bound.
- Q: What happens to a request if its item becomes unavailable before checkout? → A: The request is retained and shown; checkout remains blocked for that item exactly as today until it is resolved.
- Q: Should cooking requests appear in the chef's new-order push notification? → A: No — notification content is unchanged; requests are surfaced only on the Chef's Orders screen.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Customer Adds a Cooking Request to an Item (Priority: P1)

While reviewing their cart, the customer sees a **Customize Order** option directly below
each item card. Tapping it opens a popup with a single text field where they type a special
instruction such as "less spicy, no cilantro". **Save** stores the request and it is shown
immediately below that item's card; **Cancel** closes the popup and leaves the item exactly
as it was (with no request, or with the previously saved one).

**Why this priority**: This is the core of the request — capturing the request at all. Without
it, nothing downstream (display, chef visibility) has content.

**Independent Test**: Open the cart, tap Customize Order under an item, type a request, tap
Save, and verify the request text appears below that item's card and nowhere else; repeat
with Cancel and verify nothing changed.

**Acceptance Scenarios**:

1. **Given** an item card in the cart with no saved request, **When** the customer taps **Customize Order**, **Then** a popup with a text input field opens.
2. **Given** the popup is open, **When** the customer types a request and taps **Save**, **Then** the popup closes and the request text is displayed directly below that item's card.
3. **Given** the popup is open, **When** the customer taps **Cancel**, **Then** the popup closes, no request is stored, and the item card is unchanged.
4. **Given** a request already exists for an item, **When** the customer reopens the popup, **Then** the existing request is pre-filled so it can be edited.
5. **Given** a request already exists for an item, **When** the customer saves an empty (or cleared) request, **Then** the stored request is cleared and the display below the item card disappears.
6. **Given** a request has been saved, **When** the customer navigates away and returns (or restarts the app) before placing the order, **Then** the request is still displayed below its item card.

---

### User Story 2 - Chef Sees Highlighted Requests While Preparing (Priority: P1)

When the chef opens the Chef's Orders screen, every order line that carries a cooking
request shows that request prominently — visually distinct from ordinary item text — so the
chef notices it without extra taps while preparing the order.

**Why this priority**: Equally core to the request; the whole point of capturing a request is
that the person cooking sees it.

**Independent Test**: As a customer, place an order with a request on one item and no request
on another; as the chef, open the orders screen and verify the request appears highlighted
under its item while the other item shows no request affordance.

**Acceptance Scenarios**:

1. **Given** an order in the chef's queue where one item has a cooking request, **When** the chef views that order, **Then** the request is displayed beneath its item and is visually highlighted (distinct styling such as colour/emphasis) so it stands out from plain item lines.
2. **Given** an order where an item has no cooking request, **When** the chef views that item, **Then** no request placeholder or empty highlight is shown.
3. **Given** an order is being prepared (placed or accepted), **When** the chef views it, **Then** the request is readable in full without additional interaction, for both ongoing and completed order views that list the items.
4. **Given** an order with several items, **When** the chef views it, **Then** each item's own request (if any) is shown under that item and never attributed to a different item.

---

### User Story 3 - Empty Requests Never Disrupt Ordering (Priority: P2)

A customer who never opens the popup, or who opens it and saves nothing, places their order
exactly as they do today. Payment, totals, item quantities, and order history are unaffected
by the presence or absence of requests.

**Why this priority**: Protects the existing happy path; the acceptance criteria explicitly
require that empty requests and existing functionality remain unchanged.

**Independent Test**: Place an order with zero requests end to end (including payment) and
compare against the current behaviour; then place an order with requests and verify payment
and totals are identical to a request-free order of the same items.

**Acceptance Scenarios**:

1. **Given** no requests have been entered, **When** the customer places an order, **Then** checkout, payment and order placement behave exactly as they do today.
2. **Given** a customer enters and then clears a request (saving empty), **When** they place the order, **Then** the order is created normally with no request stored for that item.
3. **Given** an order with requests, **When** it is created, **Then** the amount charged and the item quantities are identical to the same order without requests.

---

### User Story 4 - Customer Can Review Their Own Requests (Priority: P3)

After placing the order, the customer can still see their saved requests beneath the
corresponding items on their own order card, confirming what they asked for.

**Why this priority**: A natural consistency expectation; lower priority than capture and
chef visibility.

**Independent Test**: Place an order with a request, open the customer Orders screen, and
verify the request shows beneath the same item on the placed-order card.

**Acceptance Scenarios**:

1. **Given** a placed order with a request on an item, **When** the customer views the order, **Then** the request appears beneath that item on their order card.
2. **Given** a request that was saved but the item was later removed from the cart before ordering, **When** the order is placed, **Then** no orphaned request appears anywhere.

---

### Edge Cases

- What happens when the customer saves a very long request? → The input accepts up to a bounded length (see Assumptions); beyond that, the field prevents/flags further entry rather than silently truncating on the chef's side.
- What happens when the customer removes an item from the cart? → Any request attached to that item is discarded with it; re-adding the item starts with no request.
- What happens when the popup is dismissed by tapping outside it? → Behaves like Cancel (no change stored).
- What happens to requests on items that the kitchen already started preparing? → Requests are immutable once the order is placed (see Assumptions); this scenario cannot arise through the normal flow.
- What happens when an order contains only one item with a request and four without? → Exactly one highlighted request block appears, under that one item.
- What happens if the request contains only whitespace? → Treated as empty and not stored.
- What happens with legacy orders placed before this feature? → They have no requests; both screens render them exactly as today, with no empty placeholders.
- What happens when a cart item becomes unavailable while it carries a request? → The request is retained and still displayed below the item; checkout behaviour for the unavailable item is unchanged (blocked until resolved), and if the item is removed the request is discarded per the removal rule.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a **Customize Order** option below each item card in the cart for customers.
- **FR-002**: Tapping **Customize Order** MUST open a popup containing a text input field for entering special cooking instructions.
- **FR-003**: The popup MUST offer explicit **Save** and **Cancel** actions; Save persists the entered text for that item, Cancel discards any changes and closes the popup.
- **FR-004**: Saving an empty or whitespace-only request MUST be treated as clearing the request, and MUST NOT store an empty value.
- **FR-005**: The saved cooking request MUST be displayed directly below its own item card, associated with exactly that item.
- **FR-006**: A cooking request MUST be scoped per cart item (one request per item in an order), not a single order-wide note.
- **FR-007**: Cooking requests MUST travel with the order so that they are available on every view of that order (customer and chef) for the lifetime of the order.
- **FR-008**: The Chef's Orders screen MUST visually highlight each item's cooking request so it is easily noticed while preparing the order (distinct from ordinary item text).
- **FR-009**: The chef MUST be able to read each item's cooking request on the order being prepared without additional taps or navigation.
- **FR-010**: Items without a cooking request MUST render without any empty placeholder or highlight.
- **FR-011**: Orders placed without any requests MUST behave identically to today's orders across checkout, payment, and order placement.
- **FR-012**: The presence of cooking requests MUST NOT change item quantities, prices, totals, or any amount charged.
- **FR-013**: A customer MUST be able to re-open the popup for an item and edit or clear an existing request before placing the order.
- **FR-014**: The customer MUST be able to see their saved requests on their own placed order cards.
- **FR-015**: Removing an item from the cart MUST also discard any cooking request attached to it.
- **FR-016**: Cooking requests MUST NOT be editable after the order has been placed.
- **FR-017**: The cooking request input MUST be free text (any characters, including emoji and line breaks) bounded to **200 characters** (see Assumptions); requests at or over the bound MUST be rejected or flagged in the popup rather than silently truncated later.
- **FR-018**: All user-facing strings for this feature (option label, popup title, Save/Cancel, placeholders, empty states) MUST come from the shared user-facing strings source used by the rest of the app.
- **FR-019**: The feature MUST apply only to cart line items (customer) and chef order line items; menu browsing item cards MUST NOT gain a Customize Order option or display requests.
- **FR-020**: Saved cooking requests MUST persist locally alongside cart quantities so they survive navigation and app restarts before checkout, MUST NOT be written into the server-side cart, and MUST be submitted with the order when it is placed.

### Key Entities *(data involved)*

- **Cooking Request**: free-text instruction authored by a customer, attached to a single cart item within an order; carries the request text, its owning item reference, and creation/edit state (pre-placement only).
- **Cart Item**: existing order line (item, quantity, price) that may optionally carry one cooking request.
- **Order Line Item**: a cart item snapshot inside a placed order, extended to optionally carry the cooking request alongside the existing quantity and price snapshot.

## Assumptions

- **Length bound**: A cooking request is limited to **200 characters**, enforced in the popup; this is a reasonable default for a short kitchen instruction and matches typical single-line to short-paragraph note limits.
- **Per-item scope**: "Customize Order" appears per item card and produces one request per item, because the acceptance criteria say "below each item card" and "the respective item card".
- **Immutability after placement**: Requests cannot be edited after the order is placed, because order contents (including what the chef prepares) must match the paid snapshot; this is consistent with how order contents are already frozen at payment.
- **Persistence timing**: Requests are entered while the customer is reviewing their cart, are persisted **locally on the device alongside cart quantities** (so they survive navigation and app restarts), are never written into the server cart, and are captured into the order at placement time — no separate save step is required before checkout, so submitting an order also submits any requests with it.
- **Highlight styling**: "Highlight" is satisfied by any clearly distinguishable visual treatment (colour, emphasis, badge, or icon) — the exact style is an implementation choice, not a product requirement.
- **Legacy orders**: Orders that pre-date this feature have no requests and continue to render exactly as they do today.
- **Whitespace/empty**: Empty and whitespace-only requests are treated as "no request" and are never stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A customer can enter and save a cooking request for an item in **under 10 seconds** from tapping Customize Order to seeing the saved text below the item card.
- **SC-002**: **100%** of saved cooking requests appear beneath the correct item on the chef's Orders screen for every order that carries them, verified across a sampled set of orders containing a mix of requested and non-requested items.
- **SC-003**: A chef can locate any highlighted cooking request on an order card **without extra taps or navigation** (visible on first view of the order).
- **SC-004**: Orders placed **without** any cooking requests complete checkout and payment with **zero behavioural differences** from today (same totals, same success/failure outcomes across a regression run of existing checkout scenarios).
- **SC-005**: Orders **with** cooking requests charge **exactly the same amount** as the same item selection without requests (amount parity across paired test orders).
- **SC-006**: Adding a cooking request does not increase cart-to-order placement time by more than **1 second** for the customer in normal conditions.
- **SC-007**: Clearing a request and placing the order produces an order indistinguishable from one where no request was ever entered (no empty placeholder appears on either screen).
