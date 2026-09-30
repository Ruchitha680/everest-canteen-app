---

description: "Task list for implementing the Offline Screen feature"

---

# Tasks: Offline Screen

**Input**: Design documents from `/specs/014-offline-screen/`

**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

**Tests**: Required — the project constitution mandates TDD (Principle X). Tests are written first (RED) and must fail before implementation (GREEN) for each story.

**Organization**: Tasks are grouped by user story so each story can be implemented and verified independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story that maps to (US1, US2, US3)
- Include exact file paths. Repo is a monorepo: client code under `client/`, tests jest config at repo root `jest.config.js`.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependency install, strings, and test-mock groundwork for the offline feature.

- [X] T001 Install `@react-native-community/netinfo` via `npx expo install @react-native-community/netinfo` (run inside `client/`) and verify it appears in `client/package.json`
- [X] T002 [P] Add `"offline"` top-level group to `client/src/constants/strings.json`: `title` ("You're offline"), `message` ("Check your internet connection and try again."), `subtext` ("We'll take you back as soon as your connection is restored."), `tryAgain` ("Try Again"), `checking` ("Checking…") — single source of truth (Principle VII)
- [X] T003 [P] Register the official NetInfo jest mock globally in `jest.client.setup.js`: `jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock.js'))`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Connectivity plumbing every user story depends on (types, network-failure event, reachability check, connectivity hook, offline context).

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 [P] Create `client/src/features/offline/types.ts` with `OfflineState` (`isOffline`, `isChecking`, `retry`) and `ConnectivitySnapshot` (`isConnected: boolean | null`, `isInternetReachable: boolean | null`) per `data-model.md`
- [X] T005 [P] Create `client/src/services/api/networkEvents.ts`: `emitNetworkRequestFailed()` and `onNetworkRequestFailed(cb): () => void` (unsubscribe); no-op emission without subscribers (per `contracts/offline-feature.md`)
- [X] T006 Write `client/src/services/api/networkEvents.test.ts` covering subscribe → emit → unsubscribe (depends on T005)
- [X] T007 [P] Extend `client/src/services/api/apiClient.ts` to call `emitNetworkRequestFailed()` in the existing `fetch` catch block that throws `ApiError(0, 'NETWORK', …)` (additive — throw behavior unchanged, FR-008); extend existing apiClient tests to assert the emission happens on fetch rejection and nothing is emitted on success
- [X] T008 [P] Create `client/src/features/offline/services/reachability.ts`: `checkReachability(): Promise<boolean>` = run `NetInfo.refresh()` + a timeout-guarded (~4 s) `fetch(apiBaseUrl(), { method: 'GET', mode: 'no-cors' })`; resolves true only on a positive online reading or a resolving fetch (any HTTP outcome counts; only network-level failure/timeout → false) — per `research.md` R-003
- [X] T009 Write `client/src/features/offline/services/reachability.test.ts` mocking NetInfo + global fetch: success, network reject, timeout, NetInfo-only success paths (depends on T008)
- [X] T010 Create `client/src/features/offline/hooks/useConnectivity.ts`: subscribe to `NetInfo.addEventListener`; derive `isOffline` = (isConnected === false || isInternetReachable === false) with `null`/unknown treated as online (optimistic), ~1.5 s settle debounce on loss, instant clear on positive reading, sticky set via `onNetworkRequestFailed(...)` cleared only by a positive online signal — per `data-model.md` T1–T6 (depends on T004, T005, T007)
- [X] T011 Write `client/src/features/offline/hooks/useConnectivity.test.ts` driving the NetInfo listener callback: offline→online, online→offline (debounced), `null`→optimistic online, flapping no-flicker, request-failure→offline, recovery→cleared (depends on T010, T003)
- [X] T012 Create `client/src/features/offline/context/OfflineContext.tsx`: `OfflineProvider` + `useOffline()` exposing `{ isOffline, isChecking, retry }`; `retry()` sets `isChecking`, awaits `checkReachability()`, clears `isOffline` on success, always resets `isChecking` (per `contracts/offline-feature.md` §1); consumes `useConnectivity` (depends on T010, T008)
- [X] T013 Write `client/src/features/offline/context/OfflineContext.test.tsx`: provider default online, retry success → isOffline false, retry failure → stays true, `isChecking` lifecycle true then false (depends on T012)

