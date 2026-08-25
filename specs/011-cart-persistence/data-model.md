# Data Model: Cart Persistence

**Feature**: 011-cart-persistence
**Date**: 2026-08-25

## Entities

### CartQuantitiesMap

The core data being persisted. A dictionary mapping menu item IDs to non-negative integer quantities.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `[itemId]` | `string` | Non-empty string | Menu item identifier (key) |
| `[itemId]` value | `number` | Finite, non-negative integer, `>= 0` | Quantity of this item in the cart |

**Shape**: `Record<string, number>` (TypeScript alias: `CartQuantities`)

**Validation rules** (shape-only, per clarification):
- Must be a plain JSON object (not array, not null, not primitive)
- Every key must be a string
- Every value must satisfy `typeof value === 'number' && Number.isFinite(value) && value >= 0`
- Any violation → fall back to empty cart `{}`

### StorageKey

The AsyncStorage key string, namespaced per user.

| Context | Key Format | Example |
|---------|------------|---------|
| Authenticated user | `cart:{uid}` | `cart:abc123def456` |
| Guest (no auth) | `cart:guest` | `cart:guest` |

**Construction**: Read `user.uid` from `useSession()` context. If null, use `cart:guest`.

### PersistedCartRecord

The JSON-serialized form written to AsyncStorage.

```
JSON.stringify(quantities)  →  '{"item-1":3,"item-2":1}'
```

**Read path**: `AsyncStorage.getItem(key)` → `JSON.parse(raw)` → shape validation → `CartQuantities` or `null`

**Write path**: `CartQuantities` → `JSON.stringify(quantities)` → `AsyncStorage.setItem(key, json)`

## State Transitions

```
[App Mount]
    │
    ▼
CartProvider mounts
    │
    ├─ useState({})  ← initializes empty
    │
    ├─ useEffect runs:
    │   ├─ AsyncStorage.getItem(cart:{uid})
    │   ├─ validate shape
    │   ├─ valid? → setQuantities(hydrated)
    │   └─ invalid/null? → keep empty {}
    │
    ▼
[Cart Ready]  ← no visible loading state; font gate masks timing
    │
    ├─ User increments item
    │   ├─ setQuantities(updated)  ← in-memory
    │   └─ useEffect debounce:
    │       ├─ AsyncStorage.setItem(cart:{uid}, JSON)
    │       └─ setCart(quantities)  ← server sync (existing)
    │
    ├─ User clears cart
    │   ├─ setQuantities({})
    │   └─ useEffect debounce:
    │       └─ AsyncStorage.setItem(cart:{uid}, '{}')
    │
    └─ User completes checkout
        ├─ reset()  ← sets quantities to {}
        └─ useEffect debounce:
            └─ AsyncStorage.setItem(cart:{uid}, '{}')
```

## Relationships

```
SessionContext (parent)
  └─ provides: user.uid
       │
       └─ CartProvider (child, wraps inside SessionProvider)
            ├─ reads: user.uid from useSession()
            ├─ reads: AsyncStorage[cart:{uid}] on mount
            └─ writes: AsyncStorage[cart:{uid}] on every mutation (debounced)
```

No new database tables, Firestore documents, or API contracts are introduced. This feature operates entirely within client-side local storage.
