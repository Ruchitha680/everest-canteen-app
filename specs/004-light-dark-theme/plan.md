# Implementation Plan: Implement Light and Dark Themes

**Branch**: `feature/light-dark-theme` | **Date**: 2026-08-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-light-dark-theme/spec.md`

## Summary

Layer device-driven Light/Dark appearance onto the static theme configuration delivered by
003. The single-source raw palette gains dark counterparts; two same-shaped semantic maps
(light/dark) resolve per the OS-reported scheme; one provider at the app root hands every
screen — User or Chef, current or future — the active resolved theme. Brand yellow hero
stays identical in both modes; everything else inverts for readability.

## Technical Context

**Language/Version**: TypeScript (strict), React Native 0.86 + Expo SDK 57 (Expo Router),
React 19

**Primary Dependencies**: react-native built-ins only (`useColorScheme`, Context API) —
no new libraries (constitution XII)

**Storage**: N/A (system-only theming; no persistence — spec FR-012)

**Testing**: Jest 29 + jest-expo (client project), `react-test-renderer`

**Target Platform**: Android + Web (constitution II; no iOS)

**Project Type**: Mobile app (single Expo client under `client/`)

**Performance Goals**: Theme resolution is O(1) map selection memoized per scheme change;
zero re-render cost when scheme is stable

**Constraints**: Zero color literals outside theme folder; hex-once rule preserved; live
scheme switching without restart

**Scale/Scope**: 1 provider, 2 palettes (~30 tokens each), 2 modules rewritten, 3 files
edited, existing Greeting component migrated as the reference consumer

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I Client/Server separation | ✅ | Client-only work |
| II Android + Web only | ✅ | `useColorScheme` supported on both; no iOS artifacts |
| III Expo Router / app dir routing only | ✅ | `_layout.tsx` change is layout composition only |
| IV Feature-based architecture | ✅ | Theme stays global infra in `src/theme/` |
| V Component structure | ✅ | Greeting keeps `.tsx`/`.styles.ts`/`.test.tsx` triad |
| VI TypeScript strictness | ✅ | `Theme`/`ColorToken` types exported; no `any` |
| VII Centralized strings | ✅ | Untouched |
| VIII Styling & theming | ✅ | Tokens stay in `client/src/theme/`; branding unchanged (yellow hero kept) |
| X TDD mandatory | ✅ | Tests written RED-first per phase below |
| XI Testing standards | ✅ | Behavior-focused tests beside components/modules |
| XII Code quality | ✅ | No new deps; superseded flat exports removed deliberately |

## Project Structure

### Documentation (this feature)

```text
specs/004-light-dark-theme/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output (dark mapping table)
├── quickstart.md        # Phase 1 output (validation guide)
└── tasks.md             # Phase F output (/speckit.tasks)
```

### Source Code (repository root)

```text
client/
├── app.json                          # + userInterfaceStyle automatic (FR-010)
├── app/
│   └── _layout.tsx                   # wrap Stack in ThemeProvider
└── src/theme/
    ├── colors.ts                     # palette + lightColors + darkColors (+ ColorToken)
    ├── typography.ts                 # createTypography(colors) factory (text styles per mode)
    ├── theme.ts                      # getTheme(scheme): Theme replaces static export
    └── ThemeProvider.tsx             # NEW: context + useTheme() hook
    └── theme.test.ts                 # extended RED-first: parity/invariants/fallback
    └── ThemeProvider.test.tsx        # NEW: provider behavior tests

client/src/components/Greeting/
├── Greeting.styles.ts                # static → createStyles(colors) factory
├── Greeting.tsx                      # consumes useTheme()
└── Greeting.test.tsx                 # renders inside provider; light + dark assertions
```

**Structure Decision**: All changes confined to the existing global theme folder plus the
root layout and one reference component migration. No new folders beyond the theme module.

## Complexity Tracking

> No constitution violations — table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
