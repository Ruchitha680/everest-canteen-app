# Feature Specification: Separate Checkout Screen with Back Navigation

**Feature Branch**: `feature/016-checkout-screen`

**Created**: 2026-09-30

**Status**: Draft

**Input**: User description:

> Move the Cart to a separate Checkout screen with a back button, similar to the Profile screen. Show unavailable items on the Checkout screen.
>
> **Acceptance Criteria**
>
> 1. Move the Cart from the current screen to a separate Checkout screen.
> 2. Add a back button similar to the Profile screen.
> 3. When the back button is clicked, navigate back to the Menu screen.
> 4. Display unavailable items only on the Checkout screen, not in the Menu screen.
> 5. Display the existing notification banner on the Checkout screen.
> 6. Keep existing cart, quantity, checkout, and payment functionality unchanged.
> 7. Ensure the Checkout screen works correctly on Web and Mobile.

## Clarifications

### Session 2026-09-30

- Q: What should the Orders screen show once the cart has moved to Checkout? → A: Order history only; the cart is removed from the Orders screen entirely and the Menu screen's cart entry point is the sole way in.
- Q: When a cart line's item becomes unavailable while it is in the cart, is the line removed or kept for the customer to see and remove? → A: Keep the existing auto-removal behaviour unchanged, including its confirmation notice.
- Q: Should unavailable items continue to be shown on the Menu screen? → A: Yes — the Menu screen keeps today's muted treatment (greyed image, "Unavailable" badge, disabled stepper, sorted last); only the checkout-blocking treatment moves to Checkout.
- Q: What happens to the Orders tab's cart dot and unavailable warning dot once the cart is removed from that screen? → A: Remove both; the Orders tab keeps only its ongoing-order badge.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review and Edit the Cart on a Dedicated Checkout Screen (Priority: P1)

A signed-in customer who has added menu items opens a dedicated Checkout screen instead of finding the cart embedded inside the Orders screen. The Checkout screen is its own destination in the navigation stack (the same way Profile is), so the customer's cart can be reached directly without first visiting the Orders screen. The cart contents, quantity steppers, minimum-quantity warnings, per-item removal, totals, and the Place Order control behave exactly as they do today — only the screen that hosts them has changed.

**Why this priority**: Acceptance criterion #1. Without it, none of the other criteria (back button, banner placement, unavailable-item placement) have a surface to live on. It is the smallest slice that delivers standalone user value: a customer can open their cart and place an order.

**Independent Test**: Add at least one item to the cart, open the Checkout destination, and verify the cart renders with working quantity steppers, per-line removal, minimum-quantity warnings, item count, total, and an enabled Place Order button that opens the existing checkout/payment flow. No change to any other screen is required to test this story.

**Acceptance Scenarios**:

1. **Given** a customer with one or more items in the cart, **When** they activate the cart entry point from the Menu screen, **Then** they land on a dedicated Checkout screen that lists every cart line, its quantity, its unit price and the order total.
2. **Given** the Checkout screen is open, **When** the customer increases or decreases a line's quantity, **Then** the line quantity, the item count and the order total update immediately, and the updated cart is retained.
3. **Given** the Checkout screen is open, **When** the customer removes a cart line, **Then** the line disappears, the item count and order total recalculate, and if the cart becomes empty the Checkout screen shows its empty-cart state.
4. **Given** a cart line whose quantity is below the item's required minimum, **When** the customer views the Checkout screen, **Then** the same minimum-quantity warning shown today is displayed and the Place Order control remains blocked.
5. **Given** the Checkout screen is open and the canteen is paused, **When** the customer views the screen, **Then** the existing paused-canteen message is shown and the Place Order control remains blocked.
6. **Given** a customer with an empty cart, **When** the Checkout destination is opened, **Then** the empty-cart state is shown and no stale or previously-cached cart lines are rendered.
7. **Given** a customer who previously added items, **When** the app is closed and reopened, **Then** the Checkout screen shows the persisted cart contents rather than an empty cart.
8. **Given** the customer has items in the cart, **When** they open the Orders screen, **Then** the screen shows the On going / Delivered toggle and the order lists only, with no cart lines, no cart totals and no Place Order control.
9. **Given** the customer has items in the cart, including an unavailable one, **When** they look at the Orders tab, **Then** no cart dot and no cart warning dot are shown, while the tab's ongoing-order badge is unchanged.

