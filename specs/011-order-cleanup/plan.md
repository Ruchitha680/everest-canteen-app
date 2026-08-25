# Implementation Plan: Scheduled Completed Order Cleanup

**Branch**: `011-order-cleanup` | **Date**: 2026-08-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-order-cleanup/spec.md`

## Summary

A server-side Firebase Cloud Scheduler function runs daily at 10:00 PM IST and permanently deletes all Firestore `orders` documents with `status == 'Done'`. Ongoing (`Confirmed`) orders are never touched. The existing client-side Firestore `onSnapshot` subscriptions automatically reflect the deletions — zero client code changes required.

## Technical Context

**Language/Version**: TypeScript 6.x (strict) — Node.js 22 + Express 5.1 on Firebase Functions v2 (server only)

**Primary Dependencies**: firebase-functions v2 (`onSchedule` trigger), firebase-admin (Firestore batch operations). No new npm dependencies.

**Storage**: Firestore `orders` collection — read via Admin SDK, batch delete by `status == 'Done'`

**Testing**: Jest (node environment) — unit tests for cleanup service; contract tests for scheduled function behavior

**Target Platform**: Server only (Firebase Cloud Functions); no client changes

**Project Type**: Mobile + API monorepo — this feature touches `server/` only

**Performance Goals**: Cleanup completes within 60 seconds for expected volumes (~100s of Done orders per day)

**Constraints**: Must not affect ongoing orders; must handle zero Done orders gracefully; must use batched deletes to respect Firestore limits

**Scale/Scope**: Single canteen, ~100s of users, ~10s-100s of Done orders per day to clean

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Rationale |
|-----------|--------|-----------|
| I. Client/Server Separation | PASS | Cleanup runs entirely server-side; no client changes |
| II. Platform Scope | PASS | No platform-specific code; server-only feature |
| III. Expo Router | PASS | No new route files |
| IV. Feature-Based Architecture | PASS | Server service layer (Principle IX pattern) |
| V. Component Structure | PASS | No new components |
| VI. TypeScript Strictness | PASS | Reuses existing `OrderStatus` type |
| VII. Centralized Strings | PASS | No new user-facing strings |
| VIII. Styling/Theming | PASS | No UI changes |
| IX. Backend Layered Architecture | PASS | New service in existing services/ layer |
| X. TDD | PASS | RED→GREEN→REFACTOR for cleanup service |
| XI. Testing Standards | PASS | Behavior tests for cleanup logic |
| XII. Code Quality | PASS | Minimal changes, no unrelated refactoring |
| XIII. Security | PASS | No secrets exposed; Admin SDK only |

**Gate result: PASS (13/13).**

## Project Structure

### Documentation (this feature)

```text
specs/011-order-cleanup/
├── spec.md              # Feature specification
├── plan.md              # This file
├── research.md          # Research decisions
├── data-model.md        # Data model changes
├── quickstart.md        # Validation guide
├── contracts/
│   └── http-api.md      # No new endpoints (scheduled function, not API)
├── checklists/
│   └── checklist.md     # Pre-implementation checklist
└── tasks.md             # Task breakdown
```

### Source Code (repository root)

```text
server/
├── src/
│   ├── functions.ts                          # EXTEND: add scheduledCleanup function export
│   ├── services/
│   │   ├── cleanupService.ts                 # NEW: order cleanup logic
│   │   └── cleanupService.test.ts            # NEW: TDD tests
│   └── models/
│       └── orderModel.ts                     # EXTEND: add listDoneOrdersForDeletion() batch query
├── test additions:                           # Extend existing tests if needed
└── firebase.json                             # No changes needed (functions config already present)

# No client changes (existing onSnapshot handles deletions automatically)
```

**Structure Decision**: Server-side only feature. One new service file (`cleanupService.ts`) with its tests, one new export in `functions.ts`. The cleanup logic lives in the services layer (Principle IX). No new routes, controllers, or client code.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations.
