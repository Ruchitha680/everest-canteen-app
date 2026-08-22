---
description: "Task list for Login Screen and Menu Screen"
---

# Tasks: Login Screen and Menu Screen

**Input**: Design documents from `/specs/005-login-menu-screens/`

**Prerequisites**: plan.md ✅ · spec.md ✅ · research.md ✅ · data-model.md ✅ · contracts/ui-auth.md ✅ · contracts/ui-navigation.md ✅ · quickstart.md ✅

**Tests**: INCLUDED — the project constitution (`.specify/memory/constitution.md`, Principle X) mandates TDD (RED → GREEN → REFACTOR) as non-negotiable. Every implementation task is preceded by failing-test tasks in the same story phase.

**Organization**: Tasks are grouped by user story (spec.md US1–US5) so each story can be implemented, tested, and demoed independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1…US5 per spec.md)
- Exact file paths included in every description

## Path Conventions

Client-only feature inside the existing Expo app (per plan.md): all source under `client/app/` (thin routes) and `client/src/features/{auth,menu}/`; shared edits in `client/src/constants/strings.json` and `client/src/theme/radius.ts`. Commands run from repo root.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Shared design values and copy that multiple stories consume

- [x] T001 [P] Add ONE additive token `field: 18` to the existing export in client/src/theme/radius.ts (do not modify existing keys `card`, `button`, `category`, `statusPill`; update `RadiusToken` implicitly via the object). This satisfies spec radii (inputs 16–20 px, button 18–20 px) without duplicating literals (research R9).
- [x] T002 [P] Add "auth" and "menu" sections to client/src/constants/strings.json containing ALL copy from contracts/ui-auth.md §3 and data-model.md Menu Content Model: appName "E. Canteen", welcomeTitle "Welcome back", welcomeSubtitle "Sign in to your account", labels/placeholders (emailAddress "Email address", emailPlaceholder "you@example.com", password "Password"), show/hide labels, signIn "Sign In", signingIn loading label, exact errors (`auth.errors.emailRequired` "Email address is required.", `auth.errors.passwordRequired` "Password is required.", `auth.errors.emailInvalid` "Please enter a valid email address."), menu.welcomeTemplate "Welcome {role}" / headingTemplate "{role} Menu" / roleLabel "Role:" / cards.user ["Menu Item","Orders","Profile"] / cards.chef ["Manage Menu","Orders","Profile"]. KEEP the existing `"home"` section untouched until T012 removes it (Greeting still consumes it).

**Checkpoint**: `npm run typecheck && npm run lint:client && npm run test:client` still green — additive changes only.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared type vocabulary every story imports

**⚠️ CRITICAL**: No user story work begins until this phase is complete

- [x] T003 [P] Create client/src/features/auth/types.ts exporting exactly what contracts/ui-auth.md §1 declares: `export type Role = 'user' | 'chef'`, `export type ValidationError = 'emailRequired' | 'passwordRequired' | 'emailInvalid'`, `export type SignInResult = { ok: true; role: Role } | { ok: false; error: ValidationError }`, plus `isRole(value: unknown): value is Role` narrowing only the literal `'user'`/`'chef'` strings (used by route params per contracts/ui-navigation.md). No `any`.

**Checkpoint**: Foundation ready — US1–US5 phases can proceed (sequentially or in parallel across developers).

---

## Phase 3: User Story 1 — Sign in and land on the role-aware menu screen (Priority: P1) 🎯 MVP

**Goal**: Valid email + non-empty password statically signs in, determines role case-insensitively, and replaces onto `/menu?role=<role>` which greets the person by role.

**Independent Test**: From `/`, submit `chaitanya@everest.engineering` + any password → see "Welcome User"/"User Menu"/"Role: User"; Back, submit `chef@gmail.com` → same route shows Chef wording (quickstart B/C).

### Tests for User Story 1 ⚠️ RED first

> Write these BEFORE implementation; confirm they FAIL for the expected reason.