---

### User Story 2 - Return to the Menu Screen from Checkout (Priority: P1)

The Checkout screen carries a back button in its header, visually and behaviourally matching the one on the Profile screen. Activating it returns the customer to the Menu screen so they can keep browsing and adding items. Customers can reach the Menu screen again from Checkout with a single visible, labelled control — on both the narrow mobile layout and the wide desktop layout.

**Why this priority**: Acceptance criteria #2 and #3. A dedicated screen that cannot be left is a dead end; the back affordance is what makes the Checkout screen a first-class destination rather than a trap.

**Independent Test**: Open the Checkout destination, activate the back button, and verify the Menu screen is shown with the customer's role preserved and the cart still intact. Repeat on a narrow viewport and on a wide viewport.

**Acceptance Scenarios**:

1. **Given** the Checkout screen is open, **When** the customer looks at the top of the screen, **Then** a back button is present alongside the screen title in the same header arrangement used by the Profile screen.
2. **Given** the Checkout screen is open, **When** the customer activates the back button, **Then** the Menu screen is displayed for the customer's role and the cart contents are unchanged.
3. **Given** the Checkout screen is reached from a previous screen in the navigation history, **When** the customer activates the back button, **Then** the customer returns through the existing navigation history rather than being stranded.
4. **Given** the Checkout screen is opened directly (a web page load or deep link straight to Checkout with no prior screen in the history), **When** the customer activates the back button, **Then** the customer is sent to the Menu screen instead of an empty or broken view.
5. **Given** the back button is rendered as an icon-only control, **When** a screen reader or keyboard-only user reaches it, **Then** the control exposes an accessible name and is reachable in the standard focus order.
6. **Given** the customer is on the Checkout screen, **When** they use the platform's own back gesture or hardware back control, **Then** the outcome matches the in-app back button.

---

### User Story 3 - See Unavailable Cart Items Where They Matter (Priority: P2)

When a cart line refers to a menu item that the canteen has made unavailable, the customer sees that line on the Checkout screen, clearly marked as unavailable and visually de-emphasised, and the order cannot be placed until the problem is resolved. The existing auto-removal of newly unavailable lines and its confirmation notice are unchanged, so this story adds no new removal behaviour. The Menu screen continues to list unavailable items with its existing muted presentation, exactly as today.

**Why this priority**: Acceptance criterion #4. It is the second half of the headline request ("Show unavailable items on the Checkout screen") and it is what stops a customer discovering a blocked order only at the moment they try to pay.

**Independent Test**: Restore a cart that contains a line whose menu item is unavailable, open the Checkout screen, and verify the affected line is shown with the unavailable treatment, its quantity cannot be increased, and Place Order is blocked. Separately, mark a cart item unavailable while the Checkout screen is open and verify the existing removal notice appears and the line leaves the cart.

**Acceptance Scenarios**:

