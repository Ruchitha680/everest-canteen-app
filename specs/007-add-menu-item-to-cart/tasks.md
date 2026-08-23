# Tasks: Add Menu Item to Cart (Server Cart)

**Feature Branch**: `feature/add-menu-item-to-cart`
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Created**: 2026-08-23

Tests are mandatory for every code task (constitution X); each phase lands as its own
incremental commit with a capital-letter present-tense message.

## File Creation Order

Auth middleware → types → menu seed + model → cart model → service → controller/route
→ client seam → context sync → strings → gates.

---

## Phase 1 — Server auth foundation

- [x] **T001** Add `'UNAUTHORIZED'` to `ApiErrorCode` in `server/src/types/http.ts`;
      add `AuthenticatedRequest` (uid) typing alongside.
- [x] **T002** RED: `middleware/requireAuth.test.ts` — supertest apps hitting a
      guarded probe route; mocked `firebase-admin/auth`: missing header, wrong
      scheme, malformed JWT, verifyIdToken rejection (expired), success passes
      uid via `req.uid`. Verify RED.
- [x] **T003** GREEN: implement `requireAuth.ts` per plan §Server 1. Verify GREEN.

## Phase 2 — Menu seed + shared cart types

- [x] **T004** `scripts/export-menu-seed.mjs` importing static `MENU_ITEMS`
      (type-only imports keep it strip-types safe) writing
      `server/scripts/menu-items.json`; run it once and commit the JSON.
- [x] **T005** `server/scripts/seed-menu.mjs` — minimal admin init from env,
      merge-upload every entry to `menuItems/{id}`; log counts. Manual-run only.
- [x] **T006** npm scripts `menu:export-seed`, `seed:menu` in root package.json;
      README section under Testing/Usage for one-line seeding.
- [x] **T007** `server/src/types/cart.ts` — CartItemEntry / CartDocument /
      CartResponse / AddCartItemRequest per data-model.md (no behaviour).

## Phase 3 — Firestore models (RED→GREEN)

- [x] **T008** RED: `models/menuModel.test.ts` with mocked
      firebase-admin/firestore — found doc maps {id,name,price,available}; missing
      doc → null; SDK throw propagates. Implement `menuModel.ts` GREEN.
- [x] **T009** RED: `models/cartModel.test.ts` — captured transaction mutator:
      empty cart creates qty 1 entry; existing itemId increments without touching
      siblings; updatedAt refreshed; returns resulting document. Implement
      `cartModel.ts` (`addItemAtomic`) GREEN.

## Phase 4 — Service + endpoint

- [x] **T010** RED: `services/cartService.test.ts` (models mocked): trims id,
      blank → CartValidationError; menu miss → MenuItemNotFoundError; unavailable →
      MenuItemUnavailableError; happy path delegates entry {itemId,name,unitPrice}
      and returns mapped CartResponse; model throw bubbles. GREEN: `cartService.ts`.
- [x] **T011** RED: `controllers/cartController.test.ts` (service mocked):
      200 envelope shape, typed errors → 400/404/409, unexpected throw reaches
      global handler as 500 INTERNAL. GREEN: `cartController.ts`.
- [x] **T012** Wire `POST /api/v1/cart/items` through requireAuth in
      `routes/index.ts`; extend `app.test.ts` proving the route exists behind auth
      (401 without token using mocked middleware target, mocked service for 200).
- [x] **T013** Run server gates: `npm run test:server && npm run typecheck:server &&
      npm run lint:server && npm run format:check:server`.

## Phase 5 — Client seam

- [x] **T014** RED: apiClient.test additions — provider set → Authorization header
      sent; provider null → absent; provider swap respected on next call. GREEN:
      `setAuthTokenProvider` in `apiClient.ts`.
- [x] **T015** Extend `SessionContext` with `uid: string | null` and
      `getAuthToken()` (returns null today); update its tests.
- [x] **T016** RED: `cartApi.test.ts` — token-null ⇒ `{ok:true,synced:false}` with
      zero fetches; token present ⇒ POST body {itemId} + passthrough of ApiError.
      GREEN: `features/cart/services/cartApi.ts`.
- [x] **T017** `_layout.tsx`: register provider from session (order-safe if
      SessionProvider already wraps; no-op otherwise). Mount check test stays green.

## Phase 6 — Optimistic sync in CartContext

- [x] **T018** RED: CartContext.test additions — increment bumps immediately while
      sync pending; failed sync rolls back exact amount; errorKey mapping
      NETWORK/CONFLICT/NOT_FOUND/UNAUTHORIZED→keys, unknown→network; dismissError
      clears; decrement untouched by sync. GREEN: extend CartContext (sync skipped
      silently when cartApi reports synced:false).
- [x] **T019** strings.json: add `cart.errors.{unavailable,notFound,auth,network}`;
      delete nothing existing. Type/global.d.ts unaffected (JSON import).

## Phase 7 — Gates & docs

- [x] **T020** Full quality suite both sides: test:client, test:server,
      typecheck(+server), lint(+server), format checks. Fix fallouts only within
      feature scope (pre-existing useRegistration act() warnings are out of scope).
- [x] **T021** Update spec checklists; AGENTS.md SPECKIT pointer moves to this
      plan.md if workflow convention requires; commit sequence reviewed against
      "Implemented …" message standard.

---

## Milestone commits (capital-letter present-tense)

1. `Implemented authenticated request guard for cart API`
2. `Implemented menu seed pipeline and cart types`
3. `Implemented Firestore cart models`
4. `Implemented cart service and endpoint`
5. `Implemented client auth-token seam`
6. `Implemented optimistic cart sync with rollback`
7. `Aligned project docs for server cart feature`
