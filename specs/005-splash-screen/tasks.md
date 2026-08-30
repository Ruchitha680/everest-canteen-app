# Tasks: Set Up Splash Screen for User and Chef

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Created**: 2026-08-22

**Tests are mandatory** for every code task (constitution X); each phase lands as its own
incremental commit with a capital-letter present-tense message.

## File Creation Order

Theme tokens → strings → component tests (RED) → component (GREEN) → routes → deletion
→ checklist sign-off.

---

## Phase 1: Theme extensions (additive only)

- [ ] **T001** Add symmetric `onBrand` token to `lightColors` and `darkColors` in
      `client/src/theme/colors.ts`, both mapping to `palette.textOnAccentInk`; extend
      `theme.test.ts` with parity + identical-value assertions (RED first).
- [ ] **T002** Add `appTitle` and `appTagline` named text styles to
      `client/src/theme/typography.ts` per data-model table; extend `theme.test.ts`
      assertions for both styles (RED first).
- [ ] **T003** Run client tests; all green including new assertions.

## Phase 2: Centralized strings

- [ ] **T004** Restructure `client/src/constants/strings.json`: add `app.name`,
      `app.tagline`, `signIn.title`, `signIn.subtitle`; keep `home.*` until Phase 5.

## Phase 3: SplashScreen component (TDD)

- [ ] **T005** Write `client/src/components/SplashScreen/SplashScreen.test.tsx` covering
      quickstart behaviors 1–6 (strings render, constant yellow across schemes,
      onBrand ink across schemes, appTitle/appTagline styles, single replace at 2000 ms,
      zero navigation after early unmount). Verify RED.
- [ ] **T006** Implement `SplashScreen.styles.ts` (`createStyles(theme)` factory:
      container, markDome, markKnob, markBase, title, tagline — theme-scale values only)
      and `SplashScreen.tsx` (useTheme + useRouter; dome/knob/base mark; timer effect
      with cleanup). Verify GREEN.

## Phase 4: Routes

- [ ] **T007** Rewrite `client/app/index.tsx` to render `<SplashScreen />`.
- [ ] **T008** Create `client/app/sign-in.tsx`: themed placeholder rendering
      `signIn.title` + `signIn.subtitle` via useTheme tokens and a colocated styles
      factory.

## Phase 5: Retire the greeting widget

- [ ] **T009** Delete `client/src/components/Greeting/` (component, styles, tests) and
      remove the `home` section from `strings.json` in the same commit; confirm no
      imports reference Greeting anywhere.
- [ ] **T010** Search gates: zero hex/Poppins literals outside `src/theme/`; zero splash/
      sign-in sentences outside `strings.json`.

## Phase 6: Verification & sign-off

- [ ] **T011** Full quality suite green: `npm run test:client`,
      `npm run typecheck && npm run typecheck:server`, `npm run lint:client`,
      `npm run format:check:client`.
- [ ] **T012** Walk `checklists/splash-branding.md` against the running app; tick every
      box and commit the updated checklist.

---

## Dependencies

- T001–T002 before T005 (tests reference new tokens/styles).
- T004 before T005 (component tests read new string keys).
- T006 after T001–T004 (GREEN needs everything above).
- T007 after T006; T008 independent of T006 but before T011.
- T009 strictly after T007 (index must no longer import Greeting first).
- T010–T012 last.

## Parallel Opportunities

- T002 can proceed alongside T001 (different files, shared test file serialized).
- T008 can be built while T005/T006 iterate (separate route file).

## Validation (Final)

- [ ] All quality gates green (see T011 commands).
- [ ] Constitution VIII/IX searches clean (T010).
- [ ] Branding checklist fully ticked (T012).
- [ ] Commit history shows one incremental commit per phase with capital-letter
      present-tense messages.
