---
description: "Task list for feature 011-order-cleanup"
---

# Tasks: Scheduled Completed Order Cleanup

**Input**: Design documents from `/specs/011-order-cleanup/`

**Prerequisites**: plan.md ✅ · spec.md ✅ · research.md ✅ · data-model.md ✅

**Tests**: INCLUDED — constitution Principle X mandates TDD (RED → GREEN → REFACTOR); every phase starts with a RED test batch that must FAIL for the expected reason before its implementation tasks begin.

**Organization**: Tasks grouped by phase (Setup → Foundational → Scheduled Function → Polish).

## Format: `[ID] [P?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- Exact file paths included in every description

## Path Conventions

Monorepo per plan.md: `server/` (Express + Firebase Functions + TS). All paths below are repo-root relative.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Model layer for Done order queries.

- [ ] T001 [P] RED: write failing test in server/src/models/orderModel.test.ts — `listDoneOrdersForDeletion()` returns only `status:'Done'` documents limited to a configurable batch size; returns empty array when no Done orders exist
- [ ] T002 GREEN: add `listDoneOrdersForDeletion(limit: number)` to server/src/models/orderModel.ts — queries `where('status', '==', 'Done').limit(limit)`, returns array of Firestore document references (not full documents — we only need IDs for batch delete); make T001 pass

**Checkpoint**: Model layer can fetch Done orders for deletion.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core cleanup service with batch delete logic. Nothing in the scheduled function works without this.

**⚠️ CRITICAL**: No scheduled function work may start until this phase is complete.

- [ ] T003 [P] RED: write failing tests in server/src/services/cleanupService.test.ts — `cleanupDoneOrders()` returns `{ deleted: number }` count; handles zero Done orders (returns `{ deleted: 0 }`); deletes in batches of 500; partial batch failure logs error but continues; mock Firestore batch operations
- [ ] T004 GREEN: implement `cleanupDoneOrders()` in server/src/services/cleanupService.ts — query Done orders via T002, delete in batches of 500 using `db.batch()`, use `Promise.allSettled` for batch execution, log errors for failed batches, return total deleted count; make T003 pass

**Checkpoint**: Cleanup service can delete Done orders in batches with error handling.

---

## Phase 3: Scheduled Function Export

**Purpose**: Wire the cleanup service to Firebase Cloud Scheduler at 10:00 PM IST.

- [ ] T005 [P] RED: write failing test for the scheduled function export in server/src/functions.test.ts — verify `scheduledCleanup` is exported; verify it's configured with the correct cron expression; verify it calls `cleanupDoneOrders`
- [ ] T006 GREEN: extend server/src/functions.ts — import `onSchedule` from `firebase-functions/v2/scheduler`, import `cleanupDoneOrders` from `./services/cleanupService`, export `scheduledCleanup = onSchedule({ schedule: '30 16 * * *', timeZone: 'Asia/Kolkata' }, async () => { const result = await cleanupDoneOrders(); console.log(`Cleanup complete: ${result.deleted} orders deleted`); }); make T005 pass

**Checkpoint**: Scheduled function is exported and configured for 10:00 PM IST daily.

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Quality gates and documentation.

- [ ] T007 [P] Update the active-feature pointer in AGENTS.md (`<!-- SPECKIT START -->` block) from specs/009-realtime-order-sync/plan.md to specs/011-order-cleanup/plan.md
- [ ] T008 Run ALL quality gates and fix fallout: `npm run test:server` · `npm run typecheck:server` · `npm run lint:server` · `npm run format:check:server`
- [ ] T009 Execute quickstart.md validation scenarios S1–S3 manually; record results

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on T002 (model query); BLOCKS scheduled function
- **Scheduled Function (Phase 3)**: Depends on T004 (cleanup service)
- **Polish (Phase 4)**: Depends on all previous phases complete

### Within Each Phase

1. RED tests first — confirm each fails for the expected reason
2. GREEN implementation — make tests pass
3. REFACTOR — clean up while keeping tests green

### Parallel Opportunities

- T001 and T003 can run in parallel (different files)
- T005 and T007 can run in parallel (different files)
- T008 and T009 can run in parallel (different concerns)

## Notes

- Commit after each task or logical group using convention: `Implemented <thing>` / `Fixed <thing>` (constitution)
- Avoid: editing the same file in parallel tasks; skipping RED confirmation
- Client-side changes: NONE — existing onSnapshot handles deletions automatically
