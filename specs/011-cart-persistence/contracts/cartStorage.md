# Contract: cartStorage.ts Internal Interface

**Feature**: 011-cart-persistence
**Date**: 2026-08-25

This feature has no external API contracts. The only interface is the internal
module contract consumed by `CartContext.tsx`.

## Module: `client/src/features/cart/services/cartStorage.ts`

### `loadCartQuantities(userId: string | null): Promise<CartQuantities>`

Reads the persisted cart from AsyncStorage for the given user.

| Parameter | Type | Description |
|-----------|------|-------------|
| `userId` | `string \| null` | Firebase UID of the signed-in user, or `null` for guest |

| Return | Description |
|--------|-------------|
| `CartQuantities` | Validated cart map (`Record<string, number>`) |
| `{}` | Empty cart on null storage, invalid JSON, or shape mismatch |

**Behavior**:
1. Construct key: `userId ? \`cart:${userId}\` : 'cart:guest'`
2. `AsyncStorage.getItem(key)` — catch returns `{}`
3. `JSON.parse(raw)` — catch returns `{}`
4. Validate shape (plain object, all values finite non-negative integers) — fail returns `{}`
5. Return validated `CartQuantities`

### `saveCartQuantities(userId: string | null, quantities: CartQuantities): Promise<void>`

Writes the cart to AsyncStorage for the given user.

| Parameter | Type | Description |
|-----------|------|-------------|
| `userId` | `string \| null` | Firebase UID or `null` for guest |
| `quantities` | `CartQuantities` | The cart map to persist |

| Return | Description |
|--------|-------------|
| `void` | Always resolves (errors swallowed) |

**Behavior**:
1. Construct key: `userId ? \`cart:${userId}\` : 'cart:guest'`
2. `AsyncStorage.setItem(key, JSON.stringify(quantities))` — catch swallows error

### `clearCartQuantities(userId: string | null): Promise<void>`

Removes the persisted cart for the given user.

| Parameter | Type | Description |
|-----------|------|-------------|
| `userId` | `string \| null` | Firebase UID or `null` for guest |

| Return | Description |
|--------|-------------|
| `void` | Always resolves (errors swallowed) |

**Behavior**:
1. Construct key: `userId ? \`cart:${userId}\` : 'cart:guest'`
2. `AsyncStorage.removeItem(key)` — catch swallows error

### `isValidCartQuantities(value: unknown): value is CartQuantities`

Shape-only type guard for stored JSON.

| Parameter | Type | Description |
|-----------|------|-------------|
| `value` | `unknown` | Parsed JSON to validate |

| Return | Description |
|--------|-------------|
| `true` | Value is a plain object with string keys and finite non-negative integer values |
| `false` | Any shape violation |

**Validation logic**:
1. `typeof value === 'object' && value !== null` — must be object
2. `!Array.isArray(value)` — must not be array
3. `Object.values(value).every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0)` — all values valid
