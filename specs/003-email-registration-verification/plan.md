# Implementation Plan: Email Registration with Verification

**Branch**: `003-email-registration-verification` | **Date**: 2026-08-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-email-registration-verification/spec.md`

## Summary

Add the registration entry point to the E-Canteen app: a single-screen flow where a new User submits their Everest Engineering email and receives a Firebase verification email. The client validates format/domain locally (domain supplied via Expo env config), asks the Express API whether the email is unknown / pending-verification / already-registered (Firebase Admin lookup so the three clarified outcomes can be distinguished), then creates the Auth account with a cryptographically random unusable password and calls `sendEmailVerification` so Firebase delivers its built-in verification email. On success the Verify button disables for the session (no resend action) and guidance text tells the User to check inbox/spam and re-check the entered address. Reusable `AppTextInput`/`AppButton` components, centralized strings/theme, and light+dark support are established as part of the slice.

## Technical Context

**Language/Version**: TypeScript (strict) on both sides; Node.js 22 (root `engines.node >= 22`); Expo SDK 57 / React Native 0.86 / React 19; Firebase JS SDK v12 (new client dependency); firebase-admin ^12 (already present at root)

**Primary Dependencies**: Client — expo, expo-router, react-native-web, expo-status-bar, expo-constants (existing); `firebase` JS SDK (new; only Auth module imported). Server — express ^5, firebase-admin ^12 (Authentication), firebase-functions ^6 (v2 `onRequest`). Dev/test — jest ~29.7 multi-project (jest-expo jsdom for client, node env + supertest for server), typescript-eslint, prettier (existing)

**Storage**: Firebase Authentication user store (managed by Google). No Firestore/SQL in this feature; `server/src/models/` remains deferred (no local data entity yet)

**Testing**: Root Jest projects `client` (jest-expo preset, jsdom) and `server` (node env, supertest). TDD is non-negotiable (Constitution X): every behavior task starts RED

**Target Platform**: Client — Android (Expo managed) + Web (Metro/react-native-web), iOS excluded. Server — Firebase Cloud Functions runtime `nodejs22`, local Node HTTP startup (`local.ts`) for development

**Project Type**: Two-app repository (cross-platform mobile+web client; function-hosted web service)

**Performance Goals**: Registration-status endpoint responds < 500 ms p95 locally (Admin Auth lookup); screen reaches interactive state < 2 s on mid-range Android/web; send confirmation appears within ~3 s of successful send (supports SC-001's 30 s journey budget)

**Constraints**: Everest email domain comes ONLY from environment config (`EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN` client-side, `EVEREST_EMAIL_DOMAIN` server-side — never hardcoded, FR-007); zero secrets committed (Firebase Web API key/config is public-by-design and allowed client-side; service-account credentials stay server-only); strings only from `strings.json`; colors/fonts/sizes only from `client/src/theme/`; light AND dark themes; Android + Web parity; route files routing-only; TDD RED→GREEN→REFACTOR

**Scale/Scope**: 1 route + 1 feature folder (`features/auth`), 2 new global reusable components, 1 theme hook, 1 new HTTP endpoint, 1 client Firebase init module, ~20 new source/test files; no other screens or business features touched

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server separation | ✅ PASS | UI + public-by-design Firebase Web config live in `client/`; Admin SDK credentials used only in `server/`. Status lookups go Client → API → Controller → Service → External (Firebase Auth). No UI on server |
| II. Platform scope Android + Web | ✅ PASS | Single Expo app; `app.json` platforms unchanged (android, web); no iOS files, no separate web app, no WebView |
| III. Expo Router / routing-only `app/` | ✅ PASS | New route `client/app/(auth)/register.tsx` contains only a default export delegating to `features/auth` |
| IV. Feature-based architecture | ✅ PASS | All logic under `client/src/features/auth/` (components/hooks/services/utils/types); shared pieces go to global locations only because they are genuinely cross-feature (text input, button, theme hook, firebase init) |
| V. Component convention | ✅ PASS | `AppTextInput` and `AppButton` follow `<Name>.tsx` + `<Name>.styles.ts` + `<Name>.test.tsx`, side-by-side, no barrel `index.ts`; existing components reused before new ones (only `Greeting` exists — not applicable here) |
| VI. Strict TS / type management | ✅ PASS | Strict configs untouched; feature-local types in `features/auth/types.ts`; server DTOs in `server/src/types/http.ts`; small response interface mirrored on client with rationale documented in research D6 (no shared-contract tooling exists yet) |
| VII. Centralized strings | ✅ PASS | Every user-facing message added under a `register` section of `client/src/constants/strings.json`; no literals in components |
| VIII. Styling/theming/responsive web | ✅ PASS | Styles beside components; colors/typography/spacing consumed from `client/src/theme/`; light/dark palettes added to `colors.ts` + one `useThemeColors` hook (react-native `useColorScheme`) instead of duplicating palettes per component |
| IX. Backend layered architecture | ✅ PASS | Endpoint traverses routes → controllers → services (firebase-admin integration) → types; env parsing extended in existing `config/env.ts` pattern; no changes to existing `/api/status` or startup wiring |
| X. TDD non-negotiable | ✅ PASS | Task plan sequences failing tests before implementation for validator, hook, components, endpoint, and controller/service layers |
| XI. Testing standards | ✅ PASS | Behavior-focused tests: validation edge cases, hook state transitions, render/disabled-state tests, supertest contract tests including error paths; tests live beside code / in feature folders |
| XII. Code quality/simplicity | ✅ PASS | One new client dep (`firebase`), zero new state/UI libraries, no unrelated refactoring; simplest mechanisms chosen throughout |
| XIII. Security | ✅ PASS | `.env.example` placeholders only (gitignore already blocks `.env*` except example); random registration password generated in-memory via Web Crypto, never logged/stored/displayed; admin credentials never leave server |

Post-design re-check (after Phase 1 artifacts): **PASS** — design introduces no deviations. The two notable judgment calls are documented in research.md: D1 (Firebase Web API key is not a "secret" under Principles I/XIII) and D4 (theme stays in existing `.ts` modules — the spec's "JSON" wording is satisfied by centralization intent; `strings.json` remains JSON per Principle VII).

## Project Structure

### Documentation (this feature)

```text
specs/003-email-registration-verification/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── http-api.md      # Phase 1 output (registration-status endpoint)
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
client/                                  # Expo project root (deps hoisted at repo root)
├── app/
│   ├── _layout.tsx                      # UNCHANGED (fonts + Stack)
│   ├── index.tsx                        # UNCHANGED (Greeting home)
│   └── (auth)/
│       └── register.tsx                 # NEW routing-only wrapper for RegisterScreen
└── src/
    ├── components/
    │   ├── AppTextInput/
    │   │   ├── AppTextInput.tsx         # NEW shared labeled text input
    │   │   ├── AppTextInput.styles.ts
    │   │   └── AppTextInput.test.tsx
    │   └── AppButton/
    │       ├── AppButton.tsx            # NEW shared button (label/onPress/disabled/loading)
    │       ├── AppButton.styles.ts
    │       └── AppButton.test.tsx
    ├── constants/
    │   └── strings.json                 # EXTENDED: register.* message keys
    ├── hooks/
    │   └── useThemeColors.ts            # NEW light/dark palette selector (useColorScheme)
    ├── services/
    │   └── firebase/
    │       └── firebase.ts              # NEW single Firebase JS SDK init (Auth export)
    ├── theme/
    │   ├── colors.ts                    # EXTENDED: light + dark palettes
    │   ├── typography.ts                # UNCHANGED
    │   └── spacing.ts                   # UNCHANGED
    └── features/auth/
        ├── components/
        │   ├── RegisterScreen.tsx       # NEW screen composition
        │   ├── RegisterScreen.styles.ts
        │   └── RegisterScreen.test.tsx
        ├── hooks/
        │   ├── useRegistration.ts       # NEW submit state machine
        │   └── useRegistration.test.tsx
        ├── services/
        │   ├── authService.ts           # NEW create-unverified-account + sendEmailVerification
        │   ├── authService.test.tsx     # (mocked firebase/auth)
        │   ├── registrationApi.ts       # NEW fetch wrapper for status endpoint
        │   └── registrationApi.test.ts
        ├── utils/
        │   ├── validation.ts            # NEW trim/format/everest-domain validation
        │   └── validation.test.ts
        └── types.ts                     # NEW RegistrationStatus, ScreenState, error keys

server/src/
├── config/env.ts                        # EXTENDED: EVEREST_EMAIL_DOMAIN (required, validated)
├── controllers/
│   ├── registrationStatusController.ts  # NEW query-param handling + validation errors
│   ├── registrationStatusController.test.ts
│   ├── statusController.ts              # UNCHANGED
│   └── ...existing tests
├── routes/index.ts                      # EXTENDED: register GET /api/v1/auth/registration-status
├── services/
│   ├── registrationService.ts           # NEW firebase-admin Auth lookup → status enum
│   ├── registrationService.test.ts      # (mocked admin auth)
│   └── statusService.ts                 # UNCHANGED
└── types/http.ts                        # EXTENDED: RegistrationStatusResponse, error codes
```

**Structure Decision**: Extend the existing two-app layout from `002-client-server-scaffold`. Nothing moves; new code lands only in the constitution-mandated homes (global components/hooks/services/theme vs. feature-local auth code; server layered folders). `models/` stays deferred — Firebase Auth is an external managed store accessed through `services/`.

## Complexity Tracking

> No Constitution Check violations — table intentionally left empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
