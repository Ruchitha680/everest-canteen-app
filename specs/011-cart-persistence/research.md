# Research: Cart Persistence

**Feature**: 011-cart-persistence
**Date**: 2026-08-25

## R1: AsyncStorage vs MMKV for cart persistence

**Decision**: Use AsyncStorage (already a dependency).

**Rationale**: `@react-native-async-storage/async-storage` 2.2.0 is already installed and used by 4 other features (`menuStorage.ts`, `canteenStatusStorage.ts`, `userOrdersStorage.ts`, `kitchenQueueStorage.ts`). The cart data is a small `Record<string, number>` (< 1KB typically), so AsyncStorage's performance is more than adequate. The existing load/save pattern with error swallowing is well-established in the codebase.

**Alternatives considered**:
- **MMKV** (`react-native-mmkv`): Faster (synchronous, ~30x), but would add a new dependency and diverge from the established AsyncStorage pattern. Not justified for a small key-value map that writes are debounced on.
- **localStorage (web only)**: Would require platform branching; AsyncStorage handles both Android and web uniformly.

## R2: Hydration strategy — how to load cart on mount without flash

**Decision**: Silent async hydration during the font-loading gate window.

**Rationale**: The root layout (`_layout.tsx`) returns `null` until fonts load (typically 200-500ms on first load). AsyncStorage.getItem for a small payload completes in < 50ms on device. By initiating the AsyncStorage read inside a `useEffect` in CartProvider and storing the result in a ref that `useState` reads on first render, the hydration completes before the font gate lifts and any cart-consuming screen renders. No loading state is added to CartValue (FR-011).

**Implementation pattern**:
1. CartProvider initializes `useState` with an empty `CartQuantities` (existing behavior).
2. A `useEffect` on mount reads from AsyncStorage using the user-namespaced key.
3. On successful read + validation, `setQuantities(hydrated)` is called.
4. The font-loading gate in `_layout.tsx` ensures no screen renders until fonts (and hydration) complete.

**Alternatives considered**:
- **Add `isHydrating` to CartValue**: Rejected per clarification — violates FR-011, requires updating all consuming screens.
- **React Suspense**: Would require an error boundary and a Promise-based initializer; overengineered for a sub-50ms operation.
- **Synchronous read (MMKV)**: Would work but requires adding MMKV dependency; not justified.

## R3: Debounced write mechanism

**Decision**: Share the existing `CART_SYNC_DEBOUNCE_MS` (300ms) debounce window for both server sync and local persistence writes.

**Rationale**: The existing `useEffect` in CartContext already debounces server sync at 300ms. Local persistence can piggyback on the same `quantities` state change without adding a second debounce timer. A separate `useEffect` watches `quantities` and writes to AsyncStorage after the same debounce window. This avoids double-debouncing and keeps the two persistence concerns (local + server) independent but coordinated.

**Implementation**: A new `useEffect` that:
1. Watches `quantities` state.
2. Debounces at 300ms (using a `setTimeout` ref, matching the existing pattern).
3. Calls `saveCartQuantities(userId, quantities)` on fire.
4. Cleans up the timer on unmount.

## R4: User-namespaced storage key

**Decision**: Read `user.uid` from `useSession()` (available because CartProvider is inside SessionProvider in `_layout.tsx`). Construct key as `cart:{uid}` for authenticated users, `cart:guest` for null uid.

**Rationale**: The session context is already a parent of CartProvider. The `uid` getter on SessionValue is synchronous (reads `getFirebaseAuth().currentUser?.uid`). No new coupling is introduced — CartProvider already imports from the auth/Firebase layer for server sync.

**Alternatives considered**:
- **Pass userId as a prop**: Would require changing CartProvider's call site in `_layout.tsx`; less clean than reading from context.
- **Read Firebase Auth directly**: The session context already wraps this; duplicating the read adds fragility.

## R5: Shape-only validation approach

**Decision**: Validate stored JSON as `Record<string, number>` where every value is a finite non-negative integer. No menu cross-reference.

**Rationale**: Per clarification, stale item IDs remain in the cart. The validation is a simple type guard:
1. Parse JSON (catch → return null).
2. Check result is a plain object (not array, not null).
3. Check every value is `typeof === 'number'`, `Number.isFinite(value)`, and `value >= 0`.
4. Any failure → return null (empty cart fallback).

This matches the `isOrderSummary` pattern in `userOrdersStorage.ts` (line 25-39) — a standalone type-guard function.

## R6: Sign-out and namespace transition

**Decision**: Cart is cleared in-memory on sign-out (existing behavior via session change). The persisted cart for the outgoing user stays under their `cart:{uid}` key and is never exposed to the next user. The incoming user loads from their own key (or `cart:guest`).

**Rationale**: Sign-out triggers `clearSession()` in SessionContext, which sets `user: null`. CartProvider's hydration `useEffect` does NOT re-run on user change (it only runs on mount). This is correct because:
- The in-memory cart is already cleared by the session change (the `reset()` call happens in the sign-out flow).
- The next sign-in triggers a fresh mount or the user navigates to the menu, which re-renders with the new session.
- The namespace switch is handled at the next hydration point (app restart or page refresh).

For a more seamless in-session namespace switch (sign-out → sign-in without restart), the existing server-sync `useEffect` already handles the cart server-side. Local persistence is a best-effort cache that reconciles on restart.
