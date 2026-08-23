# Tasks: User Details Registration Screen

**Input**: Design documents from `/specs/005-user-details-registration/`

**Prerequisites**: spec.md (required), plan.md (template only — tech decisions grounded in `.specify/memory/constitution.md` and existing code)

**Tests**: TDD is MANDATORY (spec FR-022, Constitution X). Test tasks precede their implementation tasks and must be observed failing (RED) before implementation (GREEN).

**Organization**: Tasks grouped by user story from spec.md.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2)

## Path Conventions

- Client: React Native + Expo + TypeScript under `client/` (Expo Router routes in `client/app/`, features in `client/src/features/auth/`)
- Server: Node.js + Express + TypeScript under `server/src/` (routes → controllers → services)
- Tests run from repo root (`npx jest <path>`); lint/typecheck scripts in root `package.json`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Centralized strings and shared feature types

- [X] T001 Add `auth.registration` section (title "Complete Profile", subtitle "Step 2 of 2", field labels, verbatim validation/failure messages) plus temporary `auth.signIn.title` to client/src/constants/strings.json
- [X] T002 Create shared auth contracts (VerifiedEmailSource, RegistrationPayload, UserProfileRecord, RegistrationResult) in client/src/features/auth/types.ts

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: API infrastructure, server registration endpoint, and reusable form building blocks that ALL user stories depend on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 [P] Add user domain types (RegisterUserRequest, StoredUser, UserRecord) in server/src/types/user.ts
- [X] T004 [P] RED: Write failing unit tests for registration service (valid create with role/timestamps/hashed credential, duplicate email rejection, input normalization) in server/src/services/usersService.test.ts
- [X] T005 GREEN: Implement usersService.registerUser with scrypt-hashed credentials and in-memory store keyed by email in server/src/services/usersService.ts
- [X] T006 [P] RED: Append failing HTTP contract tests (201 on success with complete profile payload, 400 VALIDATION envelope, 409 CONFLICT envelope, existing routes unaffected) to server/src/app.test.ts
- [X] T007 GREEN: Implement POST /api/users/register controller in server/src/controllers/usersController.ts, add created() helper to server/src/utils/responses.ts, extend ApiErrorCode ('VALIDATION', 'CONFLICT') in server/src/types/http.ts, wire route in server/src/routes/index.ts
- [X] T008 [P] RED: Write failing tests for API client (JSON post/get, error envelope mapping to typed error, base URL from env) in client/src/services/api/apiClient.test.ts
- [X] T009 GREEN: Implement fetch-based API client with typed ApiError in client/src/services/api/apiClient.ts
- [X] T010 [P] RED: Write failing behavior tests (label/placeholder render, text change callback, error message display, theme token usage) in client/src/components/TextInputField/TextInputField.test.tsx
- [X] T011 GREEN: Implement TextInputField component (TextInputField.tsx + TextInputField.styles.ts) using centralized strings/theme tokens
- [X] T012 [P] RED: Write failing behavior tests (secure entry hides text, label/error rendering) in client/src/components/PasswordInputField/PasswordInputField.test.tsx
- [X] T013 GREEN: Implement PasswordInputField component (PasswordInputField.tsx + PasswordInputField.styles.ts)
- [X] T014 [P] RED: Write failing behavior tests (title/onPress, loading indicator + disabled while busy, disabled styling, accessibility role/state) in client/src/components/PrimaryButton/PrimaryButton.test.tsx
- [X] T015 GREEN: Implement PrimaryButton component (PrimaryButton.tsx + PrimaryButton.styles.ts)

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Verified Email Is Shown Automatically and Cannot Be Changed (Priority: P1) 🎯 MVP

**Goal**: Screen pre-fills the verified email from an injectable source and makes it strictly immutable.

**Independent Test**: Open the screen with a known verified email → it appears pre-filled without user action; typing/pasting leaves it unchanged; assistive tech announces value + read-only state.

### Tests for User Story 1 (write FIRST, observe FAIL)

- [X] T016 [P] [US1] RED: Failing tests for verified email source contract + temporary static source in client/src/features/auth/services/verifiedEmailSource.test.ts
- [X] T017 [US1] GREEN: Implement VerifiedEmailSource interface and temporary static source in client/src/features/auth/services/verifiedEmailSource.ts
- [X] T018 [P] [US1] RED: Failing tests (renders supplied email, blocks typing/pasting edits, announces value with read-only state) in client/src/features/auth/components/EmailAddressField/EmailAddressField.test.tsx
- [X] T019 [US1] GREEN: Implement EmailAddressField (EmailAddressField.tsx + EmailAddressField.styles.ts) as a non-editable, theme-conformant field
- [X] T020 [US1] RED→GREEN: CompleteProfileScreen skeleton (header band, title/subtitle from strings, back control, centered form container, all five fields in FR-002 order, Sign Up button) with tests asserting auto-filled read-only email in client/src/features/auth/screens/CompleteProfileScreen/
- [X] T021 [US1] Add lightweight Expo Router route delegating to the screen in client/app/(auth)/complete-profile.tsx

**Checkpoint**: Verified email displays pre-filled and immutable; screen reachable via route.