1. **Given** the cart contains a line whose menu item is unavailable, **When** the customer opens the Checkout screen, **Then** that line is displayed with a clearly legible unavailable marker and de-emphasised presentation.
2. **Given** the Checkout screen shows an unavailable line, **When** the customer tries to increase that line's quantity, **Then** the quantity cannot be increased, while removing the line remains possible.
3. **Given** the cart contains at least one unavailable item, **When** the customer views the Checkout screen, **Then** the Place Order control is blocked and the reason is communicated to the customer in plain language.
4. **Given** the customer removes every unavailable line, **When** the cart is otherwise valid, **Then** the Place Order control becomes available again.
5. **Given** a customer views an order they have already placed, **When** they look at that placed order, **Then** its items are not restyled as unavailable based on the menu's current availability.
6. **Given** the cart contains a cart line whose menu item no longer exists at all, **When** the customer opens the Checkout screen, **Then** the line is not presented as a valid orderable item.
7. **Given** a cart line's item is made unavailable at the canteen, **When** the customer is on the Checkout screen, **Then** the line is removed from the cart and the existing confirmation notice naming the removed item or items is shown, exactly as it is today.
8. **Given** a menu item is unavailable, **When** the customer browses the Menu screen, **Then** the item is still listed with its existing muted presentation and "Unavailable" marker and its quantity control remains disabled, exactly as it is today.

---

### User Story 4 - Notification Banner Appears on Checkout (Priority: P2)

The existing "notifications are turned off" banner, with its Enable and dismiss actions, is shown on the Checkout screen under the same conditions it is shown today, so a customer about to place an order is offered the chance to turn order notifications on. The banner does not appear on the Menu screen or anywhere it did not appear before.

**Why this priority**: Acceptance criterion #5. It is a self-contained presentation relocation; it carries no new behaviour beyond where the banner is evaluated and shown.

**Independent Test**: With notifications off and a non-empty cart, open the Checkout screen and verify the banner appears with a working Enable action and a working dismiss action; dismiss it, leave and return, and verify it stays dismissed as it does today.

**Acceptance Scenarios**:

1. **Given** notifications are off, the customer has not opted out, the cart is not empty and the banner has not been dismissed, **When** the customer opens the Checkout screen, **Then** the existing notification banner is displayed.
2. **Given** the banner is displayed, **When** the customer activates Enable, **Then** the existing enable behaviour runs and the banner resolves as it does today.
3. **Given** the banner is displayed, **When** the customer activates its dismiss control, **Then** the banner is hidden and stays hidden on subsequent visits until it is reset by a new order.
4. **Given** the cart is empty, **When** the customer opens the Checkout screen, **Then** the banner is not shown.
5. **Given** notifications are already enabled, or the customer has opted out, **When** the customer opens the Checkout screen, **Then** the banner is not shown.
6. **Given** the customer is on the Menu screen, **When** they browse the menu, **Then** the notification banner is not shown there.

---

### User Story 5 - Use Checkout Reliably on Web and Mobile (Priority: P3)

The Checkout screen behaves consistently on the web (desktop browser) and on Android mobile: the header with its back button, the cart lines, the banner and the Place Order control are all reachable and operable, the layout adapts to narrow and wide viewports, and the existing payment and order-placement flow completes on both.

**Why this priority**: Acceptance criterion #7. It is a cross-cutting quality bar that the P1 stories must also satisfy, called out separately so it is verified explicitly rather than assumed.

**Independent Test**: Run the full add-to-cart → open Checkout → place order journey on a desktop browser and on an Android device, including the platform back control, and confirm both complete without layout or interaction defects.

**Acceptance Scenarios**:

1. **Given** a wide desktop viewport, **When** the customer opens the Checkout screen, **Then** the header, cart content and Place Order control are laid out within the app's standard content width and are fully visible.
2. **Given** a narrow mobile viewport, **When** the customer opens the Checkout screen, **Then** the back button and title remain visible above the content and the cart content scrolls correctly, including long carts.
3. **Given** a keyboard-only user on web, **When** they tab through the Checkout screen, **Then** the back button, quantity steppers, remove controls, banner actions and Place Order control can all be reached and activated.
4. **Given** the customer completes checkout on either platform, **When** payment succeeds, **Then** the existing order is placed, the cart is cleared and the customer is returned to the existing post-order destination.
5. **Given** the customer abandons checkout partway on either platform, **When** they navigate back to the Menu screen, **Then** the cart is still intact and they can resume.

