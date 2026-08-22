# Research: Implement Light and Dark Themes

**Feature**: 004-light-dark-theme | **Date**: 2026-08-22

## R1: How the app learns the device appearance

**Decision**: React Native's built-in `useColorScheme()` hook.

**Rationale**: Idiomatic, reactive (re-renders on OS change — satisfies FR-003 live
switching), supported on Android and React Native Web (maps to `prefers-color-scheme`).
Returns `'light' | 'dark' | null`; `null` occurs on browsers with no preference and in
test environments.

**Alternatives considered**:
- `Appearance` API + manual event listeners — imperative wiring, easy to leak; hook does
  the same reactively.
- Third-party theming libraries (e.g., styled-components dark mode) — prohibited by
  constitution XII for this need.

## R2: How the resolved theme reaches every screen

**Decision**: One React Context provider mounted once at the root layout, exposing a
`useTheme()` hook. Optional `colorScheme` prop overrides the system value (used by tests;
not a user-facing toggle).

**Rationale**: Single resolution point (FR-004); zero per-screen setup so User/Chef and
all future screens inherit automatically (US2); context re-provides on scheme change so
consumers re-render live. The override prop sidesteps fragile mocking of native modules
under jest-expo while remaining invisible in production usage.

**Alternatives considered**: Prop drilling through every layout — violates reuse goal;
module-level mutable singleton — breaks React rendering model and testing.

## R3: Making existing styles theme-reactive

**Decision**: Convert module-scope static `StyleSheet.create` exports into factory
functions taking the active colors (`createStyles(colors)`), memoized per component via
`useMemo`. Greeting migrates first as the reference pattern for all future screens.

**Rationale**: Static styles are computed once at import time and can never respond to a
scheme change. The factory pattern is the standard RN approach and keeps the constitution
V file triad intact. Memoization avoids rebuilding style objects every render.

**Discovery driving scope**: 003's `typography.textStyles` bakes semantic colors in at
module load, so text styles must also become scheme-aware. `typography.ts` becomes a
factory `createTypography(colors)` consumed by theme composition; font families/sizes stay
mode-neutral data inside it.

## R4: Preserving the hex-once rule with two palettes

**Decision**: Keep the private-ish raw `palette` as the ONLY place hex literals exist.
Add ~13 new dark raw values to it. Define `lightColors` and `darkColors` as same-keyed
semantic maps whose values reference palette entries. Extend the structural test suite:
palette uniqueness, both maps source from palette, key-set parity, hero invariants,
inversion spot-checks.

**Rationale**: Extends 003's FR-002 guarantee into two modes without duplication (new
spec FR-006/FR-007). Parity enforced by test makes "forgot the dark token" fail loudly
(spec edge case).

## R5: Letting Android report the scheme at all

**Decision**: Add `"userInterfaceStyle": "automatic"` to `client/app.json`.

**Rationale**: Expo defaults Android to light-only config; without this flag the OS
setting never reaches JS on Android (FR-010). No equivalent is needed for web.

## R6: Fallback behavior

**Decision**: Any non-`'dark'` result (`'light'`, `null`, `undefined`) resolves Light.

**Rationale**: Matches spec assumption; light is today's shipped look, making fallback
the least surprising default. Documented in quickstart for testers.
