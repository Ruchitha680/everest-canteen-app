# Quickstart Validation: Cart Persistence

**Feature**: 011-cart-persistence
**Date**: 2026-08-25

## Prerequisites

- Node.js >= 22
- Dependencies installed: `npm install`
- Infisical CLI configured (for web dev server)

## Validation Scenarios

### Scenario 1: Cart survives page refresh (Web)

```bash
npm run web:infisical
# Open http://localhost:8081
# 1. Sign in → add 2 items to cart (quantities > 0)
# 2. Refresh the browser (Cmd+R / Ctrl+R)
# 3. Navigate to Orders tab
```

**Expected**: Both items appear with their exact quantities. No flash of empty cart.

### Scenario 2: Cart survives app restart (Android)

```bash
npx expo start --android
# 1. Sign in → add 3 items to cart
# 2. Force-close the app (swipe away from recents)
# 3. Reopen the app → navigate to Orders tab
```

**Expected**: All 3 items with correct quantities restored.

### Scenario 3: Clear cart persists

```bash
# 1. Add items to cart
# 2. Navigate to Orders → tap "Clear Cart"
# 3. Force-close and reopen
```

**Expected**: Cart is empty on restart.

### Scenario 4: Checkout clears persisted cart

```bash
# 1. Add items → place order → complete payment
# 2. Force-close and reopen
```

**Expected**: Cart is empty after checkout.

### Scenario 5: Per-user isolation

```bash
# 1. Sign in as User A → add items → sign out
# 2. Sign in as User B → navigate to Orders
# 3. Sign out → sign in as User A → navigate to Orders
```

**Expected**: User B sees empty cart. User A sees their original items.

### Scenario 6: Malformed storage data

```bash
# In browser DevTools console:
localStorage.setItem('cart:guest', 'NOT_JSON{{{')
# Refresh the page
```

**Expected**: Cart loads as empty. No crash, no error screen.

### Scenario 7: Wrong data type in storage

```bash
# In browser DevTools console:
localStorage.setItem('cart:guest', '{"item-1":"not_a_number"}')
# Refresh the page
```

**Expected**: Cart loads as empty. No crash.

### Scenario 8: Offline persistence

```bash
# 1. Go offline (airplane mode or DevTools network throttle)
# 2. Add items to cart
# 3. Force-close and reopen (still offline)
# 4. Navigate to Orders
```

**Expected**: Cart items restored from local storage.

### Scenario 9: Rapid quantity stepper (debounce)

```bash
# 1. On Menu screen, tap the + button on an item 10 times rapidly
# 2. Check AsyncStorage key (DevTools or AsyncStorage viewer)
```

**Expected**: Storage contains `{itemId: 10}` after debounce. Not 10 separate writes.

## Automated Tests

```bash
npm run test:client -- --testPathPattern=cart
```

**Expected test cases**:
- Cart persistence: add item → provider remounts → quantities restored
- Malformed JSON → empty cart fallback
- Wrong-type values → empty cart fallback
- Empty/null storage → empty cart
- Per-user key isolation (different userId → different storage keys)
- Clear cart removes persisted data
- Debounced write captures final state
