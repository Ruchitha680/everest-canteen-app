# Phase 0 Research: Custom Cooking Requests on Orders

All Technical Context unknowns were resolvable from the existing codebase; no
`NEEDS CLARIFICATION` markers remain. Findings below are grounded in actual files
(cited by path).

## R1. Where does request state live before checkout?

**Decision**: A local-only `requests: Record<itemId, string>` map inside `CartContext`,
persisted to AsyncStorage under a new key `cartRequests:<userId>` (sibling of the existing
`cart:<userId>` quantities key).

**Rationale**: Clarification Q2 fixed "persist locally alongside cart quantities, never in
the server cart, submitted only at placement". The existing cart-storage module
(`client/src/features/cart/services/cartStorage.ts`) already owns per-user AsyncStorage
keys and validation helpers, so requests belong beside it. Using a **separate key** avoids
changing the `cart:<uid>` value format, which would break persisted quantity carts for
existing users (the stored value there is a bare `CartQuantities` object, not a wrapper).

**Alternatives considered**:
- *Extend the `cart:<uid>` value to `{quantities, requests}`* — rejected: breaks the
  current bare-object format (`cartStorage.ts:loadCartQuantities`), risking silent wipe of
  existing carts unless a migration is added; unjustified risk (Constitution XII).
- *Store requests in the server cart (PUT/GET `/api/v1/cart`)* — rejected: clarification
  Q2 explicitly forbids it, and it would touch the server cart contract
  (`server/src/services/cartService.ts`), which is out of scope (spec Scope Boundary).
- *In-memory only* — rejected: clarification Q2 requires surviving navigation/restarts.

## R2. How does a request reach the order? (data path)

**Decision**: Client submits `cookingRequest` per item on the **existing checkout session
request** (`POST /api/v1/payments/order`), the server validates it in
`createCheckoutSession` and snapshots it onto `PaymentIntentItem`, and the single
order-creation path `createOrderForPaidIntent`
(`server/src/services/orderService.ts:241`) copies it onto `OrderLineItem`.

**Rationale**: The payment intent is documented as authoritative — "Order confirmation …
builds the order from this intent — never from the mutable server cart"
(`paymentsService.ts`, intent comment). All four order-creation callers (client confirm,
resolve retry paths, webhook — `orderService.ts:410,448,491`, `webhookService.ts:222`)
funnel through `createOrderForPaidIntent`, so one map site covers every path. Attaching at
checkout time (rather than confirm time) makes the request part of the paid snapshot,
satisfying immutability after placement (FR-016) with zero changes to confirm/webhook code.

**Alternatives considered**:
- *Send requests in the confirm request (`POST /api/v1/orders`)* — rejected: confirm
  deliberately trusts only the intent snapshot; adding body-sourced order data bypasses the
  snapshot invariant and diverges from webhook behaviour.
- *New dedicated endpoint to save requests server-side pre-checkout* — rejected: violates
  clarification Q2 (local until placement) and adds an endpoint for no benefit.
- *Attach to server cart then copy at checkout* — rejected: Q2 + Scope Boundary.

## R3. Validation rules and where they run

**Decision**: Server-side in `mergeAndValidateItems`
(`server/src/services/paymentsService.ts`), mirroring how `itemId`/`quantity` are already
validated there; client-side mirror = `maxLength={200}` on the input.

