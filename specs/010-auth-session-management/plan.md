# Implementation Plan: Authentication Session Management

**Branch**: `010-auth-session-management` | **Date**: 2026-08-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/010-auth-session-management/spec.md`

## Summary

Restore signed-in sessions across app restarts using the platform's built-in session
persistence (already configured in `client/src/services/firebase/firebase.ts`), make the
existing `SessionContext` the reactive single source of truth for authentication state
(identity, role, loading, authenticated) driven by the auth-state-change listener, gate
startup behind the existing splash surface until determination completes, protect main
routes with one reusable guard, wire the Profile screen's visual-only Sign Out button,
and show a session-expired notice on Sign-In only after involuntary sign-outs. Role at
restore time is read from the stored registration `role` field via the existing server
profile endpoint (client Firestore rules deny direct `users` reads).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on React Native 0.86.2 / React 19.2.8;
server-side TypeScript shares the root toolchain.

**Primary Dependencies**: Expo SDK 57 (`expo-router` ^57 for navigation), Firebase JS SDK
12.18.0 (`firebase/auth`, hoisted at repo root), `@react-native-async-storage/async-storage`
2.2.0 (persistence backing store), Express 5 + firebase-admin 12 on the server (existing
profile endpoint only).

**Storage**: Firebase Auth built-in persistence (AsyncStorage-backed on Android,
browser storage on Web) for sessions; Firestore `users/{uid}` documents remain the
source of the registration `role` field (read via Admin SDK server-side). No new
databases or custom token stores.

**Testing**: Jest via root scripts — `npm run test:client`, `npm run test:server`;
typecheck via `npm run typecheck` / `npm run typecheck:server`; lint/format via
`npm run lint:client`, `format:check:client`, server equivalents.

**Target Platform**: Android (native) + Web (React Native Web). iOS explicitly out of scope.

**Project Type**: Mobile-app monorepo (`client/` Expo Router app + `server/` Express on
Firebase Functions) with Spec Kit docs under `specs/`.

**Performance Goals**: Session restoration completes within the spec's SC-001 budget —
first usable screen ≤ 3 s after cold start on a working connection; guard redirect ≤ 1 s
(SC-003); sign-out transition ≤ 2 s (SC-005).

**Constraints**: No custom token storage/expiry logic (FR-004); no new runtime
dependencies; registration, email-link sign-in flow, Complete Profile writes unchanged
(FR-017); all new strings centralized in `client/src/constants/strings.json`; all new
UI themed via `client/src/theme/`; `client/app/` remains routing-only (constitution III).

**Scale/Scope**: One client feature area (`features/auth`) plus thin route wiring; one
server response-field addition; ~5 screens affected by guard wrapping; no data migration.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server separation | PASS | Role read flows through existing server endpoint (Admin SDK); client gains no secrets |
| II. Android + Web only | PASS | Persistence path already platform-split in `firebase.ts`; no iOS artifacts |
| III. Expo Router; routing-only `app/` | PASS | New `AuthGuard` lives in `features/auth/components`; routes stay thin wrappers |
| IV. Feature-based architecture | PASS | Extends existing `features/auth/context`, `services`, adds one guarded component |
| V. Component structure | PASS | `AuthGuard/` follows `Component.tsx` + `Component.test.tsx` (no styles file needed — logic-only wrapper) |
| VI. TypeScript strictness; no duplicated types | PASS | Extends `features/auth/types.ts` and server `UserProfileRecord` in place |
| VII. Centralized strings | PASS | New keys added under existing `auth` section of `strings.json` |
| VIII. Styling/theming reuse | PASS | Startup error state reuses `SplashScreen` theming approach (`createStyles(theme)`) |
| IX. Server layered architecture | PASS | Change confined to service + controller of existing profile endpoint |
| X. TDD (RED→GREEN→REFACTOR) | MANDATED | Tests planned first for context, guard, splash routing, sign-out, server field |
| XI. Testing standards | PASS | Behavior-focused tests beside components / within feature |
| XII. Code quality | PASS | No new dependencies; no unrelated refactoring |
| XIII. Security | PASS | No secrets client-side; revocation handling improves posture |

**Gate result**: PASS — no violations to justify in Complexity Tracking. Post-design
re-check (after Phase 1): still PASS; contracts confirm no layering or structure drift.

## Project Structure

### Documentation (this feature)

```text
specs/010-auth-session-management/
├── plan.md              # This file
├── research.md          # Phase 0 output — decisions & rationale
├── data-model.md        # Phase 1 output — state/entity model
├── quickstart.md        # Phase 1 output — validation guide
├── contracts/           # Phase 1 output — interface contracts
│   ├── auth-state.md    # SessionContext public value & transitions
│   ├── api-users-profile.md # GET /api/v1/users/profile role extension
│   └── navigation-guard.md  # AuthGuard behavior contract per route
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

```text
client/
├── app/                                    # Routing only (unchanged pattern)
│   ├── index.tsx                           # Splash route → restoration-driven exit
│   ├── _layout.tsx                         # Provider order unchanged
│   ├── sign-in.tsx                         # Reads session-end notice; no manual setRole dependency
│   ├── menu.tsx / orders.tsx / tickets.tsx / profile.tsx   # Wrapped in AuthGuard
│   ├── forgot-password.tsx                 # Unguarded (pre-auth)
│   ├── (auth)/complete-profile.tsx         # Unguarded (spec FR-010)
│   └── screen/verify.tsx, reset-password.tsx # Unguarded email-link entry
└── src/
    ├── components/SplashScreen/            # Becomes restoration-driven startup surface (+error/retry state)
    ├── constants/strings.json              # New keys under `auth`
    └── features/auth/
        ├── context/SessionContext.tsx      # Listener-driven single source of truth (extended)
        ├── components/AuthGuard/           # NEW: reusable protected-route wrapper
        │   ├── AuthGuard.tsx
        │   └── AuthGuard.test.tsx
        ├── services/authService.ts         # Add signOut(); chef sign-in attempts Firebase Auth first
        └── types.ts                        # SessionEndReason etc.

server/src/
├── services/userProfileService.ts          # Include stored `role` in UserProfileRecord reads
├── controllers/userProfileController.ts    # Pass-through of role (no logic change otherwise)
└── (types colocated in service as today)
```

**Structure Decision**: Extend the existing client feature module (`features/auth`) and
the existing server profile read path; no new top-level directories, no new packages.
The only new component is `AuthGuard` inside `features/auth/components/`, consumed by
the four protected route files in `client/app/`.

## Complexity Tracking

> No constitution violations — table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
