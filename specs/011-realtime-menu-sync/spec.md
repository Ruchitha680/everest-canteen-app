# Feature Specification: Real-Time Menu Sync

**Feature Branch**: `011-realtime-menu-sync`

**Created**: 2026-08-25

**Status**: Draft

**Input**: User description: "Update the Order screen so that changes made by the Chef are reflected immediately on the User side."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chef Disables an Item (Priority: P1)

A Chef disables a menu item (e.g., runs out of stock). The User should immediately see that item marked as Unavailable on the Order screen, with a toast notification. If the item is already in the User's cart, the item is removed from the cart and a toast informs the user.

**Why this priority**: This is the core safety requirement — preventing users from ordering items that are no longer available. Without this, users could place orders for items that cannot be fulfilled.

**Independent Test**: Can be fully tested by disabling an item on the Chef side and verifying the User side shows it as unavailable, removes it from the cart if present, and displays a toast message.

**Acceptance Scenarios**:

1. **Given** a User has items in their cart, **When** the Chef disables an item that is in the User's cart, **Then** the item is removed from the cart, a toast message informs the user the item is unavailable and has been removed, and the item displays as Unavailable on the Order screen.
2. **Given** a User is viewing the Order screen, **When** the Chef disables an item not in the User's cart, **Then** the item displays as Unavailable (reduced opacity, strikethrough text, and "Unavailable" label) and a toast notification informs the user.
3. **Given** a User has an unavailable item in their cart, **When** the User attempts to place an order, **Then** the Place Order button is disabled and the user cannot proceed.
4. **Given** a User's cart contains only unavailable items, **When** the User views their cart, **Then** all items show reduced opacity, strikethrough, and "Unavailable" label, and the Place Order button is disabled.

---

### User Story 2 - Chef Changes Minimum Quantity (Priority: P1)

A Chef increases the minimum quantity for a menu item. The User should see the updated minimum quantity reflected immediately. If the User's current cart quantity for that item is below the new minimum, the system shows the item name and the required minimum quantity, and disables the Place Order button until the quantity is corrected.

**Why this priority**: Prevents users from placing orders that violate the Chef's quantity constraints, avoiding order fulfillment issues.

**Independent Test**: Can be tested by changing an item's minimum quantity on the Chef side and verifying the User side updates immediately, shows a warning if cart quantity is below the new minimum, and disables Place Order.

**Acceptance Scenarios**:

1. **Given** a User has 2 units of an item in their cart with minimum quantity 1, **When** the Chef changes the minimum quantity to 5, **Then** the User sees a persistent inline warning beneath the cart item displaying the item name and the message that it requires at least 5 units.
2. **Given** a User's cart quantity is below the new minimum, **When** the User views the Order screen, **Then** the Place Order button is disabled.
3. **Given** a User's cart quantity is below the new minimum, **When** the User increases the quantity to meet the new minimum, **Then** the Place Order button becomes enabled again.

---

### User Story 3 - Order Placement Validation (Priority: P1)

Before placing an order, the system must check the latest menu data to ensure all items are still available and meet minimum quantity requirements. This prevents placing orders based on stale data.

**Why this priority**: Ensures order integrity — users cannot submit orders for items that have become unavailable or that violate current constraints.

**Independent Test**: Can be tested by adding items to cart, then disabling/changing those items on the Chef side, then attempting to place the order — the system should reject or warn about the stale items.

**Acceptance Scenarios**:

1. **Given** a User has items in their cart, **When** the User taps Place Order, **Then** the system validates the latest menu data (availability, minimum quantity) before processing the order.
2. **Given** a User has an item in their cart that has become unavailable, **When** the User attempts to place an order, **Then** the order is not placed and the user is informed that the item is no longer available.
3. **Given** a User has an item in their cart with quantity below the current minimum, **When** the User attempts to place an order, **Then** the order is not placed and the user is informed of the quantity requirement.

---

### User Story 4 - Chef Changes Item Category (Priority: P2)

A Chef changes the category of a menu item. The item should appear under the new category on both the Chef and User sides, with no duplicate items created. The item's other attributes (name, price, minimum quantity, availability) remain unchanged.

**Why this priority**: Ensures menu organization remains consistent across roles after Chef reorganization. Lower priority than availability/quantity because it doesn't affect order correctness.

**Independent Test**: Can be tested by moving an item to a different category on the Chef side and verifying it appears in the new category (and not the old one) on the User side, with all other attributes preserved.

**Acceptance Scenarios**:

1. **Given** an item is in Category A, **When** the Chef moves it to Category B, **Then** the item appears under Category B on both the Chef and User sides, and is no longer listed under Category A.
2. **Given** an item is moved to a new category, **When** the User views the menu, **Then** the item's name, price, minimum quantity, and availability remain unchanged.
3. **Given** an item is moved to a new category, **When** the User views the menu, **Then** no duplicate of the item exists in any category.
4. **Given** an item is moved to a new category, **When** the User views the menu, **Then** the item's availability status is preserved (an available item stays available, an unavailable item stays unavailable).

---

### User Story 5 - Past Orders Show Unavailable Items (Priority: P2)

When viewing past orders, items that are currently unavailable should still be visible with an "UNAVAILABLE" label. This provides order history transparency.

**Why this priority**: Important for order history accuracy but does not affect active order placement or fulfillment.

**Independent Test**: Can be tested by placing an order, then disabling one of the ordered items, then viewing the past order — the disabled item should appear with an "UNAVAILABLE" label.

**Acceptance Scenarios**:

1. **Given** a User has a past order containing an item, **When** that item is later disabled by the Chef, **Then** the past order still displays the item with an "UNAVAILABLE" label.
2. **Given** a User views past orders, **When** some items in a past order are currently unavailable, **Then** those items are clearly marked with "UNAVAILABLE" while other items display normally.

