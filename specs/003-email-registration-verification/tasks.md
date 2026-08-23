# Tasks: Email Registration with Verification

**Input**: Design documents from `/specs/003-email-registration-verification/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/http-api.md ✅ | quickstart.md ✅

**Tests**: INCLUDED — the project constitution (`.specify/memory/constitution.md`, Principle X) mandates TDD (RED → GREEN → REFACTOR) for all new functionality. Every behavior task is preceded by a failing-test task; confirm each fails for the expected reason before implementing.

**Organization**: Tasks grouped by user story (US1–US4 from spec.md). Story phases assume Phases 1–2 are complete.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Exact file paths included in every task description

## Path Conventions

Two-app monorepo (per plan.md): client code under `client/` (Expo Router routes in `client/app/`, features in `client/src/features/auth/`), server code under `server/src/` (layered routes → controllers → services). Tests sit beside their source files.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies, env documentation, and message strings needed by every story

- [x] T001 Add `firebase` JS SDK dependency at repo root package.json (`npm install firebase`) — client-only Auth usage per research D1
- [x] T002 [P] Create `client/.env.example` documenting `EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN=everest.engineering`, `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`, `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_VERIFICATION_CONTINUE_URL` (research D5)
- [x] T003 [P] Create root `.env.example` documenting server vars: `EVEREST_EMAIL_DOMAIN=everest.engineering`, `PORT`, `NODE_ENV` (research D5)
- [x] T004 [P] Add `register` section to `client/src/constants/strings.json` with exactly the keys listed in data-model.md ("UI String Inventory"): title, emailLabel, verifyButton, sending, sentTitle, sentSpamNotice, sentRecheckNotice, errorRequired, errorInvalidFormat, errorWrongDomain, alreadyRegistered, alreadySent, errorSendFailed

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared theme, hooks, reusable components, and Firebase init that ALL user stories depend on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T005 Restructure `client/src/theme/colors.ts` into `light` and `dark` palettes (preserve existing brand values `#ECA508` / `#FFFFFF` as the light palette; add a sensible dark counterpart) while keeping named tokens (background, textPrimary, surface, textSecondary, danger, etc.) consistent across both palettes
- [x] T006 [P] Write failing tests for light/dark palette selection in `client/src/hooks/useThemeColors.test.tsx` (returns light palette when useColorScheme='light', dark palette when 'dark', light when null) — RED
- [x] T007 Implement `client/src/hooks/useThemeColors.ts` wrapping react-native `useColorScheme` returning the active palette — GREEN for T006
- [x] T008 Update sole existing consumer `client/src/components/Greeting/Greeting.tsx` + `Greeting.styles.ts` to consume `useThemeColors()` so the 002 shell still renders after T005 (run `npm run test:client` to confirm no regression)
- [x] T009 [P] Write failing tests for shared labeled text input in `client/src/components/AppTextInput/AppTextInput.test.tsx`: renders label + value, calls onChangeText, shows error message text when provided — RED
- [x] T010 Implement `AppTextInput` trio (`AppTextInput.tsx`, `AppTextInput.styles.ts`) in `client/src/components/AppTextInput/` using theme values only — GREEN for T009
- [x] T011 [P] Write failing tests for shared button in `client/src/components/AppButton/AppButton.test.tsx`: renders label from prop, fires onPress, disabled state blocks onPress, loading label shown while `loading` true — RED
- [x] T012 Implement `AppButton` trio (`AppButton.tsx`, `AppButton.styles.ts`) in `client/src/components/AppButton/` using theme values only — GREEN for T011
- [x] T013 Create Firebase client init module `client/src/services/firebase/firebase.ts`: lazy `initializeApp` from `EXPO_PUBLIC_FIREBASE_*` env vars, export `getFirebaseAuth()` accessor; no other module may initialize Firebase (constitution IV, research D1)

**Checkpoint**: Foundation ready — user story implementation can begin. Run `npm run test:client && npm run typecheck` before proceeding.

---

## Phase 3: User Story 1 — Start Registration & Receive Verification Email (Priority: P1) 🎯 MVP