---

## Phase 4: User Story 2 - User Completes Profile and Registration Succeeds (Priority: P1)

**Goal**: Valid submission creates the profile (role "user" + timestamps) exactly once and navigates to Sign In.

**Independent Test**: Submit fully valid form → one profile record stored with username/email/phone/role "user"/timestamps; navigation lands on Sign In.

### Tests for User Story 2 (write FIRST, observe FAIL)

- [X] T022 [P] [US2] RED: Failing tests for registration service mapping payload → POST /api/users/register and parsing result in client/src/features/auth/services/registrationService.test.ts
- [X] T023 [US2] GREEN: Implement registration service in client/src/features/auth/services/registrationService.ts
- [X] T024 [P] [US2] RED: Failing hook tests (loading/disabled during submit, single submission on double-tap, success invokes completion callback, values/field updates) in client/src/features/auth/hooks/useRegistrationForm.test.ts
- [X] T025 [US2] GREEN: Implement useRegistrationForm hook in client/src/features/auth/hooks/useRegistrationForm.ts (depends on T022-T024)
- [X] T026 [US2] Add temporary Sign In stub route as the success navigation target in client/app/(auth)/sign-in.tsx
- [X] T027 [US2] Wire Sign Up button + form binding through useRegistrationForm in CompleteProfileScreen; extend screen tests: valid tap → single call, loading state, navigates to /(auth)/sign-in

**Checkpoint**: Stories 1 AND 2 work independently.

---

## Phase 5: User Story 3 - Invalid Input Is Blocked With Clear Field-Level Messages (Priority: P1)

**Goal**: Every invalid field shows its specific localized message under the field; no request starts when invalid; username trimmed before validate/store.

**Independent Test**: Submit with each individual defect → matching message appears under the correct field and no registration occurs.

### Tests for User Story 3 (write FIRST, observe FAIL)

- [X] T028 [P] [US3] RED: Failing tests covering every validation rule (username required/trim, phone required, password required/>8 chars boundary/uppercase/special, confirm required/case-sensitive match) against verbatim strings.json copy in client/src/features/auth/utils/registrationValidation.test.ts
- [X] T029 [US3] GREEN: Implement validateRegistration in client/src/features/auth/utils/registrationValidation.ts
- [X] T030 [US3] Wire field-level errors into useRegistrationForm + CompleteProfileScreen (validate-first blocking, messages under offending fields, no request when invalid); extend screen tests with defect scenarios

**Checkpoint**: Invalid input never reaches the service layer.

---

## Phase 6: User Story 4 - Registration Failure Keeps the User On Screen With Guidance (Priority: P2)

**Goal**: Any account-service failure keeps the user here with "Registration failed. Please try again." and a re-enabled retry action.

**Independent Test**: Force service failure → stays on screen, localized error shown, no success indication/navigation, button tappable again.

### Tests for User Story 4 (write FIRST, observe FAIL)

- [X] T031 [P] [US4] RED: Failing failure-path tests (service rejects → submitting resets, error surfaced, no completion callback) in client/src/features/auth/hooks/useRegistrationForm.test.ts and banner assertions in CompleteProfileScreen.test.tsx
- [X] T032 [US4] GREEN: Implement failure handling (error banner from strings, button re-enabled, no navigation) in useRegistrationForm.ts + CompleteProfileScreen.tsx

**Checkpoint**: All failure paths honest and recoverable.

---

## Phase 7: User Story 5 - Consistent Experience Across Devices, Themes, and Abilities (Priority: P3)

**Goal**: Pixel-faithful responsive compositions, light/dark conformance, logical focus order, full labels.

**Independent Test**: Compare mobile/desktop widths against designs; toggle themes; tab through Back → Username → Phone → Password → Confirm → SignUp; operate with screen reader.

- [X] T033 [US5] Responsive compositions (mobile full-width / desktop constrained centered card via useWindowDimensions breakpoint) in CompleteProfileScreen.styles.ts
- [X] T034 [US5] Theme conformance: extend screen tests asserting both light and dark schemes render every surface/text/control from theme tokens
- [X] T035 [US5] Accessibility pass: labeled controls, focus order Back → Username → Phone Number → Password → Confirm Password → Sign Up, read-only email announced; encode in screen tests

**Checkpoint**: Visual + inclusive-experience conformance without behavior changes.

---

## Final Phase: Polish & Cross-Cutting Concerns

- [X] T036 Run client+server jest suites, typecheck, ESLint, prettier check; fix fallout
- [X] T037 Verify additive-only constraint: pre-existing suites untouched and green; no changes to existing flows/components/theme structure

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none → first
- **Foundational (Phase 2)**: after Setup; BLOCKS all stories
- **US1 → US4**: sequential priority order; each builds on the shared screen file
- **Polish**: after all stories

### Parallel Opportunities

- All [P] tasks: different files, no interdependencies
- Within phases, RED test tasks can be written together before their GREEN implementations

## Implementation Strategy

- MVP = Phases 1–3 (Setup + Foundational + US1)
- Each story phase ends with its checkpoint validated via targeted jest runs before proceeding