---

### Edge Cases

- What happens when the Chef disables an item at the exact moment the User taps Place Order? The system should validate the latest menu data before processing and reject the order if the item is unavailable.
- What happens when the Chef changes the minimum quantity to a value higher than the User's current cart quantity while the User is on the checkout screen? The system should immediately show the warning and disable Place Order.
- What happens when the User is offline when a Chef change occurs? The changes should sync once connectivity is restored; the user should see the updated state upon reconnection.
- What happens when the Chef moves an item to a category that doesn't exist yet on the User side? The new category should appear with the item in it.
- What happens when the User has multiple items in their cart and only some become unavailable? Only the unavailable items should be visually marked; the available items remain functional. Place Order remains disabled until all unavailable items are addressed.
- What happens if the Chef changes an item's category multiple times in quick succession? Each change should reflect the latest state without creating duplicates.
- What happens when the User is actively editing a cart item's quantity at the exact moment the Chef disables it or changes its minimum? The Chef's change is silently applied: the item is removed from the cart (if disabled) or an inline warning appears (if minimum increased), and any in-progress User edits on that item are discarded.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST reflect Chef changes to menu item properties (availability, minimum quantity, category, price) on the User side immediately (real-time or near real-time).
- **FR-002**: System MUST display unavailable items with reduced opacity, strikethrough text, and an "Unavailable" label on the User's Order screen.
- **FR-003**: System MUST remove an item from the User's cart and display a toast message with the item name (e.g., "{Item name} is no longer available and has been removed from your cart") when the Chef disables an item that was in the cart.
- **FR-004**: System MUST recalculate the cart total immediately after an unavailable item is removed from the cart.
- **FR-005**: System MUST reflect Chef changes to item price on the User side immediately, including updating the price in the User's cart and displaying a toast notification.
- **FR-006**: System MUST disable the Place Order button when the User's cart contains any unavailable items.
- **FR-007**: System MUST reflect Chef changes to minimum quantity on the User side immediately.
- **FR-008**: System MUST show a persistent inline warning beneath the affected cart item (displaying the item name and required minimum quantity) when the User's cart quantity is below the updated minimum.
- **FR-009**: System MUST disable the Place Order button when any cart item quantity is below its current minimum.
- **FR-010**: System MUST validate the latest menu data (availability and minimum quantity) before processing a place order request.
- **FR-011**: System MUST reject or prevent order placement when validation fails (unavailable items or quantity below minimum).
- **FR-012**: System MUST move an item to the new category on both Chef and User sides when the Chef changes its category.
- **FR-013**: System MUST remove the item from the old category when it is moved to a new category.
- **FR-014**: System MUST NOT create duplicate items when changing an item's category.
- **FR-015**: System MUST preserve item attributes (name, price, minimum quantity, availability) when the Chef changes only the category.
- **FR-016**: System MUST display an "UNAVAILABLE" label on items in past orders that are currently unavailable.
- **FR-017**: System MUST support all described behaviors on both web and mobile platforms.
- **FR-018**: System MUST NOT break existing order, cart, payment, and menu functionality.
- **FR-019**: System MUST display toast notifications to the User when menu changes affect their cart or order state.

### Key Entities

- **Menu Item**: Represents a dish or product available for ordering. Key attributes: name, price, category, minimum order quantity, availability status (available/unavailable).
- **Cart**: A User's current selection of menu items with quantities. Items may become unavailable if the Chef disables them.
- **Order**: A confirmed request to purchase cart items. Contains historical record of items ordered, including availability status at time of view.
- **Category**: A grouping for menu items. Items belong to exactly one category at a time. Changing category does not affect other item attributes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Menu changes made by the Chef (availability, minimum quantity, category, price) are visible to the User within 5 seconds of the change being made.
- **SC-002**: 100% of disabled items are correctly displayed as Unavailable on the User side with proper visual treatment (opacity, strikethrough, label).
- **SC-003**: 0% of orders are placed for items that are currently unavailable (validation catches 100% of stale cart items at order placement).
- **SC-004**: 0% of duplicate items are created when a Chef changes an item's category.
- **SC-005**: Cart modifications triggered by Chef changes (item removal, quantity warnings) occur without requiring a manual page refresh.
- **SC-006**: Existing order, cart, payment, and menu functionality continues to work without regression.
- **SC-007**: All described behaviors function identically on web and mobile platforms.

## Clarifications

### Session 2026-08-25

- Q: When a User's cart item falls below the new minimum quantity, how should the system communicate this? → A: Inline warning under the cart item (persistent, not auto-dismissing).
- Q: What happens when the User is actively editing a cart item's quantity at the exact moment the Chef disables it or changes its minimum? → A: Silently apply the Chef's change and refresh the cart state (remove if disabled, show inline warning if minimum increased).
- Q: What should the toast message say when a Chef-disabled item is removed from the User's cart? → A: "{Item name} is no longer available and has been removed from your cart".
- Q: When an unavailable item is removed from the User's cart, should the cart total update automatically? → A: Yes, recalculate the cart total immediately after item removal.
- Q: What should happen when the Chef changes an item's price while it's already in the User's cart? → A: Update the price in the cart immediately and show a toast notification.

## Assumptions

- The application already has a real-time or near-real-time data synchronization mechanism between Chef and User sides.
- Users have a stable internet connection; offline behavior is limited to syncing changes upon reconnection.
- The existing order, cart, payment, and menu infrastructure is functional and will be extended rather than replaced.
- Toast notification infrastructure is already available in the application.
- The Chef and User interfaces are separate views within the same application.
- "Immediately" in this context means within a few seconds (near real-time), not necessarily sub-second latency.
- Category changes initiated by the Chef are intentional and do not require User confirmation.