- [x] T004 [P] [US1] Write failing unit tests in client/src/features/auth/services/authService.test.ts covering: `determineRole` matrix — everest.engineering suffix in lower/UPPER/Mixed case → 'user'; gmail.com/yahoo/example.com/other domains any casing → 'chef'; trimmed input (`  user@everest.engineering  `) → 'user'. `validateEmail` accepts all spec positives incl. mixed case, rejects `chaitanya@`, `hello world`, ``. `signIn` resolves `{ok:true, role}` after ~500 ms (use Jest fake timers advancing `SIGN_IN_LATENCY_MS`). Import expected values only from types.ts — no implementation import yet.
- [x] T006 [P] [US1] Write failing component tests in client/src/features/auth/components/AuthField/AuthField.test.tsx: renders label + placeholder from props; controlled value updates fire onChangeText; passes keyboardType through (email-address for email usage); renders error text below input when `error` provided; renders inside ThemeProvider with `colorScheme="light"` (repo pattern from 004).
- [x] T008 [P] [US1] Write failing component tests in client/src/features/auth/components/LoginScreen/LoginScreen.test.tsx: renders white bold appName, welcomeTitle, welcomeSubtitle (values read from strings.json auth section); renders two labeled AuthFields (email with placeholder, password masked); renders "Sign In" button; submitting valid credentials calls `signIn` then navigates — mock `expo-router`'s `router.replace` and assert called with pathname '/menu' and params `{role:'user'}` for everest email, `{role:'chef'}` otherwise; mocks authService.signIn via jest.mock.
- [x] T010 [P] [US1] Write failing component tests in client/src/features/menu/components/MenuScreen/MenuScreen.test.tsx: given `role="user"` renders strings-derived "Welcome User", "User Menu", "Role: User"; given `role="chef"` renders "Welcome Chef", "Chef Menu", "Role: Chef".

### Implementation for User Story 1

- [x] T005 [US1] Implement client/src/features/auth/services/authService.ts to GREEN T004: export `SIGN_IN_LATENCY_MS = 500`; `validateEmail` trims then tests `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`; `determineRole` trims+lowercases then `endsWith('@everest.engineering')` → 'user' else 'chef'; `signIn(email,password)` returns Promise resolving per contract table (failure branches may throw nothing yet — resolve `{ok:false,error}` for empties/malformed now, refined in US2) and delays success via fake-timer-friendly `setTimeout`. Zero logging of parameters.
- [x] T007 [US1] Implement client/src/features/auth/components/AuthField/AuthField.tsx and AuthField.styles.ts to GREEN T006: ~64 px height, borderRadius `radius.field`, background `theme.card`, border `theme.cardBorder`, label font `fonts.medium` colored `theme.heading`, error text `theme.error`; memoized `createStyles(theme)` factory pattern (Greeting reference); accept optional `secure` prop wiring TextInput `secureTextEntry={secure}` (toggle itself arrives in US3).
- [x] T009 [US1] Implement client/src/features/auth/components/LoginScreen/LoginScreen.tsx and LoginScreen.styles.ts to GREEN T008: full-width header background `theme.accent` (fixed desktop-baseline height 310 for now; responsiveness arrives in US5) with centered white extrabold appName; scrollable form area (ScrollView `keyboardShouldPersistTaps="handled"`) centered max-width 580 containing welcome copy, email AuthField (keyboardType email-address), password AuthField (secure), full-width accent Sign In button (height ≈64, borderRadius `radius.field`, semibold white label using `theme.textOnAccent`); local state for email/password/errors/isSubmitting; submit calls `authService.signIn`, on `ok:true` `router.replace({pathname:'/menu', params:{role}})`; wrap web-only in `KeyboardAvoidingView behavior="padding"` via Platform check; local `<StatusBar style="light" />` over orange header; NO absolute positioning.
- [x] T011 [US1] Implement client/src/features/menu/components/MenuScreen/MenuScreen.tsx and MenuScreen.styles.ts to GREEN T010 (minimal): surface background `theme.surface`, centered heading block — welcome line (interpolate role word into strings template), heading template, `theme.accent`-colored role line prefixed by strings menu.roleLabel; local adaptive `<StatusBar>`; card list arrives in US4.
- [x] T012 [US1] Wire entry flow per contracts/ui-navigation.md: replace body of client/app/index.tsx with `<LoginScreen />` import from features/auth; create client/app/menu.tsx reading `useLocalSearchParams<{role?:string}>()`, rendering `<MenuScreen role={role} />` when `isRole(role)` else `<Redirect href="/" />`; delete client/src/components/Greeting/Greeting.tsx, Greeting.styles.ts, Greeting.test.tsx; remove the now-orphaned `"home"` section from client/src/constants/strings.json. Do NOT modify app/_layout.tsx.