Rules:
1. `cookingRequest` optional; if absent → line carries no field.
2. Must be a string if present (otherwise `CheckoutValidationError`, matching the
   endpoint's existing 400 `VALIDATION` contract).
3. Trim; empty/whitespace-only → treated as absent (spec: whitespace = empty, FR-004).
4. Length ≤ **200** after trim (spec FR-017/Assumptions) — else `CheckoutValidationError`.
5. Duplicate `itemId` entries (the merger combines quantities today): if two entries carry
   *different non-empty* requests → `CheckoutValidationError` (ambiguity the chef could
   never resolve); otherwise the non-empty request is kept.

**Rationale**: The client cart is an `itemId`-keyed record, so duplicates cannot originate
from this app, but the public endpoint must stay well-defined; a validation error is the
fail-safe that never silently drops a customer's instruction. Client `maxLength` satisfies
FR-017's "prevents … in the popup" without an error UI.

**Alternatives considered**:
- *First-request-wins on duplicates* — rejected: silently discards user text.
- *Client-only validation* — rejected: endpoint is independently callable (contract tests
  exist in `orders.contract.test.ts`).

## R4. Popup implementation (UI pattern)

**Decision**: New component
`client/src/features/orders/components/CustomizeOrderDialog/` built on the existing shared
`AppModal` (`client/src/components/AppModal/`) with the existing `TextInputField`
(`multiline` + `maxLength`, the exact pattern `ItemFormModal.tsx:198` already uses) and
Save/Cancel buttons styled after `ConfirmDialog`'s button row.

**Rationale**: Constitution V mandates reusing existing components; `ConfirmDialog` has no
text input, but its `AppModal` shell + button layout plus `TextInputField`'s proven
multiline support compose the required popup with zero new dependencies. The dialog is
feature-specific → lives in `features/orders/components/`, not the global
`client/src/components/`.

**Alternatives considered**:
- *Reuse `ConfirmDialog` with an injected child* — rejected: it hardcodes
  title/body/confirm-label semantics; forcing a text field in would modify a shared
  component used by menu and kitchen (unrelated-refactor risk, Constitution XII).
- *Alert.prompt* — rejected: iOS-only, platform scope violation (Constitution II).
- *Extending `AppTextInput` with `multiline`* — rejected: `TextInputField` already has it.

**Ownership of dialog state**: `CartLineRow` holds `dialogOpen` local state and calls
`cart.setRequest(itemId, text)` on Save; Cancel/outside-tap performs no write (spec edge
cases). Reopening pre-fills from `cart.requests[itemId]` (FR-013 / US1 scenario 4).

## R5. Which render surfaces change

**Decision**: Exactly two:
1. `CartLineRow` (used only by `CartOrderCard` → customer cart review): adds the
   **Customize Order** option and the saved-request text below the line (FR-001, FR-005,
   clarification Q1 cart-only).
2. `OrderCard` (used by both `OrdersScreen` and kitchen `KitchenOrderList`): renders each
   line's `cookingRequest` beneath that line; the presentation is visually highlighted
   (accent-tinted block + label) so it satisfies both the customer display requirement
   (FR-014) and the chef highlight requirement (FR-008) from one single-sourced block.

Menu `MenuItemCard` untouched (FR-019). One render path keeps chef/customer views
consistent and avoids prop-drilling a "who is looking" flag through `OrderCard`'s 8
callers — the highlighted style is a superset of plain display, so no contradiction with
the spec.

**Alternatives considered**:
- *Separate highlighted/plain variants via a prop* — rejected: adds a prop to a shared
  component for zero user-visible benefit (customer spec only requires the request appear
  beneath the item), increasing test matrix (Constitution XII).

## R6. What must NOT change (regression surface)

**Decision**: Explicitly untouched:
- Server cart (`cartService.ts`, `PUT/GET /api/v1/cart`) — Q2.
- Notification payloads (`notificationService.ts`, new-order push) — Q5; no request text
  in notifications.
- Payment amounts/pricing (`amountPaise` math) — FR-012/SC-005.
- `isOrderSummary` guard (`orderSummaryGuard.ts`) — verified: it only asserts
  `Array.isArray(record.items)` and never validates line entries, so the optional field
  can't invalidate cached order lists (the exact landmine flagged by spec 015's plan).
- Status transitions, cancel/refund, realtime channels — orders flow through existing
  snapshots that carry the new optional field verbatim.

**Alternatives considered**: N/A (this is a non-change record for the tasks phase).

## R7. Orphan prevention (item removed / unavailable)

**Decision**: `CartContext.remove(itemId)` and quantity-decay-to-zero also delete
`requests[itemId]`; hydration prunes any request whose `itemId` has no quantity > 0 (covers
legacy/corrupt state and user story 4 scenario 2). Unavailable items keep their request
(clarification Q4) — no code reacts to availability flags.

**Rationale**: Prune-on-hydration is one pass over two small in-memory maps at load;
matches how `adjustMinQuantities` already reconciles cart state.

## Research output status

- All unknowns resolved: **none remaining** → no `NEEDS CLARIFICATION` in Technical
  Context.
- No new dependencies required.
- No shared-contract package change required (each side widens its own existing types;
  contract shape documented in `contracts/`).
