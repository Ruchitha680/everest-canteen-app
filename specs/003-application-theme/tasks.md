# Tasks: Set Up Application Theme

**Input**: Design documents from `/specs/003-application-theme/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | quickstart.md ✅ | checklists ✅

**Tests**: No new component tests required — FR-014 freezes existing components/tests;
theme modules are pure constants exercised through the untouched Greeting suite plus a
small structural test added in Phase 2.

**Organization**: Phases follow implementation order; each numbered task lands as its own
incremental commit (capital letter, simple present tense).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Owning user story from spec.md (US1–US4)
- Exact file paths included in every description

## Path Conventions

Single Expo client under `client/`; all theme work inside `client/src/theme/` except one
startup edit in `client/app/_layout.tsx`. Commands run from repo root.

---

## Phase 1: Setup

- [x] T001 Create feature branch `feature/application-theme` from up-to-date `dev`
      (spec FR-015) — done during `/speckit.specify`
- [x] T002 Verify baseline: `npm install`, then typecheck/lint/format/test all green on
      unmodified tree before any theme change

---

## Phase 2: Structural safety net (TDD-style guard)

- [x] T003 [US1] Add `client/src/theme/theme.test.ts`: asserts every color value is a
        valid hex written exactly once across theme modules, every font name matches the
        Poppins weight-name pattern, and the combined `theme` object exposes all groups
        (colors, fonts, typography, spacing, radius, dimensions, shadow). RED first
        (module absent → test fails), GREEN after later phases. Commit:
        `Add theme structure tests`

---

## Phase 3: User Story 1 + US2 — Token modules (one commit each)

- [x] T004 [US1] [P] Create `client/src/theme/fonts.ts`: semantic keys regular/medium/
        semibold/bold/extrabold mapped to exact `Poppins_*` loadable names
        (data-model §3; spec FR-004). Commit: `Add Poppins font weight module`
- [x] T005 [US1] Rewrite `client/src/theme/colors.ts`: private palette with every raw hex
        exactly once; semantic names from data-model §2 including kept compatibility keys
        `background` (#ECA508) and `textPrimary`; export type helper
        (research R3; spec FR-001–FR-003). Commit: `Rewrite color tokens around shared palette`
- [x] T006 [US1] Extend `client/src/theme/spacing.ts` to xs/sm/md/lg/xl/xxl keeping
        legacy `s`=8 and `m`=16 aliases, and extend `client/src/theme/typography.ts` with
        nine named text styles assembled only from theme fonts/colors/sizes while keeping
        existing `family`/`size` exports (data-model §4; spec FR-006). Commit:
        `Extend spacing scale and named text styles`
- [x] T007 [US1] [P] Create three new modules per data-model §6–§8:
        `client/src/theme/radius.ts`, `client/src/theme/dimensions.ts`,
        `client/src/theme/shadow.ts` (shadow includes Android elevation alongside
        shadow* properties; spec FR-007–FR-010). Commit:
        `Add radius dimensions and shadow modules`
- [x] T008 [US1] Create `client/src/theme/theme.ts`: compose ONE object
        `{ colors, fonts, typography, spacing, radius, dimensions, shadow }` from the
        sibling modules — plain composition, NOT a barrel re-export (constitution V;
        spec FR-011). Commit: `Combine design values into single theme object`

**Checkpoint**: `npm run typecheck` green; T003 test now GREEN; grep finds zero color
hexes outside `client/src/theme/`.

---

## Phase 4: User Story 3 + US4 — Startup wiring & compatibility proof

- [x] T009 [US3] Update `client/app/_layout.tsx`: import and load ALL five Poppins
        weights via `useFonts` so every exposed weight exists before first render
        (spec FR-005). Commit: `Load all Poppins weights in root layout`
- [x] T010 [US4] Compatibility verification WITHOUT editing components or tests: run
        `npm run typecheck && npm run lint:client && npm run format:check:client &&
        npm run test:client` — all green proves branding unchanged
        (spec FR-014, SC-004). Commit (docs): tick remaining checklists and mark tasks
        complete — `Mark theme checklist complete`

**Checkpoint**: Full quality suite green; existing tests untouched and passing.

---

## Phase 5: Analyze & Polish

- [x] T011 Cross-artifact review vs constitution (no barrels, no duplicated values,
        strings location, strict TS); fold any fixes into the offending module's commit
- [x] T012 Final grep audits per quickstart.md (hex outside theme = none; Nunito/
        Georgia/Poppins literals outside theme = none)

---

## Dependencies

- T004/T005/T007 independent of each other (different files) but T006 depends on T004+
  T005 (text styles consume fonts+colors), T008 depends on T004–T007, T009 depends on
  T004, T010 depends on everything.