**Checkpoint**: `npm run test:client && npm run typecheck && npm run lint:client` green. Manual: quickstart.md B (user flow) and C (chef flow) succeed; hardware/browser Back from `/menu` does NOT resubmit the form (replace semantics).

---

## Phase 4: User Story 2 — Clear validation before sign-in is attempted (Priority: P1)

**Goal**: Empty/malformed submissions are blocked with the three exact inline messages; navigation never fires on invalid input.

**Independent Test**: On `/`: tap Sign In empty → "Email address is required."; fill email only → "Password is required."; enter `chaitanya@` + password → "Please enter a valid email address."; URL stays `/` in every case (quickstart E).

### Tests for User Story 2 ⚠️ RED first

- [x] T013 [P] [US2] Extend client/src/features/auth/services/authService.test.ts with failing cases: `''`/whitespace-only email → `{ok:false,error:'emailRequired'}`; filled email + `''`/whitespace-only password → `'passwordRequired'`; well-shaped-looking garbage (`chaitanya@`, `hello world`) with password → `'emailInvalid'`; surrounding-whitespace email is TRIMMED before every check (`  chef@gmail.com  ` succeeds); precedence emailRequired → passwordRequired → emailInvalid; assert returned error keys only (no message duplication here).
- [x] T015 [P] [US2] Extend client/src/features/auth/components/LoginScreen/LoginScreen.test.tsx with failing cases: tapping Sign In under each failure condition renders the EXACT string from strings.json `auth.errors.*` beneath the corresponding field (query by text), `router.replace` is NOT called for any failing submit, and no error renders when a subsequent valid submit succeeds.

### Implementation for User Story 2

- [x] T014 [US2] Complete failure branches in client/src/features/auth/services/authService.ts to GREEN T013: trim inputs first; emptiness checks precede shape check per contract precedence; whitespace-only counts as empty; return discriminated results — never throw, never log values.
- [x] T016 [US2] Wire validation UX in client/src/features/auth/components/LoginScreen/LoginScreen.tsx to GREEN T015: map `SignInResult.error` → strings.json key → pass message string into the matching AuthField `error` prop; short-circuit before `signIn` when local emptiness/shape fails is FORBIDDEN — always go through `authService.signIn` result so logic stays single-sourced; clear stale errors only on next submit attempt (no invented clearing-on-keystroke).

**Checkpoint**: quickstart E table passes verbatim; authService failure matrix green alongside US1 suite.

---

## Phase 5: User Story 3 — Comfortable, trustworthy sign-in interaction (Priority: P2)

**Goal**: Password show/hide toggle preserves the typed value; pending sign-in visibly loads and swallows duplicate taps.

**Independent Test**: Type password, toggle Show/Hide twice → characters mask/unmask, value intact (submit still works). Double-tap Sign In rapidly on valid form → exactly one navigation (quickstart F/G).

### Tests for User Story 3 ⚠️ RED first

- [x] T017 [P] [US3] Extend client/src/features/auth/components/AuthField/AuthField.test.tsx with failing cases: with `secure`, input masks by default; toggle button (accessibilityRole "button") flips masking AND its accessibilityLabel between Show-password/Hide-password wordings from strings.json; the TextInput VALUE is identical before/after each toggle.
- [x] T018 [P] [US3] Extend client/src/features/auth/components/LoginScreen/LoginScreen.test.tsx with failing cases: while mocked `signIn` promise is pending, button shows the signingIn loading indication and is disabled; firing a second press event during pending produces exactly ONE `router.replace` call after resolution; state resets if promise rejects (defensive).

### Implementation for User Story 3

