# Data Model: Role-Based Menu Screen

**Feature Branch**: `feature/role-based-menu-screen`

## Static Source of Truth

Single module: `client/src/features/menu/data/menuData.ts` (typed constant, no JSON
loader needed). Both roles read the same seed; chef mutations operate on an in-memory
copy created at screen mount.

## Entities

### MenuCategory

```ts
interface MenuCategory {
  id: string;        // slug, e.g. 'breakfast'
  label: string;     // display label from source data ('BREAKFAST')
  emoji: string;     // category icon shown in pills/heading
}
```

### MenuItem

```ts
interface MenuItem {
  id: string;                 // slug of the name, unique
  categoryId: string;         // FK → MenuCategory.id
  name: string;               // cleaned display name
  description: string;        // short seed copy
  price: number;              // INR whole rupees
  imageUrl: null | string;    // always null in this feature → skeleton image
  isAvailable: boolean;       // false = Unavailable state
  minQuantity: number | null; // parsed from "(Min. N)" in the provided names
  isHidden?: boolean;         // chef Hide action (runtime only)
}
```

### CartState

```ts
type CartQuantities = Record<string, number>; // itemId → count, ≥ 0 integers only
```

### Session

```ts
type Session = { role: Role } | null; // resolved once at sign-in
```

## Transformations Applied to User-Provided Data

1. `category_name` → `id` (slugified) + kept as `label`; emoji assigned per category:
   BREAKFAST 🍳 LUNCH 🥗 SNACKS 🍪 VEG CURRIES 🍛 DRINKS 🥤.
2. `"Boiled Egg (Min. 2)"` style names split into `name` + `minQuantity` (display adds
   a small "Min. 2" note so no information is lost).
3. Descriptions authored as one-line seed copy per item.
4. Two items seeded with `isAvailable: false` to exercise the unavailable state.
5. One extra empty category `SPECIALS 🍱` added intentionally to exercise the empty
   state (flagged in spec open questions).

## Category / Item Counts

| Category | Items |
| --- | --- |
| breakfast | 13 (1 unavailable) |
| lunch | 9 |
| snacks | 10 |
| veg-curries | 14 |
| drinks | 13 (1 unavailable) |
| specials | 0 (intentional) |

## State Ownership

| State | Owner | Lifetime |
| --- | --- | --- |
| Seed categories/items | `menuData.ts` | static |
| Working item list | `MenuScreen` useReducer copy | session (resets on reload) |
| Service status Open/Paused | `MenuScreen` state (chef) | session |
| Selected category | `MenuScreen` state | session |
| Cart quantities | `CartContext` provider | app session |
| Session role | `SessionContext` | until sign-out/reload |
