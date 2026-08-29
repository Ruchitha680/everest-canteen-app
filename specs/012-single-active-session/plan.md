# Implementation Plan: Single Active Session

**Branch**: `012-single-active-session` | **Date**: 2026-08-26 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/012-single-active-session/spec.md`

## Summary

Restrict each user to one active login session at a time across browser windows/tabs. On login, detect existing sessions and present a conflict prompt (Continue Here / Go Back). Continue Here invalidates the old session and registers the new one; Go Back cancels the login. Cross-tab invalidation is propagated via localStorage `storage` events (the established codebase pattern) with server-side session records in Firestore as the source of truth.

## Technical Context

**Language/Version**: TypeScript 6.0, ES2022 target, Node.js 22+ (server), Expo SDK 57 (client)

**Primary Dependencies**: React 19, React Native 0.86, React Native Web 0.21, Expo Router 57, Express 5.1, Firebase Auth 12.18 (client), Firebase Admin 12.7 (server), Firestore (named `canteen` database)

**Storage**: Firestore (named `canteen` database via `getCanteenFirestore()`) for session records; Firebase Auth for identity; localStorage (web) for cross-tab sync signals

**Testing**: Jest 29.7 + jest-expo 57 (client), Jest 29.7 + supertest 7 (server), react-test-renderer for component tests

**Target Platform**: Android + Web (React Native Web via Expo). iOS explicitly out of scope.

**Project Type**: Mobile + Web application with client/server architecture

**Performance Goals**: Session conflict check completes within the login flow (< 1s under normal conditions); cross-tab invalidation detected within 5 seconds; Continue Here invalidation completes within 2 seconds (SC-002)

**Constraints**: Firebase Auth tokens cannot be server-side revoked — session invalidation is enforced by Firestore session records, not token revocation. Must not break existing login flow. Must work with `Platform.OS === 'web'` guards for browser-specific APIs.

**Scale/Scope**: Single-canteen application; concurrent users in hundreds, not thousands. One feature module added to auth; one new Firestore collection; one new server route group.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server Separation | PASS | Session detection logic lives server-side; client calls API endpoints. No secrets on client. |
| II. Platform Scope (Android + Web) | PASS | Cross-tab sync uses `Platform.OS === 'web'` guard (existing pattern). No iOS files. |
| III. Expo Router | PASS | No new route files needed. Login screen modification only. |
| IV. Feature-Based Architecture | PASS | New code lives in `client/src/features/auth/` (components, hooks, services). Server code in standard layered structure. |
| V. Component Structure | PASS | New components follow `ComponentName.tsx` / `ComponentName.styles.ts` / `ComponentName.test.tsx`. No unnecessary `index.ts`. |
| VI. TypeScript Strictness | PASS | Strict mode; no `any`; types in `server/src/types/` and `features/auth/types.ts`. |
| VII. Centralized Strings | PASS | User-facing conflict messages added to `client/src/constants/strings.json`. |
| VIII. Styling | PASS | Component styles use theme tokens from `client/src/theme/`. |
| IX. Backend Layered Architecture | PASS | New server code follows routes → controllers → services → models pattern. |
| X. Test-Driven Development | PASS | Tests written first for all new components, hooks, services, controllers, models. |
| XI. Testing Standards | PASS | Behavior-focused tests; colocated with source; covering happy/error/edge cases. |
| XII. Code Quality | PASS | Small focused components; single responsibility; reuse existing patterns. |
| XIII. Security | PASS | Session records server-side only; no client secrets; Firebase Admin on server only. |

**No violations.** All gates pass.

## Project Structure

### Documentation (this feature)

```text
specs/012-single-active-session/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── api-sessions.md
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
# Client — feature-based, under client/src/features/auth/
client/src/features/auth/
├── components/
│   ├── SessionConflictPrompt/        # NEW — conflict modal UI
│   │   ├── SessionConflictPrompt.tsx
│   │   ├── SessionConflictPrompt.styles.ts
│   │   └── SessionConflictPrompt.test.tsx
│   └── SessionInvalidatedNotice/     # NEW — post-invalidation notice
│       ├── SessionInvalidatedNotice.tsx
│       ├── SessionInvalidatedNotice.styles.ts
│       └── SessionInvalidatedNotice.test.tsx
├── hooks/
│   ├── useSessionConflict.ts         # NEW — conflict detection + resolution
│   ├── useSessionConflict.test.ts
│   ├── useSessionTracker.ts          # NEW — cross-tab invalidation listener
│   └── useSessionTracker.test.ts
├── services/
│   ├── sessionService.ts             # NEW — session API calls
│   ├── sessionService.test.ts
│   └── authService.ts                # MODIFIED — add session check after sign-in
├── context/
│   └── SessionContext.tsx             # MODIFIED — add invalidation detection
└── types.ts                          # MODIFIED — add session conflict types

# Server — layered architecture, under server/src/
server/src/
├── types/
│   └── session.ts                    # NEW — session-related types
├── models/
│   ├── sessionModel.ts               # NEW — Firestore session CRUD
│   └── sessionModel.test.ts
├── services/
│   ├── sessionService.ts             # NEW — session business logic
│   └── sessionService.test.ts
├── controllers/
│   ├── sessionController.ts          # NEW — session HTTP handlers
│   └── sessionController.test.ts
├── routes/
│   └── index.ts                      # MODIFIED — add session routes
└── middleware/
    └── requireSession.ts             # NEW — session validity check (optional)
```

**Structure Decision**: Client changes extend the existing `auth` feature module. Server changes follow the standard layered pattern (routes → controllers → services → models). No new top-level directories or projects created.

## Complexity Tracking

> No Constitution Check violations. No complexity justifications needed.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| (none)    | —          | —                                   |
