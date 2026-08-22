# Tasks: Implement Light and Dark Themes

**Input**: Design documents from `/specs/004-light-dark-theme/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ |
quickstart.md ✅ | checklists ✅

**Tests**: TDD is MANDATORY (constitution X). Structural/provider/component tests are
written RED-first in Phases 2, 4, and 6 before the code that satisfies them.

**Organization**: Phases follow RED → GREEN → REFACTOR. Each numbered task lands as its
own incremental commit (capital letter, simple present tense).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Owning user story from spec.md (US1–US4)
- Exact file paths included in every description

## Path Conventions

All work inside `client/` (theme folder + root layout + app config + one reference
component). Commands run from repo root.

---

## Phase 1: Setup

- [x] T001 Verify baseline: `npm install`, then `npm run typecheck && npm run lint:client && npm run format:check:client && npm run test:client` all green on unmodified tree before any change

---

## Phase 2: RED — structural contract tests (US1/US3)

- [x] T002 Extend `client/src/theme/theme.test.ts` for scheme-aware resolution:
        key-set parity between light/dark maps (I2); every raw hex still written once in
        palette and referenced by both maps (I1); hero tokens identical across modes —
        background/textPrimary/accent/price/activeTab/textOnAccent (I3, spec FR-005);
        non-dark scheme resolves light (I4); text styles source colors from the active
        map only (I5); dark spot-checks — surface/card invert to dark values, heading/
        text flip light. Confirm suite FAILS for the right reason (getTheme absent).
        Commit: `Extend theme structure tests for dual palettes`

---

## Phase 3: GREEN — token modules (US1/US3)

- [x] T003 Rewrite `client/src/theme/colors.ts`: add ~13 dark raw values to `palette`
        exactly once; define `lightColors` (today's semantic map) and `darkColors`
        (data-model §3 mapping) with identical keys; export `type ColorToken` and
        `type ColorTokenMap`; remove flat legacy `colors` export (spec FR-006/FR-007,
        FR-013). Commit: `Add dark palette and semantic color maps`
- [x] T004 Rewrite `client/src/theme/typography.ts` as `createTypography(colors:
        ColorTokenMap)` returning `{ family, size, textStyles }` with text-style colors
        sourced from the passed map (research R3; spec FR-013). Commit:
        `Make text styles scheme-aware`
- [x] T005 Rewrite `client/src/theme/theme.ts`: export `getTheme(scheme): Theme`
        composing static groups once and selecting `colors` + derived typography per
        scheme (`scheme === 'dark' ? dark : light`); export `type Theme`; remove static
        `theme` export (data-model §4; spec FR-001–FR-004). Commit:
        `Resolve theme by color scheme`

**Checkpoint**: `npm run test:client` — Phase 2 tests GREEN; typecheck green.

---

## Phase 4: Provider (US2)

- [x] T006 Create `client/src/theme/ThemeProvider.test.tsx` (RED: default light under
        jsdom, dark via `colorScheme` override, `useTheme()` throws outside provider)
        then `client/src/theme/ThemeProvider.tsx` (GREEN): context holding resolved
        `Theme`, optional `colorScheme` prop overriding system value, memoized
        `getTheme`, descriptive error outside provider (research R2; spec US2).
        Commit: `Add theme provider with useTheme hook`

---

## Phase 5: App wiring (US1)

- [x] T007 Update `client/app/_layout.tsx`: wrap `<Stack />` in `<ThemeProvider>`
        (FR-004 root-level resolution). Commit: `Provide resolved theme at app root`
- [x] T008 Update `client/app.json`: add `"userInterfaceStyle": "automatic"` so Android
        reports the system setting (FR-010, research R5). Commit:
        `Enable system appearance reporting`

---

## Phase 6: Reference component migration (US2/US3)

- [x] T009 Update Greeting as the canonical consumer pattern:
        1. RED — extend `client/src/components/Greeting/Greeting.test.tsx`: render
           wrapped in `ThemeProvider`, assert container/greeting/subtitle resolve active
           palette values under default (light) AND `"dark"` override.
        2. GREEN — convert `Greeting.styles.ts` to
           `createStyles({ colors, spacing, typography }: Theme)` factory per data-model
           style-factory convention; `Greeting.tsx` consumes `useTheme()` +
           `useMemo(() => createStyles(theme), [theme])`.
        3. REFACTOR — align with quickstart's documented pattern verbatim.
        Commit: `Consume resolved theme in greeting`

---

## Phase 7: Verification & polish (US4)

- [ ] T010 Run full gates: typecheck / lint / format-check / test all green; run
        hardcoded-hex audit from quickstart (expect empty output)
- [ ] T011 Cross-artifact consistency pass vs constitution; tick this file and
        `checklists/theme-mode.md`; commit docs — `Mark theming checklist complete`

---

## Dependencies

- T002 before T003–T005 (tests define the contract)
- T003 before T004/T005 (typography/theme consume color maps/types)
- T005 before T006 (provider wraps getTheme)
- T006 before T007/T009 (wiring and migration consume provider)
- T007/T008 independent of each other; T009 depends on T006
- T010 after everything; T011 last
