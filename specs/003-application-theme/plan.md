# Implementation Plan: Set Up Application Theme

**Branch**: `feature/application-theme` | **Date**: 2026-08-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-application-theme/spec.md`

## Summary

Put every shared design value (colors, Poppins fonts, named text styles, spacing,
radii, dimensions, shadows) into small TypeScript modules under `client/src/theme/`,
combine them into one importable `theme` object, and load all five font weights at
startup — so every future User and Chef screen styles itself from one trusted place
with zero hardcoded values.

## Technical Context

**Language/Version**: TypeScript (strict) on React Native 0.86 / Expo SDK 57

**Primary Dependencies**: `@expo-google-fonts/poppins` (already installed), `expo-font`
via `useFonts` in the root layout — no new dependencies

**Storage**: N/A (pure configuration modules)

**Testing**: Jest via `jest-expo` (`npm run test:client`); type check
`npm run typecheck`; lint `npm run lint:client`; format `npm run format:check:client`

**Target Platform**: Android + Web (same single Expo app)

**Project Type**: Mobile app monorepo (`client/` + `server/`)

**Performance Goals**: N/A — static constants; zero runtime cost beyond one object

**Constraints**: No new libraries; no changes to existing components/tests; no barrel
files; strings stay out of the theme; brand yellow stays the Greeting background

**Scale/Scope**: 8 theme files, ~150 lines; consumed later by all EPIC 3–8 screens

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Rule | Status |
|------|--------|
| III/V: theme values live under `client/src/theme/` only | ✅ planned exactly there |
| V: NO barrel `index.ts` files | ✅ combined object lives in `theme.ts`, not an index |
| VI: strict TS, no `any`, no needless assertions | ✅ `as const` objects only |
| VII: strings centralized in `constants/strings.json` | ✅ theme holds styling only |
| VIII: colors/spacing/typography never duplicated | ✅ palette pattern: each hex once |
| VIII: existing colors/branding unchanged by this work | ✅ yellow bg + Poppins kept; tests untouched |

## Project Structure

### Documentation (this feature)

```text
specs/003-application-theme/
├── plan.md              # This file
├── research.md          # Why these choices (industry evidence)
├── data-model.md        # Token groups and their shapes
├── quickstart.md        # How a screen uses the theme + verification commands
├── checklists/
│   ├── requirements.md  # Spec quality gate (passed)
│   └── theme.md         # Implementation verification checklist
└── tasks.md             # Created by /speckit.tasks
```

### Source Code (repository root)

```text
client/
├── app/
│   └── _layout.tsx              # EDIT ONLY: load all 5 Poppins weights
└── src/
    └── theme/
        ├── colors.ts            # REWRITE: palette written once + semantic names
        ├── fonts.ts             # NEW: 5 exact Poppins weight names
        ├── typography.ts        # EXTEND: family/size kept + named text styles
        ├── spacing.ts           # EXTEND: xs–xxl scale
        ├── radius.ts            # NEW: card/button/category/statusPill
        ├── dimensions.ts        # NEW: header/avatar/category/content sizes
        ├── shadow.ts            # NEW: cross-platform shadow (incl. elevation)
        └── theme.ts             # NEW: single combined theme object (NOT a barrel)
```

**Structure Decision**: Extend the existing `client/src/theme/` folder in place. Existing
file names and exports (`colors`, `spacing`, `typography.family/.size`) are preserved so
the current Greeting component and its tests keep compiling and passing untouched. New
concerns get their own small module each; one composed `theme.ts` gives the "one place"
import required by the spec without violating the no-barrels rule.

## Complexity Tracking

> No constitution violations — table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
