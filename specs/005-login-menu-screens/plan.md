# Implementation Plan: Login Screen and Menu Screen

**Branch**: `005-login-menu-screens` | **Date**: 2026-08-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-login-menu-screens/spec.md`

## Summary

Replace the scaffold home screen with a polished branded Login screen (orange header,
"Welcome back" form, email + password inputs with show/hide, loading Sign In button,
exact-message validation) and add one shared role-aware Menu screen. Authentication is
static and local: a validly shaped email plus any non-empty password succeeds; the email
domain ending (`@everest.engineering`, case-insensitive) decides the role ("user" vs
"chef"), which is carried to the Menu screen via route params to drive greetings and
placeholder cards. Both screens consume the existing ThemeProvider (Light/Dark), the
existing Poppins font tokens, centralized strings, and responsive layout primitives — no
new dependencies, no network calls, no credential persistence.

## Technical Context

**Language/Version**: TypeScript (strict), React Native 0.86 + Expo SDK 57 (Expo Router),
React 19

**Primary Dependencies**: Existing only — expo-router (navigation), react-native built-ins
(`TextInput`, `KeyboardAvoidingView`, `ScrollView`, `useWindowDimensions`, `Platform`),
existing theme system (`ThemeProvider`/`useTheme`), `strings.json`. No new libraries
(constitution XII; @expo/vector-icons not installed — show/hide uses an accessible text
control).

**Storage**: N/A — credentials are never stored or logged (FR-013); role lives only in
route params for the duration of the navigation

**Testing**: Jest 29 + jest-expo client project, `react-test-renderer`; TDD RED → GREEN →
REFACTOR mandatory (constitution X)

**Target Platform**: Android + Web (constitution II; iOS explicitly excluded)

**Project Type**: Mobile app — single Expo client under `client/`

**Performance Goals**: Static sign-in resolves near-instantly behind a short simulated
loading state (~500 ms); theme resolution already memoized per scheme; form styles
memoized per breakpoint change

**Constraints**: Zero color literals or new fonts outside existing tokens (FR-019);
exact validation message strings from spec FR-007–FR-009 single-sourced in strings.json;
no absolute positioning of screen layouts (FR-022); keyboard must not cover the form
(FR-024)

**Scale/Scope**: 2 routes (`app/index.tsx`, `app/menu.tsx`), 2 features
(`features/auth/`, `features/menu/`), ~6 new component/logic files plus tests, 2 edited
files (`app/index.tsx`, `strings.json`), 1 additive theme token (`radius.field`),
Greeting scaffold triad removed with its route

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I Client/Server separation | ✅ | Client-only work; zero network calls; no secrets |
| II Android + Web only | ✅ | No `.ios.tsx`, no platform files planned |
| III Expo Router / app dir routing only | ✅ | `app/index.tsx` + `app/menu.tsx` stay thin: render feature components, parse role param |
| IV Feature-based architecture | ✅ | Login logic/UI under `features/auth/`, menu UI under `features/menu/` |
| V Component structure | ✅ | Each component gets `.tsx` / `.styles.ts` / `.test.tsx` triad; no index barrels |
| VI TypeScript strictness | ✅ | `Role` union type exported from feature types; no `any`; params parsed safely |
| VII Centralized strings | ✅ | All new user-facing copy added to `strings.json` (`auth`, `menu` sections); exact validation strings single-sourced |
| VIII Styling & theming | ✅ | Only existing color/font tokens consumed via `useTheme()`; Light/Dark via existing ThemeProvider; ONE additive layout token `radius.field = 18` added to `theme/radius.ts` (existing keys untouched) because spec mandates 16–20 px radii while existing `radius.button` is 28 |
| IX Backend layered architecture | ✅ | Server untouched |
| X TDD | ✅ | authService pure functions and both components tested RED-first |
| XI Testing standards | ✅ | Behavior-focused: role matrix incl. casing, validation messages, toggle, double-tap guard, theme rendering |
| XII Code quality | ✅ | No new dependencies; superseded Greeting scaffold removed as part of entry-point change (related, documented) |
| XIII Security | ✅ | Passwords transient in state only; never logged, stored, or hard-coded |

No violations. Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/005-login-menu-screens/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── ui-auth.md       #   login flow + static sign-in contract
│   └── ui-navigation.md #   route map & role-passing contract
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
client/
├── app/
│   ├── _layout.tsx                  # UNCHANGED — routes auto-register; screens own their StatusBar
│   ├── index.tsx                    # EDIT: renders <LoginScreen /> (was Greeting)
│   └── menu.tsx                     # NEW: parses role param → renders <MenuScreen role={role} />
└── src/
    ├── constants/
    │   └── strings.json             # EDIT: add "auth"/"menu" sections; remove orphaned "home"
    ├── features/
    │   ├── auth/
    │   │   ├── types.ts             # NEW: Role = 'user' | 'chef'; isRole guard; SignInResult types
    │   │   ├── services/
    │   │   │   ├── authService.test.ts   # NEW (RED-first): role matrix, casing, validation
    │   │   │   └── authService.ts         # NEW: validateEmail(), determineRole(), signIn()
    │   │   └── components/
    │   │       ├── AuthField/
    │   │       │   ├── AuthField.tsx          # NEW: labeled input (+error, optional secure toggle)
    │   │       │   ├── AuthField.styles.ts
    │   │       │   └── AuthField.test.tsx
    │   │       └── LoginScreen/
    │   │           ├── LoginScreen.tsx        # NEW: header + form + submit/loading orchestration
    │   │           ├── LoginScreen.styles.ts
    │   │           └── LoginScreen.test.tsx
    │   └── menu/
    │       └── components/
    │           ├── MenuCard/
    │           │   ├── MenuCard.tsx           # NEW: inert placeholder card
    │           │   ├── MenuCard.styles.ts
    │           │   └── MenuCard.test.tsx
    │           └── MenuScreen/
    │               ├── MenuScreen.tsx         # NEW: role-driven headings + card list
    │               ├── MenuScreen.styles.ts
    │               └── MenuScreen.test.tsx
    └── theme/
        └── radius.ts                   # EDIT (additive only): add `field: 18` token
```

Removed: `client/src/components/Greeting/` triad and its use in `app/index.tsx`
(scaffold demo superseded by the real entry flow; kept code would violate XII's
no-unused-code rule).

**Structure Decision**: Client-only feature inside the existing Expo app. Routes stay
thin in `app/` per constitution III; all behavior lives in two new feature folders per
constitution IV. The server side of the repo is untouched.
