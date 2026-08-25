# Research & Decisions: 011-order-cleanup

Feature: Scheduled completed order cleanup at 10:00 PM IST (see [spec.md](./spec.md)).

Format: numbered decisions with Decision / Rationale / Alternatives considered.
All findings verified against the codebase on 2026-08-25.

---

## R1 — Firebase Cloud Scheduler for 10:00 PM IST trigger

**Decision**: Use `onSchedule` from `firebase-functions/v2/scheduler` with a cron expression `'30 16 * * *'` (UTC) = 10:00 PM IST. The function is exported from `server/src/functions.ts` alongside the existing `api` export.

**Rationale**: Firebase Cloud Scheduler is the native way to run periodic tasks on Firebase Functions. No new infrastructure needed. The `onSchedule` trigger handles timezone conversion via the cron expression. IST = UTC+5:30, so 10:00 PM IST = 16:30 UTC.

**Alternatives considered**:
- *Google Cloud Scheduler via HTTP*: More complex setup, requires separate GCP project config.
- *Client-side timer*: Inconsistent across devices, only works when app is open.
- *Firestore TTL*: Not available for arbitrary field-based deletion.

---

## R2 — Hard delete via Firestore batch operations

**Decision**: Query all `status == 'Done'` orders, then delete them in batches of 500 (Firestore batch limit). Use `Promise.allSettled` to handle partial failures gracefully — log errors but continue processing remaining batches.

**Rationale**: Hard delete is the simplest approach and matches the user's "no history needed" decision. Batched deletes respect Firestore's 500-operation limit per batch. `Promise.allSettled` ensures one failed batch doesn't kill the entire cleanup.

**Alternatives considered**:
- *Single-document deletes*: Works but inefficient for large volumes; no batching benefit.
- *Soft delete (add status: 'Archived')*: Rejected per user decision — no history needed.
- *Firestore TTL on createdAt*: Would delete ALL orders (including Confirmed) after a fixed period, not just Done ones at a specific time.

---

## R3 — No client-side changes needed

**Decision**: The existing Firestore `onSnapshot` subscriptions in `userOrdersStorage.ts` and `kitchenQueueStorage.ts` will automatically detect document deletions and update the UI. No client code changes required.

**Rationale**: Firestore's real-time protocol delivers document deletions to active listeners. The existing sync machinery already handles snapshot events including deletions. This is the cleanest approach — the cleanup is invisible to clients.

**Alternatives considered**:
- *Client-side filtering after 10 PM*: More complex, inconsistent, requires client changes.
- *New API endpoint for cleanup status*: Unnecessary complexity.