### Edge Cases

- The Checkout destination is opened directly by a web page load or deep link with no prior navigation history.
- The Checkout destination is opened for a user with an empty cart, or for a cart that becomes empty while the screen is open.
- The customer has no items in the cart, so the Menu screen's cart entry point is hidden; the Checkout destination may still be reached by URL.
- A cart line's menu item is marked unavailable, hidden or deleted while the Checkout screen is already open; the existing removal and its confirmation notice take over from the Checkout screen, and the screen must settle on a consistent state afterwards.
- A cart line is already unavailable when the Checkout screen opens, so no removal notice will ever fire for it and the unavailable treatment is the customer's only signal.
- A cart line's menu item is deleted outright, so there is no menu item left to compare against.
- A cart line's quantity drops below the item's required minimum while the screen is open.
- The canteen is paused or resumed while the Checkout screen is open.
- The notification banner is on screen when the customer navigates away and back.
- The customer's session expires or the role in the Checkout destination's context does not match the signed-in role.
- A payment is in progress when the customer attempts to use the back button.
- Cart data has not finished restoring from persisted storage when the Checkout destination first opens.
- The customer reaches the Checkout destination repeatedly, and the back button is pressed repeatedly.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a dedicated Checkout screen that hosts the cart, reachable as its own destination in the navigation stack rather than as a section of another screen.
- **FR-002**: The cart's contents, per-line quantity controls, per-line removal, minimum-quantity warnings, item count, fee disclaimer, order total and Place Order control MUST all be presented on the Checkout screen, preserving their current behaviour and appearance.
- **FR-003**: The Checkout screen MUST be reachable from the Menu screen's existing cart entry point, and the entry point MUST continue to appear only when the cart is non-empty and the customer is not a chef.
- **FR-004**: The Orders screen MUST present order history only; the cart card, the cart empty state and the Place Order control MUST be removed from it, leaving the On going / Delivered toggle and the order lists unchanged. The Checkout screen MUST be the only destination that presents the editable cart.
- **FR-005**: The Orders tab's cart indicator MUST be removed — both the dot shown when the cart has items and the warning dot shown when the cart holds an unavailable item. The tab's existing ongoing-order badge MUST be retained unchanged.
- **FR-006**: The Checkout screen MUST display a back button in a header arrangement visually consistent with the Profile screen's back button, paired with the Checkout screen's title.
- **FR-007**: Activating the Checkout screen's back button MUST navigate the customer to the Menu screen for their role, preserving the cart.
- **FR-008**: The Checkout screen's back button MUST fall back to the Menu screen when there is no prior navigation history, so a direct web page load or deep link into Checkout never leaves the customer on a dead end.
- **FR-009**: The Checkout screen's back button MUST be an icon-only control that exposes an accessible name, is reachable in the standard focus order, and has a touch target that meets the project's existing minimum target size.
- **FR-010**: Platform-level back behaviour (mobile back gesture or hardware back control) MUST produce the same outcome as activating the in-app back button.
- **FR-011**: Cart lines whose menu item is unavailable MUST be displayed on the Checkout screen, marked with a clearly legible unavailable label and a de-emphasised presentation, and MUST NOT be presented as orderable.
- **FR-012**: The quantity control for an unavailable cart line MUST NOT allow increases, while the ability to remove that line MUST remain available.
- **FR-013**: The Place Order control MUST be blocked while the cart contains any unavailable item, and the Checkout screen MUST communicate that reason in plain language.
- **FR-014**: Items in orders the customer has already placed MUST NOT be restyled as unavailable based on the menu's current availability.
- **FR-015**: The Menu screen's presentation of unavailable items MUST remain unchanged: unavailable items stay listed, keep their muted, greyed presentation and "Unavailable" marker, remain unorderable via a disabled quantity control, and are sorted after available items. This feature MUST NOT add, remove or alter any unavailable-item presentation on the Menu screen; criterion #4 is satisfied by confining the cart's unavailable treatment and the order-placement block to the Checkout screen.
- **FR-016**: The existing automatic removal of a cart line when its menu item is made unavailable, together with its confirmation notice, MUST remain unchanged and MUST operate from the Checkout screen.
- **FR-017**: The Checkout screen's unavailable treatment MUST cover a line that was already unavailable when the cart was restored, and a line that becomes unavailable while the screen is open, up to the point at which the existing auto-removal removes it.
- **FR-018**: The existing "notifications are turned off" banner, including its Enable and dismiss actions, MUST be displayed on the Checkout screen.
- **FR-019**: The banner's display conditions, its Enable behaviour, its dismissal persistence and its reset-on-new-order behaviour MUST be unchanged; only the screen on which it is evaluated and displayed changes.
- **FR-020**: The banner MUST NOT be displayed on the Menu screen or on any screen where it is not displayed today.
- **FR-021**: The Checkout screen MUST provide its own empty-cart state when the cart contains no items.
- **FR-022**: Cart contents MUST continue to be restored from persisted storage before the Checkout screen renders, so no empty-cart flash is shown for a customer who has previously added items.
- **FR-023**: The Checkout screen MUST work on web and on Android, adapting its layout to narrow and wide viewports, and the existing checkout and payment flow MUST complete unchanged on both.
- **FR-024**: All user-facing copy introduced by this feature MUST be sourced from the project's shared strings file, including the Checkout screen title and the back button's accessible name.
- **FR-025**: The customer accessing the Checkout destination MUST be a signed-in customer; the destination MUST NOT be reachable by a chef or by a signed-out visitor, and a role mismatch MUST resolve to the customer's own Menu screen.
- **FR-026**: This feature MUST NOT change the cart's data model, its persistence contract, its server synchronisation, or the order and payment records produced by placing an order.
- **FR-027**: The cart's persistence, restoration and post-checkout clearing behaviour MUST remain unchanged as a result of moving the cart between screens.

