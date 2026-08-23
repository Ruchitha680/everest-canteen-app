# Data Model: Add Menu Item to Cart (Server Cart)

**Feature Branch**: `feature/add-menu-item-to-cart`

## Firestore collections (first real usage in the repo)

### menuItems/{itemId} — read-only for this feature

Seeded from the static source of truth (`client/src/features/menu/data/menuData.ts`)
via the export + seed scripts. The chef CRUD story will own writes later.

```ts
interface MenuItemDocument {
  name: string;      // display name ('Masala Maggi')
  price: number;     // INR whole rupees, integer
  available: boolean; // false = chef paused the item
}
```

- Document id equals the static slug (`breakfast-masala-maggi`, …) so client and
  server never disagree about identity.
- Fields intentionally narrow: description/image/category stay client-side concerns;
  the cart only needs identity, price snapshotting, and availability.

### carts/{uid}

One document per authenticated identity. Created lazily on first add.

```ts
interface CartItemEntry {
  itemId: string;    // FK -> menuItems/{id} slug
  name: string;      // snapshot at add time (summary renders without joins)
  unitPrice: number; // snapshot at add time, INR integer
  qty: number;       // integer >= 1; increments only in this feature
}

interface CartDocument {
  items: CartItemEntry[]; // unique by itemId — enforced by transaction logic
  updatedAt: number;      // epoch millis, refreshed on every successful write
}
```

- No subcollections, no per-item docs: canteen carts are small (tens), array-in-doc
  keeps reads single-round-trip and transactions simple.
- Quantities are integers ≥ 1; zero means "remove", which is a later card's concern.

## Request / response types (shared vocabulary)

```ts
// server/src/types/cart.ts — mirrored on the client as local interfaces
interface AddCartItemRequest { itemId: string }
interface CartResponse {
  cart: {
    items: Array<{ itemId: string; name: string; unitPrice: number; qty: number }>;
    updatedAt: number;
  };
}
```

## Error-code union change

`ApiErrorCode` gains one member on both sides:

```
'UNAUTHORIZED'   // 401 missing/invalid/expired Bearer token
```

Existing members reused: `VALIDATION` (400), `NOT_FOUND` (404), `CONFLICT` (409),
`INTERNAL` (500); client-local `NETWORK` (transport) unchanged.

## Invariants

1. One entry per itemId inside `items[]` — the transaction is the only writer.
2. A request can never address another user's cart: uid comes from the verified
   token, never from payload or query.
3. Client-visible counts may drift for the duration of one failed round-trip, then
   roll back — they are never silently persisted wrong server-side.