**Goal**: A User enters a valid Everest email, taps Verify, and receives a Firebase verification email; screen confirms success and disables Verify (no resend).

**Independent Test**: Enter a fresh `@everest.engineering` address → tap Verify → confirmation appears with inbox/spam guidance, button stays disabled, email arrives in inbox. Covers spec US1 acceptance scenarios 1–4.

### Tests for User Story 1 (TDD — write FIRST, confirm RED)

- [x] T014 [P] [US1] Write failing tests for `EVEREST_EMAIL_DOMAIN` parsing in `server/src/config/env.test.ts`: missing var throws, valid value lowercased+trimmed, invalid empty string throws
- [x] T015 [P] [US1] Write failing service tests with mocked firebase-admin Auth in `server/src/services/registrationService.test.ts`: `getUserByEmail` user-not-found → `'unknown'`; found with `emailVerified:false` → `'pending'`; found verified → `'registered'`; unexpected admin error propagates
- [x] T016 [P] [US1] Write failing controller tests in `server/src/controllers/registrationStatusController.test.ts`: missing email query → 400 `INVALID_EMAIL`; malformed → 400 `INVALID_EMAIL`; non-everest domain → 400 `INVALID_DOMAIN`; uppercase everest domain accepted; valid email → 200 `{status}` via `ok()`
- [x] T017 [P] [US1] Write failing supertest contract tests through `createApp()` with service layer mocked in `server/src/registrationStatus.contract.test.ts` asserting exact JSON envelopes from contracts/http-api.md (200 statuses; 400 envelope `{error:{code,message}}`)
- [x] T018 [P] [US1] Write failing validation tests in `client/src/features/auth/utils/validation.test.ts`: trims whitespace; empty→required key; `abc@@x`→invalidFormat key; `bob@gmail.com`→wrongDomain key; `USER@EVEREST.Engineering` accepted (case-insensitive domain); domain read from `process.env.EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN`
- [x] T019 [P] [US1] Write failing API-wrapper tests in `client/src/features/auth/services/registrationApi.test.ts`: global.fetch mocked — 200 bodies mapped to `RegistrationStatus`; 400 envelope surfaces typed error; network rejection surfaces retryable error
- [x] T020 [P] [US1] Write failing auth-service tests mocking `firebase/auth` in `client/src/features/auth/services/authService.test.ts`: calls `createUserWithEmailAndPassword` then `sendEmailVerification` with ActionCodeSettings `{url: EXPO_PUBLIC_VERIFICATION_CONTINUE_URL, handleCodeInApp:false}`; password generated via Web Crypto (mock getRandomValues) and never logged; maps `auth/email-already-in-use`, `auth/network-request-failed`, `auth/too-many-requests` to distinct result kinds
- [x] T021 [P] [US1] Write failing hook tests in `client/src/features/auth/hooks/useRegistration.test.tsx`: happy path idle→checkingStatus→sending→sent; Verify disabled during checkingStatus/sending AND stays disabled at sent (no resend); failure returns to retryable error state with Verify re-enabled

### Implementation for User Story 1

- [x] T022 [US1] Extend `server/src/config/env.ts` (+ `EnvironmentConfig`) with required validated `everestEmailDomain` field — GREEN for T014
- [x] T023 [US1] Implement `server/src/services/registrationService.ts` (`admin.auth().getUserByEmail()` → status enum) — GREEN for T015
- [x] T024 [US1] Implement `server/src/controllers/registrationStatusController.ts`, extend `server/src/types/http.ts` (`RegistrationStatusResponse`, `ApiErrorCode += INVALID_EMAIL | INVALID_DOMAIN`), wire `GET /api/v1/auth/registration-status` into `server/src/routes/index.ts` — GREEN for T016 + T017
- [x] T025 [US1] Create `client/src/features/auth/types.ts` (`RegistrationStatus`, `SubmitState`, validation/message keys) and implement `client/src/features/auth/utils/validation.ts` — GREEN for T018
- [x] T026 [US1] Implement `client/src/features/auth/services/registrationApi.ts` fetching `${EXPO_PUBLIC_API_BASE_URL}/api/v1/auth/registration-status?email=` — GREEN for T019
- [x] T027 [US1] Implement `client/src/features/auth/services/authService.ts` (create account with random unusable password + sendEmailVerification, error mapping per research D7) — GREEN for T020
- [x] T028 [US1] Implement `client/src/features/auth/hooks/useRegistration.ts` state machine (validation → status check → create+send → sent/error branches) — GREEN for T021
- [x] T029 [P] [US1] Write failing screen tests in `client/src/features/auth/components/RegisterScreen.test.tsx`: renders AppTextInput + AppButton with strings.json labels; after successful submit shows sentTitle + spam/recheck notices and Verify remains disabled with no resend control
- [x] T030 [US1] Implement `RegisterScreen` trio (`RegisterScreen.tsx`, `RegisterScreen.styles.ts`) consuming `useRegistration`, `AppTextInput`, `AppButton`, `useThemeColors`, strings.json; create routing-only wrapper `client/app/(auth)/register.tsx` delegating to RegisterScreen — GREEN for T029