- [x] T019 [US3] Add secure toggle in client/src/features/auth/components/AuthField/AuthField.tsx to GREEN T017: trailing Pressable+Text inside the field row when `secure` is set; local boolean flips `secureTextEntry` only; label/spacing styled via AuthField.styles.ts additions (contrast-safe colors from active theme, never literals).
- [x] T020 [US3] Implement submission guard in client/src/features/auth/components/LoginScreen/LoginScreen.tsx to GREEN T018: `isSubmitting` set synchronously BEFORE awaiting `signIn` and cleared in `finally`; disable button + swap label to strings signingIn (with ActivityIndicator) while true; ignore presses entirely when already true (guard clause, not just disabled attribute, for double-tap races).

**Checkpoint**: quickstart F and G pass; full jest suite green including timing-based cases (fake timers).

---

## Phase 6: User Story 4 — One menu screen that reflects who you are (Priority: P2)

**Goal**: Menu screen shows complete role-specific content: welcome, heading, explicit Role line, and the six-title placeholder card sets — cards visually complete but functionally inert.

**Independent Test**: Sign in as each role → exact heading set + card set per data-model.md table; tapping any card does nothing anywhere (quickstart C/H).

### Tests for User Story 4 ⚠️ RED first

- [x] T021 [P] [US4] Write failing tests in client/src/features/menu/components/MenuCard/MenuCard.test.tsx: renders the title string passed via prop; is pressable (fires onPress prop if provided); performs NO navigation on press when onPress absent (spy on expo-router stays cold); uses ThemeProvider light scheme for snapshot-style token assertions.
- [x] T022 [P] [US4] Extend client/src/features/menu/components/MenuScreen/MenuScreen.test.tsx with failing cases: user sees cards titled exactly Menu Item, Orders, Profile; chef sees Manage Menu, Orders, Profile; titles come from strings.json menu.cards arrays (import and compare); card count matches role.

### Implementation for User Story 4

- [x] T023 [US4] Implement client/src/features/menu/components/MenuCard/MenuCard.tsx and MenuCard.styles.ts to GREEN T021: card container background `theme.card`, border `theme.cardBorder`, radius `radius.card`, medium-font title in `theme.text`; Pressable wrapper calling optional onPress — omit handler entirely when prop undefined so taps are provably inert placeholders (FR-018).
- [x] T024 [US4] Render card lists in client/src/features/menu/components/MenuScreen/MenuScreen.tsx to GREEN T022: derive titles from role via the Menu Content Model mapping (data-model.md) sourced from strings.json; map to MenuCards inside the scrollable column beneath the heading block; cap list width 580 centered (desktop) — full refinement in US5.

**Checkpoint**: quickstart C and H pass for BOTH roles; US1 navigation still intact.

---

## Phase 7: User Story 5 — Branded look that adapts to theme and device (Priority: P3)

**Goal**: Both screens honor Light/Dark everywhere and adapt layout across phone/tablet/desktop widths within spec ranges (header 240/310 px, form ≤580 px, 16 px mobile padding), keyboard-safe.

**Independent Test**: Toggle OS appearance and resize browser window across <900 px and >900 px: colors flip correctly per FR-020, header height and form width match ranges, nothing stretches edge-to-edge on desktop (quickstart A/I).

### Tests for User Story 5 ⚠️ RED first

- [x] T025 [P] [US5] Extend client/src/features/auth/components/LoginScreen/LoginScreen.test.tsx with failing cases: render with ThemeProvider `colorScheme="dark"` → header/button still accent-colored while page surface/card/border/text resolve to dark tokens (assert via styles created from `getTheme('dark')`); mock `useWindowDimensions` narrow (≤900) vs wide (>900) → compact header height (240±10) + smaller title vs tall header (310±10) + form maxWidth 580.
- [x] T026 [P] [US5] Extend client/src/features/menu/components/MenuScreen/MenuScreen.test.tsx with failing cases: dark scheme renders dark surface/card tokens; wide viewport caps content width 580 and centers it.

### Implementation for User Story 5

