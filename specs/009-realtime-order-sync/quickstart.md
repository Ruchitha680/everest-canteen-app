# Quickstart & Validation Guide: 009-realtime-order-sync

Prove the feature end-to-end: paid orders reach the chef live, Mark as Done
works chef-only, and completion reflects back to the customer.

## Prerequisites

- Node 20, npm workspaces installed (`npm install` at repo root).
- Firebase project with Firestore; Admin credentials available to the server
  via Infisical dev env (existing spec-008 setup).
- Razorpay test keys configured (existing spec-008 setup).
- **One-time setup introduced by this feature**:
  1. Chef account exists in **Firebase Auth** (email/password) matching
     `EXPO_PUBLIC_CHEF_EMAIL` / `EXPO_PUBLIC_CHEF_PASSWORD` — chef sign-in
     now mints a real ID token.
  2. Server env gains required `CHEF_EMAIL` (same address as above).
  3. Firestore doc `config/chefEmail = { "email": "<chef email>" }` seeded
     once (console or script), enabling rules-based chef reads.
  4. Deploy updated `firestore.rules`:
     `firebase deploy --only firestore:rules`.
- Remote sync enabled for web realtime:
  `EXPO_PUBLIC_MENU_REMOTE_SYNC=on`.

## Run

```bash
# API + client together
npm run dev            # server on :3000-ish (local.js), Expo dev server

# Web (chef + customer in two browser profiles/tabs)
#   open the Expo web URL, sign in as chef in one profile, user in another

# Android emulator/device
npm run android --prefix client
```

## Validation scenarios

### S1 — New paid order reaches chef automatically (US1, SC-001)

1. Chef: sign in → Orders tab shows the Kitchen queue (empty state if none).
2. Customer: sign in (separate browser profile / device) → Menu → add items
   → place order → complete Razorpay test payment.
3. **Expect**: order appears in chef's queue within ~5s without any refresh;
   card shows orderId, `2× Steamed Veg Momos` style lines, ₹ total, time,
   customer uid. On Android, arrival within one poll tick (~2s cadence).

### S2 — Mark as Done completes exactly that order (US2, FR-006/008)

1. With ≥2 pending orders, tap Mark as Done on the oldest card.
2. **Expect**: button shows in-flight state; card leaves queue; other cards
   untouched. Tap again quickly / from a second tab on the same order:
   no error surfaced, queue stays correct (409 handled as convergence).

### S3 — Completion failure rolls back (US2 acceptance 2, SC-005)

1. DevTools → Network offline. Tap Mark as Done.
2. **Expect**: card returns to the queue, inline failure notice
   (`kitchen.markDoneFailed`) shown. Go back online, retry → succeeds.

### S4 — Customer sees completion live (US3, SC-002)

1. Customer keeps Orders screen open (On going tab shows the order,
   badge "Confirmed").
2. Chef marks it done.
3. **Expect**: within ~5s badge flips to "Done" and the order moves to the
   Delivered tab (no refresh). Second tab of the same session updates too.
4. Delivered tab now lists it newest-first; empty state gone when at least
   one done order exists.

### S5 — Offline / reconnect convergence (Edge Cases, FR-013/014)

1. Customer goes offline before chef completes their order; chef completes.
2. Customer reconnects and reopens Orders.
3. **Expect**: order shows Done under Delivered and never reverts to
   Confirmed afterwards (cache converges forward only).

### S6 — Chef-only enforcement (FR-007, SC-003)

1. As a signed-in customer, attempt `GET /api/v1/kitchen/orders` and
   `PATCH /api/v1/orders/ORD-XXXX/status` (e.g., via fetch in console with
   your token).
2. **Expect**: 403 FORBIDDEN both times; order unchanged. No Mark-as-Done
   control exists anywhere in the customer UI. Unauthenticated curl → 401.
   Unknown order id (as chef) → 404; repeat-done → 409.

### S7 — Pre-feature orders & canteen pause (Edge Cases)

1. With orders created before this feature (status Confirmed): they appear
   in the chef queue normally and can be completed — no migration needed.
2. Toggle canteen Paused (chef, Menu screen): existing queue stays visible
   and completable.

## Automated checks (Definition of Validated)

```bash
npm run test:client && npm run test:server   # all GREEN incl. new RED→GREEN suites
npm run typecheck && npm run typecheck:server
npm run lint:client && npm run lint:server
npm run format:check:client && npm run format:check:server
```

Server suites prove: transition matrix (200/400/404/409), requireChef
allowlist (case-insensitive email match; missing CHEF_EMAIL config fails
loudly), auth-chain envelopes. Client suites prove: queue rendering +
optimistic rollback, real-status badges, delivered-tab content, storage/
realtime subscription behavior mirroring the spec-007 test styles.

Manual QA is complete when S1–S7 pass on Web and Android.
