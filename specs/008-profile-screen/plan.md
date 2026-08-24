# Implementation Plan: Profile Screen (User / Chef)

**Branch**: `feature/profile-screen` | **Date**: 2026-08-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-profile-screen/spec.md`

## Summary

One shared, role-aware Profile screen opened by tapping the header avatar on the
main screens. It renders a circular initial, username, email, phone number,
notification status (persisted per device), an edit icon, and Sign Out / Delete
Account buttons (visual-only this iteration). Account data is fetched by the
signed-in member's email; missing values render as "Not provided"; total load
failure shows an error with retry. Full light/dark theming via existing tokens.

## Technical Context

**Language/Version**: TypeScript 6.x (strict), React Native 0.86 + Expo SDK 57,
React 19

**Primary Dependencies**: expo-router (routing), firebase JS SDK v12
(`firebase/firestore` read queries, existing `src/services/firebase/firebase.ts`
init), @react-native-async-storage/async-storage (notification preference),
existing theme system (`ThemeProvider`, `useTheme`, tokens in
`client/src/theme/*`)

**Storage**: Firestore database `canteen`, collection `users/{uid}` (read-only
from client); AsyncStorage key `profile.notifications.v1`

**Testing**: jest + jest-expo (`npm run test:client`), behavior-focused tests
beside components/services

**Target Platform**: Android + Web only (no iOS artifacts)

**Project Type**: Mobile app (Expo monorepo workspace `client/`)

**Performance Goals**: Profile content visible <2s on working connection
(spec SC-001); single Firestore query per open

**Constraints**: No changes to SessionContext, authService, or any auth/session
APIs (separate workstream owns Edit/Sign-Out/Delete flows). No new dependencies.
No iOS files.

**Scale/Scope**: 1 new route, 1 feature module, 2 shared primitives, ~10 files

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server separation | PASS | Client reads its own Firebase project config only; no secrets |
| II. Android + Web only | PASS | No platform-specific/iOS artifacts |
| III. Expo Router / app/ routing-only | PASS | `app/profile.tsx` stays lightweight, delegates to feature screen |
| IV. Feature-based architecture | PASS | New `features/profile/` module; global infra reused from `src/services/` |
| V. Component structure & reuse | PASS | `X.tsx`/`X.styles.ts`/`X.test.tsx`; no barrels; AppButton reused; Card/Text created once as genuinely shared primitives |
| VI. TypeScript strictness | PASS | Feature types in `features/profile/types.ts`; no `any` |
| VII. Centralized strings | PASS | All copy added under `profile` section of strings.json |
| VIII. Theming/responsive | PASS | Only existing tokens; createStyles factories; responsive via existing dimensions |
| IX. Backend layered architecture | N/A | No server change |
| X. TDD | PASS | Tests written first per task order (RED→GREEN) |
| XI. Testing standards | PASS | Behavior tests: roles, placeholders, error/retry, theme classes |
| XII. Code quality | PASS | No unrelated refactors; small focused units |
| XIII. Security | PASS | Reads only non-sensitive profile fields client-side |

## Project Structure

### Documentation (this feature)

```text
specs/008-profile-screen/
├── spec.md                 # Completed (+ Clarifications)
├── plan.md                 # This file
├── data-model.md           # View model + storage shapes
├── checklists/
│   ├── requirements.md     # Spec quality (16/16 passing)
│   ├── ux.md               # UX requirement checks
│   └── test.md             # Test-requirement checks
└── tasks.md                # Created by /speckit.tasks
```

### Source Code (repository root)

```text
client/
├── app/
│   └── profile.tsx                     # NEW route (role gate → feature screen)
└── src/
    ├── components/                     # shared primitives (new, genuinely shared)
    │   ├── Card/Card.tsx|styles.ts|test.tsx
    │   └── AppText/AppText.tsx|test.tsx
    ├── constants/strings.json          # + "profile" section
    └── features/profile/
        ├── types.ts                    # ProfileView, LoadState
        ├── services/
        │   ├── profileService.ts       # email resolution + Firestore fetch + mapping
        │   ├── profileService.test.ts
        │   ├── notificationPreference.ts # AsyncStorage read (display-only)
        │   └── notificationPreference.test.ts
        ├── hooks/
        │   └── useProfile.ts           # load/error/retry state machine
        └── components/ProfileScreen/
            ├── ProfileScreen.tsx       # screen composition
            ├── ProfileScreen.styles.ts
            └── ProfileScreen.test.tsx  # role variants, rows, actions, themes
```

Modified existing files:

```text
client/app/_layout.tsx                  # register nothing (Stack auto-registers routes)
client/src/features/menu/components/AppHeader/AppHeader.tsx        # avatar → Pressable → /profile
client/src/features/menu/components/AppHeader/AppHeader.styles.ts  # pressed state if needed
```

**Structure Decision**: Follows constitution IV/V exactly — route file is a thin
gate; all logic lives in `features/profile/`; the two primitives go to
`client/src/components/` because the spec mandates reusable Card/Text across this
and future screens.

## Key Reuse Points (verified)

- Role gating pattern: `app/menu.tsx` (`isRole(session.role)` + param check +
  `<Redirect>`)
- Email resolution: `getAuthenticatedEmail()`
  (`client/src/services/firebase/firebase.ts`) → fallback
  `peekPendingRegistrationEmail()` (`verifiedEmailSource.ts`); chef identity from
  `EXPO_PUBLIC_CHEF_EMAIL`
- Firestore access: `getFirebaseFirestore()` + `query(collection('users'),
  where('email','==',email))` — same read-only client pattern as
  `menuRealtime.ts`; doc shape per `server/src/services/userProfileService.ts`
  (`fullName`, `email`, `phoneNumber`, `role`)
- Buttons: `AppButton` (label/onPress/disabled/loading); theme via `useTheme()`
  + `createStyles(theme)` factory; avatar size token `dimensions.avatarSize`
  (44) exists — profile circle uses a larger dedicated value from spacing/radius
  tokens where possible

## Complexity Tracking

> No constitution violations to justify.
