# Implementation Plan: Add Menu Item to Cart (Server Cart)

**Feature Branch**: `feature/add-menu-item-to-cart`
**Spec**: `specs/007-add-menu-item-to-cart/spec.md`
**Data Model**: `specs/007-add-menu-item-to-cart/data-model.md`
**API Contract**: `specs/007-add-menu-item-to-cart/contracts/http-api.md`

## Summary

The stepper UI already works against local state (spec 006). This feature gives every
tap a server life: the client saves each increment to `carts/{uid}` through a new
authenticated endpoint, availability is re-checked against a seeded `menuItems`
collection, failures roll the visible count back with friendly copy, and rapid taps
survive because quantity math runs inside a Firestore transaction.

Sign-in is still the temporary stub owned by another team, so this feature ships the
token *seam* (provider interface + middleware fully tested with mocked tokens); live
end-to-end calls switch on automatically once their real sign-in produces tokens.

## Repository Map (existing → reused)

| Existing asset | Location | Reuse |
| --- | --- | --- |
| Firebase Admin init | `server/src/config/firebase.ts` (`ensureFirebaseAdminApp`) | Auth verification + Firestore |
| Error envelope helpers | `server/src/utils/responses.ts`, `middleware/errorHandler.ts` | Every response |
| Error-code vocabulary | `server/src/types/http.ts`, `client/src/services/api/apiClient.ts` | Extended with `UNAUTHORIZED` only |
| Layered structure | routes → controllers → services → models | New cart files slot in |
| Test conventions | `jest.mock(serviceModule)` + supertest apps | All new suites |
| API client | `client/src/services/api/apiClient.ts` | Gains auth-header seam |
| Cart state | `client/src/features/cart/context/CartContext.tsx` | Gains sync + rollback |
| Static menu source | `client/src/features/menu/data/menuData.ts` | Seed input (single source of truth) |
| Strings centralization | `client/src/constants/strings.json` | `cart.errors.*` copy |

## New Files

```
server/src/
  middleware/requireAuth.ts (+ .test.ts)   # Bearer verifyIdToken -> req.uid, 401s
  types/cart.ts                            # CartItem, CartDocument, CartResponse
  models/menuModel.ts (+ .test.ts)         # getMenuItem(id) over menuItems/{id}
  models/cartModel.ts (+ .test.ts)         # atomic addItem transaction on carts/{uid}
  services/cartService.ts (+ .test.ts)     # validation, typed domain errors, orchestration
  controllers/cartController.ts (+ test)   # HTTP mapping incl. 400/401/404/409/500
scripts/export-menu-seed.mjs               # menuData.ts -> server/scripts/menu-items.json
server/scripts/seed-menu.mjs               # uploads the JSON to Firestore (node, no build)

client/src/
  features/cart/services/cartApi.ts (+ .test.ts)   # POST wrapper, skip-without-token rule
  features/cart/context/CartContext.tsx            # extended (existing file): optimistic sync
```

Modified files: `types/http.ts` (+UNAUTHORIZED), `routes/index.ts` (+route),
`apiClient.ts` (+token provider), `strings.json` (+cart.errors.*),
root `package.json` (+2 npm scripts), `app/_layout.tsx` (+provider wiring only if
missing).

## Server design

1. **requireAuth** — reads `Authorization: Bearer <jwt>`, calls
   `ensureFirebaseAdminApp()` then `getAuth().verifyIdToken(token)`, attaches
   `uid` to the request, `next()`. Missing/malformed/expired/rejected token →
   `401 UNAUTHORIZED` envelope, handler never runs. Verified by mocking
   `firebase-admin/auth` (valid / expired / malformed / missing / thrown).
2. **menuModel.getMenuItem** — `getFirestore().doc('menuItems/{id}').get()` →
   `{ id, name, price, available } | null`. Firestore failures bubble as-is;
   controller maps them to 500 INTERNAL.