**Checkpoint**: Foundation ready — client can now derive and expose one `isOffline` gate; user story implementation can begin.

---

## Phase 3: User Story 1 - User Sees Offline Screen When Connection Is Lost (Priority: P1) 🎯 MVP

**Goal**: FR-001, FR-002, FR-007 — when the connection drops the app shows the themed Offline screen (icon, title, message) automatically and blocks every route until connectivity returns.

**Independent Test**: Launch the app with a working connection, disable it at the device/browser level; the Offline screen appears without user action and no other screen is reachable while it is shown.

### Tests for User Story 1 (TDD — write first, ensure they fail) ⚠️

- [X] T015 [US1] Write `client/src/features/offline/components/OfflineScreen/OfflineScreen.test.tsx` (base): renders icon, `strings.offline.title`, `strings.offline.message` under `ThemeProvider colorScheme="light"`; Try Again `AppButton` present with label `strings.offline.tryAgain` and `accessibilityRole` (depends on T014, T002)
- [X] T017 [US1] Write `client/src/features/offline/components/OfflineGate/OfflineGate.test.tsx`: `useOffline` mocked — gate renders children only when online, overlays `OfflineScreen` when `isOffline`, Android `BackHandler` returns true while offline (blocks underlying navigation) (depends on T016)

### Implementation for User Story 1

- [X] T014 [US1] Create `client/src/features/offline/components/OfflineScreen/OfflineScreen.tsx` + `OfflineScreen.styles.ts`: full-screen themed container (`useTheme()`), `WifiOff` lucide icon, title, message, and a Try Again `AppButton` wired to `retry()` from `useOffline()` — base (no subtext/loading yet) (depends on T013, T002, emits no hard-coded colors)
- [X] T016 [US1] Create `client/src/features/offline/components/OfflineGate/OfflineGate.tsx` + `OfflineGate.styles.ts`: `flex: 1` wrapper rendering children then overlaying `OfflineScreen` absolutely when `useOffline().isOffline` (preserves hidden navigation stack, per `research.md` R-004); while offline register a `BackHandler` listener returning `true` (depends on T014)
- [X] T018 [US1] Wire into `client/app/_layout.tsx`: wrap `RootLayoutInner`'s returned tree with `<OfflineProvider>` and wrap `<StatusBar/>` + `<Stack/>` inside `<OfflineGate>` (layout stays thin; logic stays in the feature — Principle III) (depends on T016)

**Checkpoint**: User Story 1 fully functional — offline shows the screen and blocks all routes on Android + Web.

---

## Phase 4: User Story 2 - User Restores Connection via Try Again Button (Priority: P1)

**Goal**: FR-003, FR-004, FR-009 — Try Again re-checks the connection (with explanatory subtext and a checking state), restores access on success, keeps the user on the Offline screen on failure, and auto-recovers when the connection returns on its own.

**Independent Test**: With the connection disabled, re-enable it and press Try Again → normal access resumes exactly where the user was; with the connection still down, Try Again keeps the user on the Offline screen; recovery also happens automatically without pressing Try Again.

### Tests for User Story 2 (TDD — write first, ensure they fail) ⚠️

- [X] T020 [US2] Extend `client/src/features/offline/components/OfflineScreen/OfflineScreen.test.tsx`: subtext `strings.offline.subtext` rendered near the button; `loading`/`loadingLabel` on the Try Again `AppButton` when `isChecking`; pressing Try Again invokes `retry` (depends on T019)
- [X] T021 [US2] Extend `client/src/features/offline/context/OfflineContext.test.tsx` + `OfflineGate.test.tsx` user-journey tests: offline overlay visible → retry resolves online → gate hides; offline overlay visible → NetInfo listener reports online (auto-recovery, no retry) → gate hides (depends on T013 + T019)

### Implementation for User Story 2

- [X] T019 [US2] Extend `client/src/features/offline/components/OfflineScreen/OfflineScreen.tsx` + `OfflineScreen.styles.ts`: add subtext caption (`strings.offline.subtext`) below the button; pass `loading={isChecking}` and `loadingLabel={strings.offline.checking}` to the Try Again `AppButton`; ensure `onPress` calls the context `retry()` (depends on T018)

