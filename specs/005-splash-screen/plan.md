# Implementation Plan: Set Up Splash Screen for User and Chef

**Branch**: `feature/splash-screen` | **Date**: 2026-08-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-splash-screen/spec.md`

## Summary

Replace the temporary greeting widget with a real branded launch experience. The first
route becomes a full-screen splash on the constant brand yellow: a hand-built food-dome
mark above the large "E. Canteen" wordmark with the "Your canteen simplified" tagline
underneath. After 2 seconds the splash replaces itself with a themed Sign In placeholder
route that EPIC 3 will flesh out. Everything visible comes from the shared scheme-aware
theme (`useTheme()`) and the centralized strings file; the greeting component trio and
its string entries are retired. One new ink token (`onBrand`) joins both palettes so
text stays dark-on-yellow readable in either mode.

## Technical Context

**Language/Version**: TypeScript (strict), React Native 0.86 + Expo SDK 57 (Expo Router),
React 19

**Primary Dependencies**: react-native built-ins only (`View`, `Text`, `StyleSheet`,
`setTimeout`/`clearTimeout`) — no new libraries; logo uses zero image/SVG assets

**Storage**: N/A (pure presentation + timed navigation; no persistence)

**Testing**: Jest 29 + jest-expo (client project), `react-test-renderer`, fake timers for
the 2-second handoff, mocked `expo-router` navigator

**Target Platform**: Android + Web (constitution II; no iOS)

**Project Type**: Mobile app (single Expo client under `client/`)

**Performance Goals**: Splash renders in one pass; timer is a single `setTimeout` cleaned
up on unmount; no animations or re-render loops

**Constraints**: Zero hex/Poppins literals outside theme folder; zero user-facing strings
outside `strings.json`; replace-based navigation only

**Scale/Scope**: 1 new component triad (`SplashScreen`), 1 new route (`app/sign-in.tsx`),
2 theme modules extended (`colors.ts`, `typography.ts`), 1 route rewritten
(`app/index.tsx`), 1 component directory deleted (`Greeting/`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I Client/Server separation | ✅ | Client-only work |
| II Android + Web only | ✅ | Plain RN primitives; nothing platform-specific |
| III Expo Router / app dir routing only | ✅ | Uses `router.replace('/sign-in')`; sign-in lives at `app/sign-in.tsx` |
| IV Feature-based architecture | ✅ | SplashScreen is a self-contained component folder |
| V Component structure | ✅ | `.tsx` / `.styles.ts` / `.test.tsx` triad |
| VI TypeScript strictness | ✅ | Typed via existing `Theme` contract; no `any` |
| VII Centralized strings | ✅ | New app/signIn keys in `strings.json`; greeting keys removed with their consumer |
| VIII Styling & theming | ✅ | Branding unchanged (yellow hero); one symmetric token addition, styles from typography module |
| X TDD mandatory | ✅ | Tests written RED-first per phase below |
| XI Testing standards | ✅ | Behavior-focused tests beside components/modules |
| XII Code quality | ✅ | No new deps; dead code deleted deliberately |

## Project Structure

### Documentation (this feature)

```text
specs/005-splash-screen/
├── spec.md                # Done (committed)
├── checklists/
│   ├── requirements.md    # Done (committed)
│   └── splash-branding.md # Done (committed)
├── plan.md                # This file
├── research.md            # Phase 0 output
├── data-model.md          # Phase 1 output (strings + tokens + routes)
├── quickstart.md          # Phase 1 output (validation guide)
└── tasks.md               # Phase F output (/speckit.tasks)
```

### Source Code (repository root)

```text
client/
├── app/
│   ├── _layout.tsx                    # unchanged (ThemeProvider already at root)
│   ├── index.tsx                      # rewritten: renders <SplashScreen />
│   └── sign-in.tsx                    # NEW: themed placeholder route
├── src/constants/
│   └── strings.json                   # app.name/app.tagline + signIn.* ; home.* removed
└── src/
    ├── theme/
    │   ├── colors.ts                  # + onBrand token mapped identically in both palettes
    │   ├── typography.ts              # + appTitle / appTagline named text styles
    │   └── theme.test.ts              # + assertions for new token parity & style presence
    └── components/
        ├── SplashScreen/
        │   ├── SplashScreen.tsx       # NEW: mark + wordmark + tagline + timed handoff
        │   ├── SplashScreen.styles.ts # NEW: createStyles(theme) factory
        │   └── SplashScreen.test.tsx  # NEW: RED-first behavior tests
        └── Greeting/                  # DELETED (component, styles, tests)
```

**Structure Decision**: One new feature component folder plus one new route file; theme
modules gain additive entries only; the replaced widget is removed outright rather than
kept dormant.

## Complexity Tracking

> No constitution violations — table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
