# Pre-Implementation Checklist: 011-order-cleanup

**Purpose**: Verify all prerequisites and constraints before starting implementation.
**Created**: 2026-08-25
**Feature**: [spec.md](../spec.md)

## Constitution Compliance

- [x] CHK001 Client/server separation (Principle I) — cleanup runs server-side only; no client secrets exposed
- [x] CHK002 Platform scope Android+Web (Principle II) — no platform-specific changes needed
- [x] CHK003 Expo Router routing-only `app/` (Principle III) — no new route files
- [x] CHK004 Feature-based architecture (Principle IV) — server-side only; no new client features
- [x] CHK005 Component structure (Principle V) — no new components
- [x] CHK006 TypeScript strictness (Principle VI) — cleanup service uses existing types
- [x] CHK007 Centralized strings (Principle VII) — no new user-facing strings
- [x] CHK008 Styling/theming (Principle VIII) — no UI changes
- [x] CHK009 Backend layered architecture (Principle IX) — new service in existing services/ layer
- [x] CHK010 TDD mandatory (Principle X) — RED→GREEN→REFACTOR for cleanup service
- [x] CHK011 Testing standards (Principle XI) — behavior tests for cleanup logic
- [x] CHK012 Code quality (Principle XII) — minimal changes, reuse existing patterns
- [x] CHK013 Security (Principle XIII) — no secrets exposed; Firebase Admin SDK only

## Technical Prerequisites

- [x] CHK014 Firebase Cloud Functions v2 `onSchedule` available in firebase-functions package
- [x] CHK015 Firebase Admin SDK initialized (existing `config/firebase.ts`)
- [x] CHK016 Existing order model has query patterns to extend
- [x] CHK017 `functions.ts` exports scheduled function alongside existing `api`
- [x] CHK018 `firebase.json` configured for Functions deployment

## Risk Assessment

- [x] CHK019 `onSchedule` trigger type verified in firebase-functions v2 docs
- [x] CHK020 Firestore batch delete limits (500 ops/batch) handle expected order volumes
- [x] CHK021 IST timezone string `Asia/Kolkata` verified correct
