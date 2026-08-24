# Implementation Plan: Password Reset Flow

**Branch**: `009-password-reset-flow` | **Date**: 2026-08-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/009-password-reset-flow/spec.md`

## Summary

Add a complete password recovery journey for existing Users. Half one: a **Forgot Password** screen opened from a new "Reset it here" affordance on Sign In, where the User enters their registered Everest email; the client validates format/domain locally, confirms an account actually exists through the existing Admin-backed registration-status endpoint (so "no account exists" is reliable even with email-enumeration protection enabled), then triggers `sendPasswordResetEmail` directly from the Firebase Web SDK with `handleCodeInApp: true` and shows a persistent sent-confirmation state. Half two: the emailed link's continue URL lands back in the app at a new **Reset Password** screen carrying `mode=resetPassword&oobCode=…`; the User enters and confirms a new password (per-rule inline validation: length > 8, uppercase, special character, match), and `confirmPasswordReset` applies it. The platform revokes all of the account's refresh tokens on reset, satisfying the sign-out-everywhere requirement. No server code changes; no new dependencies.

## Technical Context

**Language/Version**: TypeScript (strict) on both sides; Node.js 22; Expo SDK 57 / React Native 0.86 / React 19; Firebase JS SDK v12 (Auth module); firebase-admin ^12 (existing server only)

**Primary Dependencies**: Client — expo, expo-router, react-native-web (existing); firebase/auth (`sendPasswordResetEmail`, `confirmPasswordReset`). Server — none touched (express ^5, firebase-admin ^12 remain as-is). Dev/test — jest ~29.7 multi-project (jest-expo jsdom client; node env + supertest server), typescript-eslint, prettier (existing)

**Storage**: Firebase Authentication user store only (password credential + platform-managed single-use out-of-band codes). No Firestore changes, no new storage surface

**Testing**: Root Jest projects `client` (jest-expo preset, jsdom) and `server` (node env). TDD non-negotiable (Constitution X): every behavior task starts RED. Server untouched → no server tests change

**Target Platform**: Client — Android (Expo managed) + Web (react-native-web), iOS excluded. Server — unchanged (Firebase Cloud Functions runtime `nodejs22`; local Node HTTP startup for development)

**Project Type**: Two-app repository (cross-platform mobile+web client; function-hosted web service)

**Performance Goals**: Sign In → sent-confirmation visible in < 30 s of normal interaction including validation and lookups (spec SC-001); registration-status lookup responds < 500 ms p95 locally (existing endpoint, unchanged); reset-link activation → new-password form visible < 5 s under normal connectivity; Update press → outcome feedback < 3 s

**Constraints**: Everest domain gate enforced client-side (`EXPO_PUBLIC_USER_DOMAIN`) and re-checked inside the reused status endpoint; account-existence determination always goes through the privileged server lookup, never inferred from client-side enumeration-sensitive behavior alone; zero secrets committed (continue URL and domain are public config); user-facing strings only from `strings.json`; colors/fonts/sizes from `client/src/theme/`; light AND dark parity; route files routing-only; TDD RED→GREEN→REFACTOR; no unrelated refactoring (existing screens' validation behavior unchanged)

**Scale/Scope**: 2 new route wrappers, 2 new feature screens (+ styles/tests), 2 new feature hooks (+ tests), 1 new feature service (+ test), 1 extended global api service (+ test), granular password-rule validators added beside existing ones, `strings.json` additions under a new `auth.passwordReset` namespace, one new affordance row on `LoginScreen`, one new client env var documented in `.env.example`. Zero server source changes. ~16 touched/new files

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server separation | ✅ PASS | Account existence (privileged info) is determined ONLY via the existing server endpoint backed by the Admin SDK; the client never guesses identity state from SDK enumeration-sensitive errors alone. No secrets client-side; UI lives only in `client/` |
| II. Platform scope Android + Web | ✅ PASS | Both screens are ordinary Expo screens; emailed-link landing works identically on Android (deep link) and Web (authorized-domain redirect) via the same route; no iOS artifacts, no WebView |
| III. Expo Router / routing-only `app/` | ✅ PASS | Two new wrappers (`app/forgot-password.tsx`, `app/screen/reset-password.tsx`) contain only default exports delegating to feature screens, mirroring `app/sign-in.tsx` / `app/screen/verify.tsx` |
| IV. Feature-based architecture | ✅ PASS | All logic in `client/src/features/auth/{screens,hooks,services}` + `types.ts`; data flow Component → Hook → feature service → API service (`registrationApi`) / Firebase Auth SDK; no API calls inside components |
| V. Component convention | ✅ PASS | Screens follow `<Name>.tsx` / `<Name>.styles.ts` / `<Name>.test.tsx`; composition reuses `TextInputField`, `PasswordInputField`, `AppButton`, theme tokens; no new shared components; no barrels |
| VI. Strict TS / type management | ✅ PASS | New discriminated unions declared once in `features/auth/types.ts`; result-shape style mirrors existing `SignInResult`/`RegistrationSessionResult`; no duplicated contract types (server untouched) |
| VII. Centralized strings | ✅ PASS | All new copy under a new `auth.passwordReset` namespace in `strings.json`; identical existing values reused where exact match; zero literals in components/styles |
| VIII. Styling/theming/responsive web | ✅ PASS | Each screen gets a `createStyles(theme, …)` factory consuming palette/spacing/typography tokens; responsive via existing `dimensions.mobileMaxWidth` pattern; no color/typography duplication |
| IX. Backend layered architecture | ✅ PASS | Server completely untouched — the feature reuses `GET /api/v1/auth/registration-status` as-is; no endpoint, controller, or service changes |
| X. TDD non-negotiable | ✅ PASS | Task sequencing (in tasks phase) starts RED for: eligibility mapping, send/confirm service error mapping, both hooks' state machines, per-rule validators, both screens' behavior, LoginScreen affordance navigation |
| XI. Testing standards | ✅ PASS | Behavior-focused: validation matrix (empty/malformed/wrong-domain/unregistered), duplicate-tap suppression, confirmed-state persistence, per-rule messages, mismatch rejection, invalid/expired/consumed link handling, transient-error retryability, success → sign-in reachability; jsdom mocks for Firebase Auth functions |
| XII. Code quality/simplicity | ✅ PASS | Zero new dependencies; zero new endpoints; simplest mechanism per decision (research D2 rejects user-not-found-only detection; D6 rejects auto-navigation) |
| XIII. Security | ✅ PASS | No secrets committed; oob codes are single-use, time-limited, platform-managed and never logged; passwords never logged; refresh-token revocation on reset is platform-enforced |

Post-design re-check (after Phase 1 artifacts): **PASS** — no deviations introduced. Judgment calls documented in research.md: D2 (server-assisted existence check), D3 (pending accounts eligible), D5 (granular rule messages added beside untouched generic validator), D6 (user-controlled return to Sign In after success).

## Project Structure

### Documentation (this feature)

```text
specs/009-password-reset-flow/
├── plan.md              # This file
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/
│   └── http-api.md      # Phase 1 output (status-endpoint reuse + landing-parameter contract)
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
client/
├── .env.example                          # EXTENDED: EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL
├── app/
│   ├── forgot-password.tsx               # NEW routing-only wrapper → ForgotPasswordScreen
│   └── screen/reset-password.tsx         # NEW routing-only wrapper → ResetPasswordScreen (email-link landing target)
└── src/
    ├── constants/
    │   └── strings.json                  # EXTENDED: auth.forgotPrompt/forgotAction + auth.passwordReset.* namespace
    ├── features/auth/
    │   ├── components/LoginScreen/
    │   │   ├── LoginScreen.tsx           # EXTENDED: forgot-row ("Reset it here") navigating to /forgot-password
    │   │   └── LoginScreen.test.tsx      # EXTENDED: RED-first navigation coverage
    │   ├── hooks/
    │   │   ├── useForgotPassword.test.tsx     # NEW request state machine (idle|sending|sent|failed{noAccount|transient})
    │   │   ├── useForgotPassword.ts           # NEW
    │   │   ├── useNewPasswordForm.test.tsx    # NEW per-rule validation + confirm/update state machine
    │   │   └── useNewPasswordForm.ts          # NEW
    │   ├── screens/
    │   │   ├── ForgotPasswordScreen/
    │   │   │   ├── ForgotPasswordScreen.tsx        # NEW email entry + persistent confirmed state + back to Sign In
    │   │   │   ├── ForgotPasswordScreen.styles.ts  # NEW (theme tokens only)
    │   │   │   └── ForgotPasswordScreen.test.tsx   # NEW
    │   │   └── ResetPasswordScreen/
    │   │       ├── ResetPasswordScreen.tsx         # NEW oobCode landing, new+confirm fields, success state
    │   │       ├── ResetPasswordScreen.styles.ts   # NEW (theme tokens only)
    │   │       └── ResetPasswordScreen.test.tsx    # NEW
    │   ├── services/
    │   │   └── passwordResetService.test.ts   # NEW send/confirm mapping coverage
    │   └── passwordResetService.ts            # NEW sendPasswordResetEmail + confirmPasswordReset wrappers
    │   └── utils/
    │       └── registrationValidation.ts      # EXTENDED: validatePasswordRules (per-rule) + validateNewPasswordPair; existing exports untouched
    │       └── registrationValidation.test.ts # EXTENDED: per-rule matrix
    │   └── types.ts                       # EXTENDED: ForgotPasswordOutcome, NewPasswordRuleKey, ResetLinkStatus unions
    └── services/
        ├── registrationApi.ts             # EXTENDED: fetchResetEligibility() → 'unknown'|'pending'|'registered'|'error'
        └── registrationApi.test.ts        # EXTENDED: three statuses + 400/network → 'error'

server/src/  # NO CHANGES — GET /api/v1/auth/registration-status reused as-is
```

**Structure Decision**: Extend the existing two-app layout from `002`/`003`/`005`/`006`. Nothing moves; the two new routes mirror the established wrapper patterns (`app/sign-in.tsx`, `app/screen/verify.tsx`), screens live feature-locally like `CompleteProfileScreen`, and privileged existence lookup rides the already-deployed status endpoint — so the slice adds zero server surface while keeping every concern in its constitution-mandated home.

## Complexity Tracking

> No Constitution Check violations — table intentionally left empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