**Checkpoint**: User Stories 1 AND 2 work — full offline + recovery loop for P1.

---

## Phase 5: User Story 3 - Offline Screen Matches Platform and Theme (Priority: P2)

**Goal**: FR-005, FR-006 — the Offline screen correctly follows Light/Dark (no hard-coded overrides) and renders responsively on Android and Web.

**Independent Test**: Toggle theme Light/Dark and disable the connection on both Android and Web; the Offline screen renders correctly in every combination.

### Tests for User Story 3 (TDD — write first, ensure they fail) ⚠️

- [X] T024 [US3] Extend `client/src/features/offline/components/OfflineScreen/OfflineScreen.test.tsx`: render under `ThemeProvider colorScheme="light"` AND `"dark"` asserting the correct theme-driven style tokens; mock `useResponsive` (via `jest.mock` of `client/src/utils/responsive`) to assert compact (phone) vs desktop layout classes (depends on T023, T022)

### Implementation for User Story 3

- [X] T022 [US3] Theme-harden `client/src/features/offline/components/OfflineScreen/OfflineScreen.tsx` + `.styles.ts`: drive every color/typography/font from `createStyles(theme)` using `colors.surface`, `colors.text`, `colors.textSecondary`, `colors.heading`, `colors.accent` (no hex literals — FR-005); render `<StatusBar>` via `useActiveColorScheme()` mirroring the tabs layout pattern (depends on T019)
- [X] T023 [US3] Responsive Web layout in `OfflineScreen.styles.ts`: consume `useResponsive()` from `client/src/utils/responsive.ts` (compact single-column padding vs. wider centered `maxWidth` container) so it matches the rest of the app on Web (FR-006) (depends on T022)
- [X] T025 [US3] Accessibility pass on `OfflineScreen.tsx`: decorative icon `accessibilityElementsHidden`, title/message as semantic text roles, Try Again `AppButton` already `accessibilityRole="button"` (depends on T023)

**Checkpoint**: All user stories independently functional — theme + platform presentation complete.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verification, docs, and final quality gates across the whole feature.

- [X] T026 [P] Finalize `specs/014-offline-screen/quickstart.md` manual validation flows (Web DevTools offline / Android Airplane Mode, Try Again, auto-recovery, theme toggle, connected-Wi-Fi-but-no-internet case) and mark it as verified during implementation
- [X] T027 Run full quality gates from repo root: `npm run test:client`, `npm run typecheck`, `npm run lint:client`, `npm run format:check:client` — all green; no unrelated files changed; no iOS-specific code introduced (Definition of Done)
- [ ] T028 [MANUAL]  Manual regression on Web and Android: normal online app flows (login, menu, cart, orders) unchanged (FR-008) and verify quickstart steps end-to-end

### Bugfix follow-up — Offline screen on reload with a working connection

- [X] T029 `reachability.ts`: add `classifyNetInfoState` (`online` / `offline` / `unknown`) so a failed reachability probe is treated as unproven rather than as proof of no internet, and add `verifyOnline()` (refresh + probe) for the gate
- [X] T030 `reachability.ts`: stop probing the empty base URL — `apiBaseUrl()` returns `''` when `EXPO_PUBLIC_API_BASE_URL` is unset, and `fetch('')` resolves the current page on Web (so a genuinely offline device would "recover") while rejecting on native (so recovery never works)
- [X] T031 `useConnectivity.ts`: remove the unconditional first-reading branch that latched the gate on NetInfo's cached pre-reload value; the gate now latches only after the debounce **and** a backend verification confirms the outage
- [X] T032 `useConnectivity.ts`: coalesce request-failure broadcasts into a single refresh per window, discard stale verification results, and clear the resume-grace timer in `forceOnline`
- [X] T033 `apiClient.ts`: do not broadcast `networkRequestFailed` for aborted requests (a cancelled startup request is not an outage). The thrown `ApiError` contract is unchanged
- [X] T034 `OfflineGate.tsx`: render `LoadingScreen` while `isPending` instead of a blank surface
- [X] T035 Invert `useConnectivity.test.tsx` "first offline reading decides immediately without the settle window" — it asserted the defect. Add regression coverage for stale first readings, Wi-Fi-without-internet, coalescing, stale/unmounted verification results, `classifyNetInfoState`, the empty-base-URL guard, and abort suppression
- [ ] T036 [MANUAL] Reload the Web app and the Android build ~10x on a working connection and confirm the Offline screen never appears; then confirm Airplane Mode still shows it and **Try Again** restores access (this is the only proof the reported symptom is gone)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Setup; **blocks all user stories** (single `isOffline` gate + context).
- **User Stories (Phase 3+)**:
  - US1 (P1) starts after Phase 2 (depends on OfflineScreen base, OfflineGate, layout wiring).
  - US2 (P1) starts after US1 (extends the same `OfflineScreen.tsx` and gate-recovery tests).
  - US3 (P2) starts after US2 (polishes the same component).
  - US1 → US2 → US3 are intentionally sequential because they evolve the same `OfflineScreen`/gate files; each ends at a verifiable checkpoint.
