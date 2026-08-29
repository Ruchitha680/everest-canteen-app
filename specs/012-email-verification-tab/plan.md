# Implementation Plan: Email Verification via Separate Tab with Return-to-Registration

**Branch**: `012-email-verification-tab` | **Date**: 2026-08-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/012-email-verification-tab/spec.md`

## Summary

Implement a cross‑tab email‑verification flow on the **Web** platform. Registration starts in TAB 1 (Verify Your Email screen). The verification link opened in a separate TAB 2 confirms the email and displays a success message telling the user to return to TAB 1. TAB 1 auto‑detects the verified status on return and lets the user proceed to Registration Details; after submitting, the user is redirected to the Menu Screen.

This feature builds directly on the existing **email‑link registration flow** delivered in specs 003/005/006 (`sendSignInLinkToEmail` + cross‑tab `BroadcastChannel` handoff). Most infrastructure already exists; the plan closes the gaps between the existing flow and the SPEC 012 acceptance criteria: a dedicated TAB 2 verification‑success screen, instant auto‑detection on return to TAB 1, and a post‑registration redirect to the Menu Screen.

## Technical Context

**Language/Version**: TypeScript (strict) — client React Native + Expo + React Native Web; server Node.js + Express on Firebase Functions.

**Primary Dependencies**: `expo-router` (routing), `firebase/auth` (email‑link verification), `react-native` web platform. No new dependencies required.

**Storage**: Firebase Auth (email‑link accounts) + Firestore `users/{uid}` (profile completion); client `localStorage` (pending email / auth link keys) + in‑memory session store.

**Testing**: Jest (`jest-expo` for client, `supertest`/node for server). TDD non‑negotiable (Constitution X).

**Target Platform**: Web (Android is secondary; the cross‑tab handoff is Web‑only via `BroadcastChannel`/`visibilitychange`). Android deep‑link routes already exist and continue to work.

**Project Type**: Web application (React Native Web) + API server.

**Performance Goals**: TAB 1 auto‑detection of verification is effectively instant on return (BroadcastChannel event, no 4 s poll wait for the focused‑tab path).

**Constraints**: Everest‑domain emails only (preserve `EXPO_PUBLIC_USER_DOMAIN`); no new dependencies; do not change Firebase integration, existing API behavior, or unrelated screens (Constitution Out of Scope).

**Scale/Scope**: Client‑focused change; no server endpoint changes required. Scope: Web cross‑tab verification + TAB 2 confirmation screen + TAB 1 auto‑detection + post‑registration navigation.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status |
|------|--------|
| I. Client/Server separation — server secrets stay server‑side; no business logic leaks to client beyond existing verification flow | PASS (no new server code; reuses existing endpoints) |
| II. Android + Web only — no iOS files | PASS |
| III. `client/app/` routing‑only; logic in `src/features/` | PASS (TAB 2 screen is a feature screen under `src/features/auth/screens/`; routes stay thin) |
| IV. Feature‑based structure; hooks/services within `features/auth` | PASS |
| V. Component reuse & layout (`*.styles.ts`, `*.test.tsx`, no unnecessary `index.ts`) | PASS |
| VI. TypeScript strict; no duplicate types | PASS |
| VII. Centralized strings in `strings.json` | PASS (new TAB 2 / verified‑status copy added there) |
| VIII. Theme + responsive web (no new colors/branding) | PASS |
| IX. Backend layered architecture — no backend change | PASS |
| X. TDD — tests before implementation | PASS (add tests for auto‑detection + TAB 2 screen) |
| XI. Testing standards — behavior‑focused | PASS |
| XII. Code quality — no unrelated refactoring | PASS (only the pieces needed by the spec) |
| XIII. Security — no secrets committed | PASS |

No gate failures. The only deliberate behavior change (post‑registration navigation to Menu instead of Sign In, and remove sign‑out after completion) is a **feature‑required change** driven by SPEC 012 FR‑006, not structural rework; it is bounded to the completion path. This is documented in research D4 and does not violate the "no unrelated changes" constraints.

## Project Structure

### Documentation (this feature)

```text
specs/012-email-verification-tab/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── cross-tab-flow.md
└── tasks.md             # (/speckit.tasks - NOT created by /speckit.plan)
```

### Source Code (repository root)

The change is confined to the existing client auth feature. Structure (Option 3 variant — mobile/web client + API):

```text
client/
├── app/
│   ├── (auth)/
│   │   └── complete-profile.tsx        # unchanged route target (TAB 1 handoff)
│   └── screen/
│       └── verify.tsx                  # TAB 1 Verify Your Email (edit: wire auto-detect)
└── src/
    ├── constants/strings.json          # (edit) add TAB 2 / verified copy
    └── features/auth/
        ├── screens/
        │   └── EmailVerifiedScreen/     # NEW TAB 2 confirmation screen
        │       ├── EmailVerifiedScreen.tsx
        │       ├── EmailVerifiedScreen.styles.ts
        │       └── EmailVerifiedScreen.test.tsx
        ├── components/                 # reuse existing (PrimaryButton etc.)
        ├── hooks/
        │   ├── useVerificationDetection.ts   # (edit) export focus/return recheck
        │   └── useDeepLinkVerification.ts    # (edit) route TAB 2 landing to confirmation
        └── services/
            └── emailLinkHandoff.ts     # (edit) wire notifyOriginalTab call site
```

No server (`server/`) changes.

**Structure Decision**: Client‑only feature. All new code lives under the existing `features/auth` feature; routing stays thin in `client/app/`. The TAB 2 confirmation screen is a feature screen (Constitution IV), not a route‑file component.

## Complexity Tracking

> No constitution violations to justify — Complexity Tracking intentionally left empty.

## Design Overview

The existing email‑link flow already: sends the link from TAB 1, remembers the pending email, establishes a session on verification, and auto‑navigates to Complete Profile. This plan adjusts three behaviors to satisfy SPEC 012:

1. **TAB 2 lands on a verification‑success screen** (`EmailVerifiedScreen`), not the Complete Profile form. The existing `useDeepLinkVerification` hook verifies and stashes the link; on success it now navigates to the confirmation screen instead of letting Complete Profile render the form. TAB 2 never renders Registration Details.

2. **TAB 1 auto‑detects on return.** Wire the existing `emailLinkHandoff.subscribeToVerifyReturn` (BroadcastChannel) so the TAB 2 landing broadcasts a `verify-return` event that instantly triggers TAB 1's `reCheck()`. Also attach a `visibilitychange`/`focus` listener so returning to TAB 1 triggers an immediate status recheck (not waiting for the 4 s poll).

3. **Post‑registration redirect to Menu.** After `completeAccount` succeeds, keep the user signed in (session role `user` is already persisted) and route to `/menu` instead of signing out to `/sign-in`.
