# Implementation Plan: Chef Order Accept / Cancel (UI) behind a Refund Feature Flag

**Branch**: `feature/implement-refunds-flag`
**Spec**: `specs/015-order-accept-cancel-refund/spec.md`

## Architecture

The flag is **server-owned**. The client never reads it from its bundle, so toggling it does
not require a client rebuild and the two sides can never disagree.

```
Infisical (dev env / prod)  →  REFUND_FEATURE=on
        ↓
Cloud Functions   scripts/write-functions-env.mjs WHITELIST → server/.env
        ↓
server/src/config/env.ts  refundFeatureEnabled()   on|true|1|yes, default off
        ↓
GET /api/v1/config/features   requireAuth   →  { flags: { refundFeature } }
        ↓
client/src/services/featureFlags/  →  FeatureFlagsProvider  →  useFeatureFlags()
        ↓
KitchenOrderList / OrdersScreen  →  showAcceptCancel prop  →  OrderCard
```

`OrderCard` stays a prop-driven presentational component (`showAcceptCancel`, default
`false`) so it never depends on context and remains trivially testable.

## Decisions

| # | Decision | Rationale |
|---|---|---|
| 1 | Flag lives on the server, injected via Infisical | Single source of truth; no build-time/deploy-time desync |
| 2 | `requireAuth` on the flag route | Matches every non-menu route; the payload is needed by customers *and* the chef, so `requireChef` is wrong |
| 3 | No write/toggle endpoint | `process.env` is frozen at cold start; a runtime write returns 200 and changes nothing |
| 4 | Hard-coded allowlist in the controller | Never reflect `process.env`; only derived booleans are emitted (Constitution XIII) |
| 5 | Lenient value parsing (`on\|true\|1\|yes`) | Operator-set via Infisical; a typo must not silently disable a money feature |
| 6 | `useFeatureFlags()` returns a safe default outside a provider | Fails closed and keeps existing screen tests rendering unchanged |
| 7 | Cache-first, revalidate on app foreground | Correct on first paint after the first run; works offline |
| 8 | Reuse the existing `ConfirmDialog` with `variant="delete"` | Zero changes to a shared component; `MenuScreen.tsx:245` already does this |
| 9 | Cancel only from `Confirmed` | Once accepted the chef is committed; matches the agreed product rule |
| 10 | Cancel moves the order to the Cancelled tab | Chef and customer both keep a record, but Ongoing stays reserved for active work |

## Server changes

- `server/src/config/env.ts` — add `refundFeatureEnabled()`; lenient parse, default `false`, never throws
- `server/src/controllers/configController.ts` — `featureFlagsController`; explicit `uid` check, `ok(res, { flags })`
- `server/src/routes/index.ts` — `router.get('/api/v1/config/features', requireAuth, featureFlagsController)`
- `server/src/config.contract.test.ts` — auth + parsing + no-leak tests
- `server/.env.example`, `.env.example` — document `REFUND_FEATURE`
- `scripts/write-functions-env.mjs` — add `REFUND_FEATURE` to `WHITELIST`

`safeguardResponse` and CORS already apply globally (`routes/index.ts:87`, `app.ts:14`); no
change needed.

## Client changes

New global module `client/src/services/featureFlags/`:
`featureFlagsApi.ts`, `featureFlagsStorage.ts` (AsyncStorage `feature.flags.v1`),
`FeatureFlagsContext.tsx` (+ tests). Mounted in `RootLayoutInner` (already inside
`SessionProvider`), revalidated on `AppState` foreground.

Feature work:
- `orders/types.ts` — `OrderStatus = 'Confirmed' | 'Accepted' | 'Done' | 'Cancelled'`
- `orders/services/orderSummaryGuard.ts` — **single** shared `isOrderSummary`, replacing 4 copies
- `OrderCard.tsx` / `.styles.ts` — status-driven action row + 4-way badge
- `kitchen/services/kitchenApi.ts` — `acceptOrder` / `cancelOrder`
- `kitchen/hooks/useKitchenQueueScreen.ts` — `handleAccept` / `handleCancel`, `actingOn`, `pendingCancelOrder`
- `KitchenScreen.tsx` / `KitchenOrderList.tsx` — wiring + `ConfirmDialog`
- `kitchenRealtime.ts` / `kitchenQueueStorage.ts` / `userOrdersStorage.ts` / `orderRealtime.ts` — use the shared guard; Firestore `in` query when the flag is on
- `OrdersScreen.tsx` — ongoing filter includes `Accepted` while the flag is on; cancelled orders belong to the Cancelled tab only (shared `services/orderTabs.ts` partition)
- `constants/strings.json` — new keys, and `orders.confirmed` → `"Placed"`

## Critical risks

1. **The shared guard is a landmine.** `loadUserOrders` returns `null` — discarding the
   customer's entire cached order history — if a *single* element fails `isOrderSummary`
   (`kitchenQueueStorage.ts:53`). All four copies must widen in the same change as the type.
2. **Flag off must be provably inert.** Existing tests assert via the `strings.orders.*`
   constants, so renaming `confirmed` to `"Placed"` does not break them.
3. **Accept/Cancel are not yet wired on the server.** With the flag on they will surface
   `strings.kitchen.acceptFailed` / `cancelFailed`. This is expected and documented in the spec.

## Quality Gates

`npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`,
`npm run lint:client`, `npm run lint:server`, `npm run format:check:client`,
`npm run format:check:server`