**Checkpoint**: US1 fully functional end-to-end locally — run quickstart.md rows 1–2 plus automated gates. Server: `npm run test:server && npm run typecheck:server`. Client: `npm run test:client && npm run typecheck`.

---

## Phase 4: User Story 2 — Reject Invalid or Non-Everest Emails (Priority: P2)

**Goal**: Empty, malformed, and foreign-domain submissions each show a distinct message; nothing is dispatched (FR-004–FR-006, FR-008–FR-009).

**Independent Test**: Submit empty / `abc@@x` / `bob@gmail.com` → three different messages appear, zero network requests fired (assert mocks untouched), no email sent.

### Tests for User Story 2 (TDD)

- [x] T031 [P] [US2] Write failing tests in `client/src/features/auth/hooks/useRegistration.test.tsx` and `client/src/features/auth/components/RegisterScreen.test.tsx`: invalid inputs produce exactly the strings.json keys errorRequired / errorInvalidFormat / errorWrongDomain rendered on screen; registrationApi and authService called ZERO times for invalid input; whitespace-trimmed input validates cleanly

### Implementation for User Story 2

- [x] T032 [US2] Wire validation outcomes into `useRegistration.ts` (early-return branch that never invokes services) and error display via AppTextInput error prop in `client/src/features/auth/components/RegisterScreen.tsx` — GREEN for T031

**Checkpoint**: US1 + US2 both independently demonstrable; unhappy-path quickstart rows pass.

---

## Phase 5: User Story 3 — Existing Accounts & Repeat Requests (Priority: P3)

**Goal**: Verified email → "already registered"; pending email resubmitted in any session → informational "already sent" with NO second email; rapid taps never duplicate (FR-014, FR-015, FR-021).

**Independent Test**: Request verification once, reload `/register`, resubmit same email → "already sent" info message, exactly one inbox email, one Auth user in Firebase Console.

### Tests for User Story 3 (TDD)

- [x] T033 [P] [US3] Write failing tests in `client/src/features/auth/hooks/useRegistration.test.tsx` + `RegisterScreen.test.tsx`: status endpoint returning `registered` renders strings.alreadyRegistered without calling authService; returning `pending` renders strings.alreadySent without calling authService or sending; `auth/email-already-in-use` race triggers status re-check instead of crashing; double-tap during busy states issues a single flow execution

### Implementation for User Story 3

- [x] T034 [US3] Implement registered/pending/race branches in `client/src/features/auth/hooks/useRegistration.ts` and their message rendering in `RegisterScreen.tsx` — GREEN for T033

**Checkpoint**: All clarified repeat-request behaviors hold; SC-004 verifiable (3+ resubmissions → one account).

---

## Phase 6: User Story 4 — Clear Feedback When Sending Fails (Priority: P4)

**Goal**: Service-side/network failures show a friendly error, never a false success; Verify re-enables for retry (FR-013).

**Independent Test**: Simulate offline/broken config → submit fresh email → errorSendFailed message appears, button enabled again; restore conditions → retry succeeds normally.

### Tests for User Story 4 (TDD)