- **Polish (Phase 6)**: After all user stories.

### Within Each User Story

- Tests written FIRST and failing (RED), then implementation (GREEN), then refactor (constitution Principle X).
- US1: OfflineScreen base → OfflineGate → layout wiring.
- US2: subtext/loading UI → recovery user-journey tests.
- US3: theme hardening → responsive Web → accessibility.

### Parallel Opportunities

- **Phase 1**: T001, T002, T003 fully parallel.
- **Phase 2**: T004 + T005 + T007 + T008 parallel; T006 after T005; T009 after T008; T010 after T004+T005+T007; T011 after T010; T012 after T010+T008; T013 after T012.
- **Phases 3–5**: sequential per story (shared component files). Within US1: T014 and T015 (test-first for the same file) are order-bound but T016/T017 parallel pair share no files with T014/T015 except OfflineScreen dependency — T016 needs T014 (gate overlays the screen).

```bash
# Phase 1 - everything at once:
Task: "Install netinfo dependency (client/package.json)"
Task: "Add offline strings group (strings.json)"
Task: "Add NetInfo jest mock (jest.client.setup.js)"

# Phase 2 - fire in parallel:
Task: "types.ts"
Task: "networkEvents.ts"
Task: "apiClient.ts emission"
Task: "reachability.ts"

# Phase 3 (US1) - gate + screen:
Task: "OfflineScreen.tsx + .styles.ts (depends on context)"
Task: "OfflineGate.tsx + .styles.ts (depends on OfflineScreen)"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1: Setup (T001–T003).
2. Phase 2: Foundational connectivity plumbing (T004–T013) — **blocks all stories**.
3. Phase 3: User Story 1 — offline detection + full-screen blocked gate (T014–T018).
4. **STOP and VALIDATE**: disable connection → Offline screen appears, all routes blocked; re-enable → auto-recovery (settle debounce + optimistic clear). This is the demoable MVP.

### Incremental Delivery

1. Setup + Foundational → connectivity foundation ready.
2. US1 → Offline gate blocks + shows screen (MVP).
3. US2 → Try Again re-check, subtext, checking state, auto-recovery (complete P1).
4. US3 → Light/Dark + responsive Web polish (P2).
5. Polish → quickstart verification + all quality gates green.

### Parallel Team Strategy

- Team A: Phase 1 + Phase 2 (all of it — connectivity is the shared spine).
- After Phase 2, work is serialized on `OfflineScreen.tsx` / `OfflineGate.tsx`: US1 → US2 → US3 by one implementer, or split US1 (recovery tests) to a second reviewer. No meaningful cross-story parallelism exists because all stories share the same few client files; prefer a single implementer with checklist checkpoints.

---

## Notes

- [P] tasks = different files, no dependencies.
- Tests are mandatory per constitution Principle X — every story lists its RED tests before implementation.
- Commit after each task or logical group; message per repo standard (e.g., `Implemented offline screen`).
- Stop at any checkpoint to validate the story independently.
- Avoid: vague tasks, same-file parallel conflicts, cross-story dependencies that break independence.
- Quality gates before done: `npm run test:client`, `npm run typecheck`, `npm run lint:client`, `npm run format:check:client` and no iOS artifacts.