- [x] T027 [US5] Make client/src/features/auth/components/LoginScreen/LoginScreen.styles.ts fully responsive per research R7/R9: component-local `MOBILE_MAX_WIDTH = 900` breakpoint off `useWindowDimensions`; header height 310 wide / 240 narrow; horizontal padding `spacing.lg` on mobile; FORM_MAX_WIDTH = 580 centered; title size scales down on mobile; ensure Dark-mode button label uses `theme.textOnAccent` (white) while header title stays fixed white per FR-001.
- [x] T028 [US5] Apply matching breakpoint treatment in client/src/features/menu/components/MenuScreen/MenuScreen.styles.ts: centered ≤580 px content column on wide viewports, full-width + 16 px padding on mobile, dark-mode tokens verified against `getTheme('dark')` expectations from T026.

**Checkpoint**: quickstart A and I pass at phone/tablet/desktop widths in both appearances; SC-006 spot-check clean.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality gates, cross-platform verification, security sweep

- [x] T029 [P] Security & scope sweep over client/src/features/{auth,menu}/, client/app/: zero occurrences of firebase/backend/network imports in new code; zero `console.log` of email/password; no password literals or storage API usage (FR-010, FR-013, SC-005); confirm no `.ios.tsx` files and no new dependencies entered package.json files.
- [ ] T030 Run full gates and record evidence: `npm run typecheck`, `npm run lint:client`, `npm run format:check:client`, `npm run test:client`, then execute quickstart.md scenarios A–L on Web and Android emulator; fix any deviation against the referenced FR/SC and re-run until green.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (T001–T002)**: none — start immediately, both `[P]`
- **Foundational (T003)**: depends on nothing, BLOCKS all story phases (types consumed everywhere)
- **US1 (T004–T012)**: first story; delivers MVP
- **US2 (T013–T016)**: extends authService + LoginScreen from US1 — sequential after US1
- **US3 (T017–T020)**: extends AuthField + LoginScreen — sequential after US2 (same files)
- **US4 (T021–T024)**: touches only menu feature files — can run in PARALLEL with US3 (different files, both depend only on US1's MenuScreen skeleton)
- **US5 (T025–T028)**: restyles both screens — after US3 and US4 to avoid style conflicts
- **Polish (T029–T030)**: last; T030 depends on everything

### Within Each User Story

Tests (RED, failing confirmed) → implementation (GREEN) → checkpoint commands. Never write implementation ahead of its failing test (constitution X).

### Parallel Opportunities

- T001 ∥ T002 ∥ T003 (three disjoint files)
- All RED test tasks within a story marked [P]: T006 ∥ T008 ∥ T010 (and T004) before their implementations
- US3 entirely ∥ US4 entirely (disjoint file sets: auth/* vs menu/*)
- T029 ∥ anything still open in review (read-only sweep)

```bash
# Example: after US1 checkpoint, two developers diverge:
Dev A: T017 → T019 → T018 → T020   (auth interaction, US3)
Dev B: T021 → T023 → T022 → T024   (menu cards, US4)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. T001–T003 (setup + foundation)
2. T004–T012 (US1) → STOP: `npm run test:client` green, quickstart B+C demo works
3. This alone satisfies the core spec promise: both roles reach a role-aware menu

### Incremental Delivery

- +US2 → invalid input can no longer mislead anyone (both P1 stories done)
- +US3 ∥ US4 → trustworthy interactions + complete menu content
- +US5 → brand-quality presentation across themes/devices
- T029–T030 → ship-ready evidence trail

### Suggested Commit Points

Per constitution commit standard: commit after each checkpoint (e.g., "Implemented static login with role detection", "Fixed login validation messaging" if adjustments arise during US2).

---

## Notes

- [P] = different files, no dependency on incomplete tasks
- [Story] labels trace every story-phase task to spec.md US1–US5
- All strings via strings.json; all colors/fonts via `useTheme()` tokens — a literal hex/fontFamily outside theme files is a defect
- Mock boundaries: `expo-router` (router.replace/useLocalSearchParams) and `authService.signIn` at module boundary; ThemeProvider `colorScheme` prop drives appearance tests (established 004 pattern)
- Stop at any story checkpoint — every phase leaves the app demonstrably working
