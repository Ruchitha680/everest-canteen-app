# Quickstart & Validation Guide: 011-order-cleanup

Prove the cleanup feature works: Done orders are deleted at 10:00 PM IST,
Confirmed orders remain, and client views update automatically.

## Prerequisites

- Node 22, npm workspaces installed (`npm install` at repo root).
- Firebase project with Firestore; Admin credentials available to the server
  via Infisical dev env (existing setup).
- Firebase Functions deployed with the new `scheduledCleanup` export.

## Run

```bash
# Local development (test cleanup logic directly)
npm run dev            # server on :3000-ish (local.js), Expo dev server

# Deploy to Firebase (for scheduled execution)
firebase deploy --only functions

# Web (verify client views update after cleanup)
#   open the Expo web URL, sign in as user or chef
```

## Validation scenarios

### S1 — Done orders are deleted at scheduled time (FR-001, FR-003)

1. Create several orders and mark them as Done (via chef Mark-as-Done).
2. Wait for 10:00 PM IST (or manually trigger the function via Firebase Console).
3. **Expect**: all Done orders are deleted from Firestore. Confirmed orders remain.
4. Check Firestore console: `orders` collection should have zero `status: 'Done'` documents.

### S2 — Confirmed orders are never affected (FR-004)

1. Have at least one order with status `'Confirmed'` in Firestore.
2. Run the cleanup function.
3. **Expect**: the Confirmed order is untouched — same document, same data.

### S3 — Zero Done orders handled gracefully (FR-005)

1. Ensure no Done orders exist (all are either Confirmed or already cleaned).
2. Run the cleanup function.
3. **Expect**: function completes with `{ deleted: 0 }`, no errors logged.

### S4 — Client views update automatically (FR-008)

1. Open User's Orders screen (Delivered tab shows Done orders).
2. Open Chef's Kitchen screen (Delivered tab shows Done orders).
3. Trigger the cleanup function.
4. **Expect**: within ~5 seconds, both screens show empty Delivered tabs (or only
   orders marked Done after the cleanup). No refresh required.

### S5 — Partial failure handling (FR-006)

1. (Manual) Simulate a Firestore batch failure (e.g., via mock in tests).
2. Run the cleanup function.
3. **Expect**: failed batches are logged, remaining batches continue processing,
   function completes without crashing.

## Automated checks (Definition of Validated)

```bash
npm run test:server           # all GREEN incl. new cleanup service tests
npm run typecheck:server
npm run lint:server
npm run format:check:server
```

Server suites prove: cleanup service deletes only Done orders, handles zero
results, handles batch failures gracefully, scheduled function is exported
with correct cron expression.

Manual QA is complete when S1–S5 pass.