- [x] T035 [P] [US4] Write failing tests in `client/src/features/auth/services/authService.test.ts` + `hooks/useRegistration.test.tsx`: network-request-failed, too-many-requests, and generic SDK errors all map to errorSendFailed UI state; no success confirmation rendered; Verify re-enabled; retry path reaches sent state after recovery

### Implementation for User Story 4

- [x] T036 [US4] Complete failure mapping and retryable-state wiring across `client/src/features/auth/services/authService.ts`, `useRegistration.ts`, and `RegisterScreen.tsx` (error banner + re-enabled button) — GREEN for T035

**Checkpoint**: All four stories independently functional.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Constitution gates, constraint audits, and end-to-end validation

- [x] T037 Constraint audit: grep repo for hardcoded `everest.engineering` outside `.env.example` files and specs/docs; confirm zero `.ios.*` artifacts; confirm components contain no literal color/font/size/string values outside theme modules and strings.json
- [x] T038 Run full quality gates: `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`, `npm run lint:client`, `npm run lint:server`, `npm run format:check:client`, `npm run format:check:server`
- [ ] T039 Execute complete quickstart.md walkthrough matrix (Android + Web × light + dark; all scenario rows incl. themes/platforms) and fix any findings

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none — start immediately
- **Foundational (Phase 2)**: depends on Phase 1 (T001 dep for T013; T004 strings consumed by screens later) — BLOCKS all stories
- **US1 (Phase 3)**: depends on Phase 2. Within it: server RED tests (T014–T017) precede server impl (T022–T024); client RED tests (T018–T021) precede client impl (T025–T028); screen RED (T029) precedes screen impl (T030)
- **US2–US4 (Phases 4–6)**: sequential increments on top of US1's hook/screen (each extends the same state machine)
- **Polish (Phase 7)**: depends on all desired stories being complete

### Story-Level Dependency Graph

```text
Phase 1 → Phase 2 ──► US1 (MVP) ──► US2 ──► US3 ──► US4 ──► Polish
                       │
                       ├── server slice (T014–T017 → T022–T024)   ┐ independent of
                       └── client slice (T018–T021 → T025–T028)   ┘ each other; join at T029/T030
```

### Parallel Opportunities

- Phase 1: T002, T003, T004 run together ([P])
- Phase 2: T006/T007 (hook) can proceed alongside T009–T012 (components) once T005 lands; Greeting migration (T008) must follow T005+T007
- US1: four RED test tasks (T014–T017 server) and five RED tasks (T018–T021 client + T029) are all [P]; the two slices (server vs client) are fully parallel tracks joining only at screen integration
- US2–US4 test tasks are [P] within their phases

---

## Parallel Example: User Story 1

```bash
# Server RED batch (all mock-based unit/contract tests):
Task: "env tests        → server/src/config/env.test.ts"                    # T014
Task: "service tests    → server/src/services/registrationService.test.ts"  # T015
Task: "controller tests → server/src/controllers/registrationStatusController.test.ts" # T016
Task: "contract tests   → server/src/registrationStatus.contract.test.ts"   # T017

# Client RED batch:
Task: "validator tests  → client/src/features/auth/utils/validation.test.ts"     # T018
Task: "api tests        → client/src/features/auth/services/registrationApi.test.ts" # T019
Task: "authService tests → client/src/features/auth/services/authService.test.ts"    # T020
Task: "hook tests       → client/src/features/auth/hooks/useRegistration.test.tsx"   # T021
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 Setup → 2. Phase 2 Foundational (blocking) → 3. Phase 3 US1
4. **STOP and VALIDATE**: quickstart.md rows 1–2 + all automated gates green
5. A new Ever can register and receive the verification email — demo-ready core

### Incremental Delivery

- +US2 → invalid-input protection demonstrable · +US3 → existing-account handling trustworthy · +US4 → resilient failure UX · Polish → constitution-clean ship

### Notes

- Every RED task must fail against current code for the expected reason before its GREEN partner starts (constitution X)
- Commit after each story checkpoint using convention: `Implemented <feature>` style messages
- Stop at any story checkpoint to validate independently