3. **cartModel.addItemAtomic(uid, entry)** — `runTransaction`: read
   `carts/{uid}`, find matching itemId → qty+1 else append entry, write back with
   `updatedAt`. Returns the resulting `CartDocument`. Concurrent adds therefore sum,
   never overwrite. Unit tests drive a captured transaction mutator with fake docs.
4. **cartService.addItemToCart(uid, rawItemId)** — trims + validates the id (400),
   loads the menu item (404 when missing, 409 when `available === false`), delegates
   to `cartModel.addItemAtomic`, maps the stored document to the public `CartResponse`.
   Typed errors mirror the `usersService` class pattern
   (`CartValidationError / MenuItemNotFoundError / MenuItemUnavailableError`).
5. **Route** — `POST /api/v1/cart/items`, `requireAuth`, `cartController.addHandler`,
   registered in `createRouter()`. Controller catches typed errors → status codes;
   anything unknown falls through to the global 500 handler.
6. **Seeding** — `scripts/export-menu-seed.mjs` imports the static `MENU_ITEMS`
   through Node's TypeScript stripping (the file only has `import type`) and writes
   normalized `{id,name,price,available}` JSON committed at
   `server/scripts/menu-items.json`; `server/scripts/seed-menu.mjs` uploads it with
   `set(..., { merge: true })`. Regeneration is one npm script each way.

Known trade-off (documented, accepted): availability is checked just before the
transaction, not inside it — a chef flipping availability mid-flight can win by a few
milliseconds. The summary card re-checks at display time anyway.

## Client design

1. **apiClient seam** — module-level `setAuthTokenProvider(fn)`; `request` adds
   `Authorization: Bearer …` whenever the provider yields a non-empty string.
   Provider returning null ⇒ header omitted (pre-auth phase).
2. **SessionContext extension** — state gains `uid: string | null`;
   `getAuthToken()` returns the current stub result (null today, real ID token after
   the other team merges). `_layout.tsx` registers
   `setAuthTokenProvider(session.getAuthToken)` once providers nest.
3. **cartApi.addItemToCart(itemId)** — resolves token; when null returns
   `{ ok: true, synced: false }` (graceful local-only mode, FR-6) so the stub-login
   era never spams errors; otherwise POSTs and maps failures to the existing
   `ApiError` codes verbatim.
4. **CartContext optimistic sync** — `increment` bumps local count instantly, then
   fires the sync; on failure decrements back and stores a message KEY chosen from
   `ApiError.code` (`NETWORK→network`, `CONFLICT→unavailable`, `NOT_FOUND→notFound`,
   `UNAUTHORIZED→auth`, else `network`). Exposes `errorKey` + `dismissError` for the
   upcoming cart screen to render. Decrement stays local until the manage-cart card.
5. **strings.json** — `cart.errors.{network,unavailable,notFound,auth}` written as
   short human sentences ("That item just sold out.", etc.).

## Test strategy (RED first everywhere)

| Suite | Style | Covers |
| --- | --- | --- |
| requireAuth.test.ts | supertest + mocked firebase-admin/auth | all 401 paths + uid pass-through |
| menuModel / cartModel.test.ts | mocked firebase-admin/firestore | reads, transaction math, updatedAt |
| cartService.test.ts | jest.mock both models | 400/404/409 ordering, happy mapping |
| cartController.test.ts | supertest app w/ mocked service | envelope shapes, fall-through 500 |
| app.test.ts addition | full createRouter w/ mocked service | route wired under /api/v1 |
| apiClient.test.ts additions | fetch stub | header present/absent |
| cartApi.test.ts | mocked apiClient | token-skip rule, passthrough |
| CartContext.test.tsx additions | renderer act() flows | optimistic bump, rollback, errorKey mapping |

## Risks / notes

- First real Firestore consumer in the repo — emulator credentials needed for manual
  seeding; CI keeps everything mocked so gates stay hermetic.
- Pre-existing flaky `act()` warnings live in useRegistration tests (not ours); gate
  failures there are not regressions from this branch.
- Node ≥22.6 needs `--experimental-strip-types` for the exporter; local toolchain is
  Node 25 where the flag is default-on.
