# Implementation Plan: Email Link Auto-Authentication to Profile Completion

**Branch**: `006-email-link-auto-auth` | **Date**: 2026-08-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-email-link-auto-auth/spec.md`

## Summary

Complete registration in one uninterrupted journey from the verification email: when the User taps the verification link, Firebase lands them straight back on the app's Verify screen carrying `mode=verifyEmail&oobCode=…` (no hosted interstitial, no "Continue" button — `handleCodeInApp` becomes `true`). The client applies the action code to mark the email verified, recovers the verified identity from the link itself, then mints a short-lived session by calling a new Express endpoint (`POST /api/v1/auth/registration-session`) that re-checks verification server-side and returns an Admin-SDK custom token; the client silently signs in with it and navigates immediately to Complete Profile with the verified email shown read-only via a session-backed handoff. The existing Complete Profile form (from 005) finalizes the account exactly as before — chosen password linked as the permanent credential and profile details stored in Firestore — after which the User can sign in immediately.

## Technical Context

**Language/Version**: TypeScript (strict) on both sides; Node.js 22; Expo SDK 57 / React Native 0.86 / React 19; Firebase JS SDK v12 (Auth module); firebase-admin ^12

**Primary Dependencies**: Client — expo, expo-router, react-native-web (existing); firebase Auth (`applyActionCode`, `checkActionCode`, `signInWithCustomToken`). Server — express ^5, firebase-admin ^12 (`getUserByEmail`, `createCustomToken`, Firestore doc read for completion check), firebase-functions ^6. Dev/test — jest ~29.7 multi-project (jest-expo jsdom client; node env + supertest server), typescript-eslint, prettier (existing)

**Storage**: Firebase Authentication user store (emailVerified flag, custom tokens) + Firestore `users/{uid}` profile documents (existing shape from 005). No new storage surface

**Testing**: Root Jest projects `client` (jest-expo preset, jsdom) and `server` (node env, supertest contract tests). TDD non-negotiable (Constitution X): every behavior task starts RED

**Target Platform**: Client — Android (Expo managed) + Web (react-native-web), iOS excluded. Server — Firebase Cloud Functions runtime `nodejs22`; local Node HTTP startup (`local.ts`) for development

**Project Type**: Two-app repository (cross-platform mobile+web client; function-hosted web service)

**Performance Goals**: Verification-link tap → Complete Profile screen visible < 5 s under normal connectivity (spec SC-001) with zero intermediate interactions; `registration-session` endpoint responds < 500 ms p95 locally (Admin lookups only); Create Account press → stored outcome feedback < 3 s

**Constraints**: Everest domain gate enforced server-side on every privileged endpoint; zero secrets committed (custom token is short-lived and issued at runtime — never a static secret; service-account credentials stay server-side); user-facing strings only from `strings.json`; colors/fonts from `client/src/theme/`; light AND dark parity; route files routing-only; TDD RED→GREEN→REFACTOR

**Scale/Scope**: 1 new HTTP endpoint (+ controller/service), 1 flag flip in ActionCodeSettings, 2 new feature services (verificationSession, verifiedEmailSource), 1 new feature hook (useVerificationDetection), extensions to VerifyScreen/CompleteProfileScreen/types/strings, ~10 touched/new source+test files. No other screens or features touched

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server separation | ✅ PASS | Session minting is privileged: Admin SDK lookup + `createCustomToken` live only in `server/`; client receives a short-lived custom token over HTTPS. UI lives only in `client/` |
| II. Platform scope Android + Web | ✅ PASS | Single Expo app continues targeting android+web; deep-link continuation works identically on both via the same route; no iOS artifacts, no WebView |
| III. Expo Router / routing-only `app/` | ✅ PASS | No route changes needed — landing reuses existing `app/screen/verify.tsx` wrapper; all logic stays in `features/auth` |
| IV. Feature-based architecture | ✅ PASS | New hook/services under `client/src/features/auth/`; data flow Component → hook → feature services → API service → Server; no API calls inside components |
| V. Component convention | ✅ PASS | No new reusable components required — screen composition reuses `AppTextInput`, `AppButton`, `TextInputField`, `PasswordInputField`, `PrimaryButton`, `EmailAddressField`; any VerifyScreen additions stay inline in its existing `.tsx`/`.styles.ts` pair |
| VI. Strict TS / type management | ✅ PASS | New discriminated unions added once in `features/auth/types.ts`; server response types extended in `server/src/types/http.ts`; small deliberate mirror documented in research D6 pattern (no shared-contract tooling exists yet) |
| VII. Centralized strings | ✅ PASS | All new user-facing copy (check-failed, unavailable-email, re-check affordance) added under `auth.registration` in `strings.json`; no literals in components |
| VIII. Styling/theming/responsive web | ✅ PASS | VerifyScreen additions use its existing `VerifyScreen.styles.ts` factory with theme palette values; no color/typography duplication |
| IX. Backend layered architecture | ✅ PASS | New endpoint traverses routes → controllers → services (Admin Auth + Firestore reads) → typed responses via existing `utils/responses` helpers; env/config untouched |
| X. TDD non-negotiable | ✅ PASS | Task plan sequences RED tests first for: api wrapper mapping, verification-session service, detection hook state machine, both screens' behavior, server contract incl. error paths |
| XI. Testing standards | ✅ PASS | Behavior-focused: landing-parameter classification, identity precedence, single-navigation guarantees, double-tap suppression, 404/409 vs transient mappings, reused-link recovery; supertest covers success + each error code |
| XII. Code quality/simplicity | ✅ PASS | Zero new dependencies; reuses 005 completion flow unchanged; one endpoint instead of polling loops; simplest mechanism per decision (research D5 rejects status-polling) |
| XIII. Security | ✅ PASS | No secrets committed; custom tokens minted at runtime, never persisted; unusable random password remains in-memory only; verified-status re-checked server-side before any token is issued |

Post-design re-check (after Phase 1 artifacts): **PASS** — no deviations introduced. Judgment calls documented in research.md: D2 (server-minted custom token is the only way to get a signed-in session without a usable password while keeping verification gating server-side), D3 (identity precedence: link-recovered email over remembered typed email), D5 (no foreground status-polling in v1).

## Project Structure

### Documentation (this feature)

```text
specs/006-email-link-auto-auth/
├── plan.md              # This file
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/
│   └── http-api.md      # Phase 1 output (registration-session endpoint + landing parameter contract)
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
client/
├── app/
│   └── screen/verify.tsx                # UNCHANGED routing-only wrapper (landing route already exists)
└── src/
    ├── constants/
    │   └── strings.json                 # EXTENDED: auth.registration.{verificationCheckFailed, verifiedEmailUnavailable, recheckStatus}
    ├── screen/
    │   ├── VerifyScreen.tsx             # EXTENDED: parses mode/oobCode landing params, wires detection hook,
    │   │                                #   remembers pending email, routes on verified/unrecoverable, retry affordance
    │   ├── VerifyScreen.styles.ts       # EXTENDED: re-check affordance style (theme tokens only)
    │   └── VerifyScreen.test.tsx        # EXTENDED: RED-first behavior coverage
    └── features/auth/
        ├── hooks/
        │   ├── useVerificationDetection.ts      # NEW landing/status state machine (idle|verified|transientError|unrecoverable)
        │   └── useVerificationDetection.test.tsx
        ├── screens/CompleteProfileScreen/
        │   ├── CompleteProfileScreen.tsx        # EXTENDED: defaults to session-backed source; clears handoff on
        │   │                                    #   success; blocks submit + returns to verify when handoff missing
        │   └── CompleteProfileScreen.test.tsx   # EXTENDED: session-flow behavior coverage
        ├── services/
        │   ├── verificationSession.ts           # NEW applyActionCode/checkActionCode + custom-token silent sign-in
        │   ├── verificationSession.test.ts
        │   ├── verifiedEmailSource.ts           # NEW session-backed VerifiedEmailSource + consume-once pending memory
        │   └── verifiedEmailSource.test.ts
        └── types.ts                     # EXTENDED: DetectionState, RegistrationSessionResult, VerificationLandingParameters
    └── services/
        ├── authService.ts               # EXTENDED: handleCodeInApp true (single-line change)
        ├── authService.test.tsx         # EXTENDED: expectation flips with the flag
        ├── registrationApi.ts           # EXTENDED: requestRegistrationSession() outcome mapping
        ├── registrationApi.test.ts      # EXTENDED: 200/{token}, 404/409→unrecoverable, 400/500→transient, network→transient
        └── serviceResults.ts            # EXTENDED: RegistrationSessionApiResult union

server/src/
├── controllers/
│   └── registrationSessionController.ts # NEW body validation + kind→status-code mapping
├── routes/index.ts                      # EXTENDED: POST /api/v1/auth/registration-session
├── services/
│   └── registrationSessionService.ts    # NEW getUserByEmail + emailVerified gate + profile-completed gate
│                                       #   + auth().createCustomToken(uid)
├── types/http.ts                        # EXTENDED: ApiErrorCode += USER_NOT_FOUND | EMAIL_NOT_VERIFIED | ALREADY_COMPLETED
└── registrationSession.contract.test.ts # NEW supertest coverage of every response shape
```

**Structure Decision**: Extend the existing two-app layout from `002`/`003`/`005`. Nothing moves; the landing route already exists (`app/screen/verify.tsx`), so this slice adds no navigation infrastructure — it wires behavior into the constitution-mandated homes (feature-local hook/services, global strings, server layers).

## Complexity Tracking

> No Constitution Check violations — table intentionally left empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