### Key Entities

- **Checkout Screen**: The dedicated customer-facing destination that presents the cart, the notification banner and the Place Order control, and that carries a back control returning to the Menu screen.
- **Cart Line**: One item in the customer's cart, carrying the item's identity, its unit price and its quantity, plus derived presentation and eligibility state such as whether it is below the required minimum and whether it is unavailable.
- **Unavailable Item**: A menu item that is present in the customer's cart but is not currently orderable because the canteen has made it unavailable. While present it is shown on the Checkout screen, cannot be increased in quantity, and blocks order placement until removed — either by the customer or by the existing automatic removal.
- **Notification Banner**: The pre-existing prompt offering to turn order notifications on, with enable and dismiss actions, shown on the Checkout screen under its existing conditions.
- **Order History**: The customer's placed and delivered orders, shown on the Orders screen, whose items are never restyled by current menu availability.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of customers who activate the Menu screen's cart entry point land on the Checkout screen; no customer reaches a cart rendered inside another screen.
- **SC-002**: Every element of the cart that exists today — quantity increase and decrease, per-line removal, minimum-quantity warnings, item count, fee disclaimer, order total, and Place Order — behaves identically before and after the move, verified for each element on both web and Android.
- **SC-003**: 100% of Checkout screen visits made from the Menu screen, from a direct web link, and from a mobile deep link allow the customer to reach the Menu screen using the visible back control, with no dead ends and no loss of cart contents.
- **SC-004**: The back control on the Checkout screen matches the Profile screen's back control in position, appearance, touch-target size and accessible name, confirmed by a side-by-side comparison.
- **SC-005**: In every case where an unavailable line is present on the Checkout screen — restored cart or a menu change while the screen is open — 100% of those lines are shown with a legible unavailable label and a de-emphasised presentation, and 0% of orders are placed while any unavailable item remains in the cart.
- **SC-006**: The notification banner appears on the Checkout screen under exactly the conditions it does today, verified by replaying each condition, and appears on no screen where it did not previously appear.
- **SC-007**: A customer can go from the Menu screen to placing a paid order via the Checkout screen in no more steps than the previous flow, with no additional confirmation or interstitial screen introduced.
- **SC-008**: The Checkout screen reports no layout, overflow, focus-order or interaction defects on a narrow mobile viewport and on a wide desktop viewport, and the existing payment flow completes on both.
- **SC-009**: A customer with previously added items never sees an empty Checkout screen on entry when their saved cart is available, on either platform.
- **SC-010**: Chefs and signed-out visitors cannot reach the Checkout destination, verified for direct navigation as well as in-app navigation.
- **SC-011**: The automatic removal of a newly unavailable cart line, and its confirmation notice, behave identically before and after the move, verified on both web and Android.
- **SC-012**: The Orders tab shows no cart dot and no cart warning dot in any cart state, and its ongoing-order badge count is identical before and after the move.

## Assumptions

- "Cart" refers to the customer's editable cart, which today is rendered as the "On going" section of the Orders screen. That section is removed; the Orders screen retains only order history, and its On going / Delivered toggle, order lists and chef views are untouched.
- Rejected alternative: keeping the read-only cart summary on the Orders screen. It was dropped in favour of a single cart surface so that item count, totals and order placement cannot diverge between two screens.
- Rejected alternative: keeping the Orders tab's cart dot as a "items waiting at Checkout" signal, or keeping only the unavailable warning dot. Both were dropped because an indicator on a history-only tab would send customers to a screen with no cart; the Menu screen's cart button and the Checkout screen itself already carry that signal.
- Rejected alternative: keeping the full editable cart on the Orders screen alongside Checkout. Two editable views of one cart risk inconsistent state and duplicate Place Order entry points.
- Rejected alternative: keeping a newly unavailable cart line in the cart for the customer to remove. The existing auto-removal and its confirmation notice are kept instead, so acceptance criterion #6 (existing cart behaviour unchanged) takes precedence over criterion #4. The consequence is that the Checkout screen's unavailable treatment is only visible in the window before auto-removal, or for a line that was already unavailable when the cart was restored; the blocked Place Order control remains the primary safeguard against ordering an unavailable item.
- Rejected alternative: auto-remove as today but retain the removed line as a "recently removed" notice. Rejected to keep the removal notice and cart presentation exactly as they are today.
- Rejected alternative: hiding unavailable items from the Menu screen so they appear "only" on Checkout. Rejected because the Menu screen's muted listing is how customers discover that an item they wanted is currently unsellable; criterion #4 is read as scoping the cart's unavailable treatment and the order-placement block to Checkout, not as removing the Menu screen's existing marker.
- Rejected alternative: showing unavailable items on the Menu screen in normal style with no marker. Rejected because it would invite customers to build a cart they cannot check out.
- The Checkout screen is a customer-only destination. The chef kitchen and chef order views stay on the Orders screen exactly as they are.
- The Checkout screen is implemented as its own navigable destination in the same style as Profile — a pushed screen with its own header — rather than as a tab, since the request explicitly asks for a back button that returns to the Menu screen.
- The Menu screen's floating cart entry point keeps its current behaviour and appearance; only its destination changes.
- Existing cart state, its persistence, its server synchronisation, the order-placement request and the payment flow are reused unchanged; this feature is a presentation and navigation change.
- The existing notification banner component, its state machine and its copy are reused unchanged; this feature does not add a second banner or a second enable flow.
- The project's existing theme, typography, spacing, light/dark theming, safe-area handling and shared string catalogue apply to the Checkout screen as they do to the Profile screen.
- The project targets Android and web only; iOS-specific behaviour is out of scope.
- Offline behaviour is unchanged; the existing offline gate continues to apply to every screen.
