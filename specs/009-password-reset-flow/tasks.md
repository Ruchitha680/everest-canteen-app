---
description: "Task list for feature 009-password-reset-flow"
---

# Tasks: Password Reset Flow

**Input**: Design documents from `/specs/009-password-reset-flow/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/http-api.md, quickstart.md

**Tests**: INCLUDED — Constitution Principle X mandates TDD (RED → GREEN → REFACTOR); every behavior task below pairs a RED test task with its minimal GREEN implementation.

**Organization**: Grouped by user story from spec.md — US1 request a password reset email from Sign In (P1), US2 set a new password from the reset link (P2), US3 clear feedback and recovery on every failure path (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

Two-app repository per plan.md: client code under `client/src/`, routing-only route files under `client/app/`. **Server untouched this feature** — zero `server/src/` tasks.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm a green baseline before any feature work begins.

- [x] T001 Run baseline quality gates from repo root (`npm run test:client`, `npm run typecheck`) and record results; all must pass before T002 (server gates unaffected — no server changes planned)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared plumbing both user stories depend on — centralized copy, typed outcomes, the reliable account-existence lookup, and the continue-URL configuration.

**CRITICAL**: No user story work can begin until this phase is complete

- [x] T002 [P] Extend `client/src/constants/strings.json`: add `forgotPrompt` ("Forgot your password?") and `forgotAction` ("Reset it here") under `auth`; add the complete `auth.passwordReset` namespace exactly per the strings inventory table in `specs/009-password-reset-flow/data-model.md` (backToSignIn, forgotTitle, forgotSubtitle, emailLabel, emailPlaceholder, sendRequest, sendingRequest, emailRequired, emailInvalid, everestOnly, noAccount, requestFailed, sentTitle, sentBody, resetTitle, resetSubtitle, newPasswordLabel, confirmPasswordLabel, updatePassword, updatingPassword, passwordRequired, passwordTooShort, passwordMissingUppercase, passwordMissingSpecial, confirmRequired, passwordsDoNotMatch, linkInvalid, requestFreshLink, updateFailed, resetSuccessTitle, resetSuccessBody, backToSignInAfterReset)
- [x] T003 [P] Extend `client/src/features/auth/types.ts` with the discriminated unions from data-model.md: `ForgotPasswordFailureKind = 'noAccount' | 'transient'`; `ForgotPasswordState = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'failed'; reason: ForgotPasswordFailureKind }`; `NewPasswordRuleKey`; `ResetEligibility = 'pending' | 'registered' | 'unknown' | 'error'`; `ResetSubmitFailureKind = 'linkInvalid' | 'transient'`; `ResetScreenState`
- [x] T004 [P] Document `EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL=http://localhost:8081/screen/reset-password` (with a comment explaining it feeds ActionCodeSettings.url and must be a Firebase authorized domain in deployed environments) in `client/.env.example`
- [x] T005 RED: add a failing `fetchResetEligibility` describe in `client/src/services/registrationApi.test.ts` (mirroring the existing `checkRegistrationStatus` fetch-mock patterns): GET `/api/v1/auth/registration-status?email=<url-encoded>`; body status `registered` resolves `'registered'`, `pending` resolves `'pending'`, `unknown` resolves `'unknown'`; non-2xx (400/500) or malformed body resolves `'error'`; network throw resolves `'error'` (contracts/http-api.md §1)
- [x] T006 Implement `fetchResetEligibility(email): Promise<ResetEligibility>` in `client/src/services/registrationApi.ts`, following the existing `checkRegistrationStatus` pattern WITHOUT modifying it (makes T005 pass; research D2)

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 — Request a Password Reset Email from Sign In (Priority: P1) MVP

**Goal**: A User taps **Reset it here** on Sign In, submits a registered Everest email on the new Forgot Password screen, the reset email is dispatched, and a persistent sent-confirmation stays on screen until the User chooses to return to Sign In.

**Independent Test**: From Sign In → Reset it here → enter `alice@everest.engineering` → Send reset link → confirmation visible and persistent with Back-to-sign-in affordance; reset email arrives in the inbox.

### Tests for User Story 1 (write FIRST, confirm FAIL for the expected reason)

- [x] T007 [P] [US1] RED: create failing tests in `client/src/features/auth/services/passwordResetService.test.ts` (mock `firebase/auth`'s `sendPasswordResetEmail`, mock `../../../services/firebase/firebase`'s `getFirebaseAuth`, mock `../../../services/registrationApi`'s `fetchResetEligibility`): `requestPasswordReset` trims input before validating; eligibility `'unknown'` resolves `{ ok: false; reason: 'noAccount' }` WITHOUT calling the SDK; eligibility `'error'` resolves `{ ok: false; reason: 'transient' }` WITHOUT calling the SDK; eligibility `'pending'`/`'registered'` calls `sendPasswordResetEmail(auth, email, { url: <env continue URL>, handleCodeInApp: true })` and resolves `{ ok: true }`; SDK rejection with message containing `auth/user-not-found` maps to `{ ok: false; reason: 'noAccount' }`; any other SDK rejection maps to `{ ok: false; reason: 'transient' }` (contracts/http-api.md §3, research D1/D2)
- [x] T008 [P] [US1] RED: create failing tests in `client/src/features/auth/hooks/useForgotPassword.test.tsx` (probe-render pattern; inject the service as a jest.fn dependency like `useRegistrationForm` injects `complete`): initial state `{ kind: 'idle' }`; local gates run BEFORE the service — empty email stops at state unchanged with field error key from `validateEverestEmail` (`errorRequired`/`errorInvalidFormat`/`errorWrongDomain`) and service never called; successful request transitions idle → sending → `{ kind: 'sent' }` with the service called exactly once; rapid repeat `submit()` calls during sending result in exactly one service call (ref-guard, FR-010); failure reasons surface as `{ kind: 'failed'; reason }` (full noAccount/transient branching lands in Phase 5)
- [x] T009 [P] [US1] RED: create failing tests in `client/src/features/auth/screens/ForgotPasswordScreen/ForgotPasswordScreen.test.tsx` (mock `../../hooks/useForgotPassword` and `expo-router`): renders title/subtitle from `strings.auth.passwordReset.forgotTitle/forgotSubtitle`; email field bound to hook value/change handler with error passthrough; Send button labeled `sendRequest` shows loading state (`updating`-style disabled + activity indicator) while `{ kind: 'sending' }`; state `{ kind: 'sent' }` swaps the form for the confirmation view rendering `sentTitle`/`sentBody` plus a Back-to-sign-in pressable (`testID: 'forgot-back-to-sign-in'`) calling `router.replace('/sign-in')`; no navigation occurs automatically in the sent state (FR-019)
- [x] T010 [P] [US1] RED: add a forgot-row test to `client/src/features/auth/components/LoginScreen/LoginScreen.test.tsx`: below the register row a prompt renders `strings.auth.forgotPrompt` and a pressable (`testID: 'login-forgot'`) renders `strings.auth.forgotAction`; pressing it calls `router.push('/forgot-password')` exactly once (FR-001)

### Implementation for User Story 1

- [x] T011 [US1] Implement `requestPasswordReset(email)` in `client/src/features/auth/services/passwordResetService.ts` per the T007 contract; read the continue URL via `readEnvString('EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL')` from `client/src/utils/env.ts` (makes T007 pass; research D1/D4)
- [x] T012 [US1] Implement `useForgotPassword` hook in `client/src/features/auth/hooks/useForgotPassword.ts`: expose `{ state, email, onEmailChange, fieldErrorKey, submit }` implementing the data-model state machine with submitting-ref guard; reuse `validateEverestEmail` from `client/src/utils/validation.ts` for the three local gates (makes T008 pass)
- [x] T013 [US1] Implement `ForgotPasswordScreen.tsx` + `createStyles(theme, …)` factory in `client/src/features/auth/screens/ForgotPasswordScreen/ForgotPasswordScreen.styles.ts` (theme tokens only, responsive via `dimensions.mobileMaxWidth`): compose `TextInputField` for the email and `AppButton` for submit; render per T009 including the persistent confirmed state (makes T009 pass)
- [x] T014 [US1] Add the forgot row to `client/src/features/auth/components/LoginScreen/LoginScreen.tsx` mirroring the existing register-row markup/styles with `router.push('/forgot-password')` (makes T010 pass)
- [x] T015 [US1] Create routing-only wrapper `client/app/forgot-password.tsx` default-exporting `<ForgotPasswordScreen />` (mirrors `app/sign-in.tsx`)

**Checkpoint**: User Story 1 fully functional independently — Sign In → Forgot Password → sent-confirmation, with a real reset email arriving.

---

## Phase 4: User Story 2 — Set a New Password from the Reset Link (Priority: P2)

**Goal**: Opening the emailed reset link lands in-app at the Reset Password screen where the User enters and confirms a compliant new password; the credential updates immediately and sign-in works with it.

**Independent Test**: Open a valid `mode=resetPassword&oobCode=…` link → enter `Str0ng!Pass9` twice → Update password → success state → Back to sign in → old password rejected, new password accepted (research D6 platform revocation verified in quickstart).

### Tests for User Story 2 (write FIRST, confirm FAIL for the expected reason)

- [x] T016 [P] [US2] RED: append per-rule validator tests to `client/src/features/auth/utils/registrationValidation.test.ts`: `validateNewPassword('')` → `'passwordRequired'`; exactly 8 chars → `'passwordTooShort'` (boundary: rule is MORE than 8); 9+ chars without uppercase → `'passwordMissingUppercase'`; 9+ chars with uppercase but no punctuation/symbol → `'passwordMissingSpecial'`; compliant value → `null`; violation ORDER is required → tooShort → uppercase → special (first match wins, FR-012); `validateNewPasswordPair`: empty confirm → `'confirmRequired'`; differing confirm → `'passwordsDoNotMatch'`; identical compliant pair → `null`; assert the EXISTING exports (`validatePassword`, `validateRegistration` outputs) are unchanged (research D5)
- [x] T017 [P] [US2] RED: append an `applyNewPassword` describe to `client/src/features/auth/services/passwordResetService.test.ts` (same mocks as T007): calls `confirmPasswordReset(getFirebaseAuth(), oobCode, password)` and resolves `{ ok: true }` on success; rejection containing `auth/invalid-action-code` maps to `{ ok: false; kind: 'linkInvalid' }`; any other rejection maps to `{ ok: false; kind: 'transient' }` (contracts/http-api.md §3)
- [x] T018 [P] [US2] RED: create failing tests in `client/src/features/auth/hooks/useNewPasswordForm.test.tsx` (probe-render; inject `applyNewPassword` as jest.fn): setters update password/confirm values; `submit()` with rule violations sets per-rule field errors from T016 keys WITHOUT calling the injected service; mismatch blocks the call with `passwordsDoNotMatch`; valid submission transitions `{ kind: 'form' }` → `{ kind: 'updating' }` → `{ kind: 'success' }` with exactly one service call; rapid repeat submits produce one call (FR-010 analog); transient failure surfaces `{ kind: 'failed'; reason: 'transient' }` (linkInvalid branch tested in Phase 5)
- [x] T019 [P] [US2] RED: create failing tests in `client/src/features/auth/screens/ResetPasswordScreen/ResetPasswordScreen.test.tsx` (mock `../../hooks/useNewPasswordForm` and `expo-router`; supply landing params `mode: 'resetPassword', oobCode: 'code123'` via `useLocalSearchParams` mock): renders `resetTitle`/`resetSubtitle`, two masked password fields labeled `newPasswordLabel`/`confirmPasswordLabel` bound to the hook, Update button labeled `updatePassword` disabled with activity indicator while `{ kind: 'updating' }`; `{ kind: 'success' }` renders `resetSuccessTitle`/`resetSuccessBody` plus a Back-to-sign-in pressable (`testID: 'reset-back-to-sign-in'`) calling `router.replace('/sign-in')`; the hook receives the landing `oobCode` (spec US2 acceptance scenarios 1–2)

### Implementation for User Story 2

- [x] T020 [US2] Implement `validateNewPassword` + `validateNewPasswordPair` in `client/src/features/auth/utils/registrationValidation.ts`, reusing the module's existing `MIN_PASSWORD_LENGTH`/`UPPERCASE_PATTERN`/`SPECIAL_CHARACTER_PATTERN` constants (length rule becomes strictly `> 8` for the new validators only) (makes T016 pass; research D5)
- [x] T021 [US2] Implement `applyNewPassword(oobCode, newPassword)` in `client/src/features/auth/services/passwordResetService.ts` per the T017 contract (makes T017 pass)
- [x] T022 [US2] Implement `useNewPasswordForm` hook in `client/src/features/auth/hooks/useNewPasswordForm.ts`: expose `{ state, password, confirmPassword, onPasswordChange, onConfirmPasswordChange, fieldErrors, submit }` per the T018 contract using the T020 validators (makes T018 pass)
- [x] T023 [US2] Implement `ResetPasswordScreen.tsx` + `createStyles(theme, …)` factory in `client/src/features/auth/screens/ResetPasswordScreen/ResetPasswordScreen.styles.ts`: read landing params via `useLocalSearchParams`, hand the `oobCode` to the hook, compose `PasswordInputField` ×2 and `AppButton`, render form vs success per T019 (makes T019 pass)
- [x] T024 [US2] Create routing-only wrapper `client/app/screen/reset-password.tsx` default-exporting `<ResetPasswordScreen />` (mirrors `app/screen/verify.tsx`; the continue-URL landing target)

**Checkpoint**: Stories 1 AND 2 both work independently — request → email → new password → sign-in round-trip completes.

---

## Phase 5: User Story 3 — Clear Feedback and Recovery on Every Failure Path (Priority: P3)

**Goal**: Unregistered addresses, delivery/update failures, bad landings, and consumed/expired links all produce specific plain-language messages with a way forward — zero dead ends.

**Independent Test**: Submit `nobody@everest.engineering` → no-account message, no email sent; simulate send/update failures → retryable messages with working retry; open `/screen/reset-password` bare or replay a used link → invalid-link guidance routing to `/forgot-password`.

### Tests for User Story 3 (write FIRST, confirm FAIL for the expected reason)

- [x] T025 [P] [US3] RED: extend `client/src/features/auth/hooks/useForgotPassword.test.tsx` with the async-outcome matrix: service resolving `{ ok: false; reason: 'noAccount' }` → state `{ kind: 'failed'; reason: 'noAccount' }`; `{ ok: false; reason: 'transient' }` → `{ kind: 'failed'; reason: 'transient' }`; after either failure a fresh `submit()` is accepted again (recovery to `sending`)
- [x] T026 [P] [US3] RED: extend `client/src/features/auth/screens/ForgotPasswordScreen/ForgotPasswordScreen.test.tsx`: `{ kind: 'failed'; reason: 'noAccount' }` renders `strings.auth.passwordReset.noAccount` inline at the field; `reason: 'transient'` renders `requestFailed` with the form still usable for retry (Send enabled again); assert neither failure state auto-navigates (spec US3 acceptance scenarios 1–3)
- [x] T027 [P] [US3] RED: extend `client/src/features/auth/screens/ResetPasswordScreen/ResetPasswordScreen.test.tsx`: landing params missing `oobCode`, or `mode !== 'resetPassword'`, or absent entirely → render `linkInvalid` guidance plus a Request-fresh-link pressable (`testID: 'reset-request-fresh'`) calling `router.replace('/forgot-password')` instead of the form; hook failure `{ reason: 'linkInvalid' }` renders the same guidance; `{ reason: 'transient' }` renders `updateFailed` with the form restored for retry (FR-015/FR-016; research D6)

### Implementation for User Story 3

- [x] T028 [US3] Complete failure-branch handling in `client/src/features/auth/hooks/useForgotPassword.ts` and `client/src/features/auth/hooks/useNewPasswordForm.ts` (map service outcomes into the terminal `failed` states, allow resubmission afterwards) (makes T025 pass)
- [x] T029 [US3] Complete failure-branch UI in `client/src/features/auth/screens/ForgotPasswordScreen/ForgotPasswordScreen.tsx` and `ResetPasswordScreen.tsx`: conditional inline messages per state, invalid-link classification of landing params (`mode === 'resetPassword' && typeof oobCode === 'string' && oobCode !== ''` else invalid), request-fresh navigation, retry restores the forms (makes T026 + T027 pass)

**Checkpoint**: All three stories independently functional — every unhappy path ends in accurate guidance plus an actionable next step.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T030 Run all quality gates from repo root: `npm run test:client`, `npm run test:server` (must remain green/unaffected), `npm run typecheck`, `npm run typecheck:server`, plus lint/format checks for both sides; fix any fallout
- [ ] T031 Execute the manual walkthrough in `specs/009-password-reset-flow/quickstart.md` (all 15 rows) against locally running server + web client, verifying Android/Web parity of the link landing, theme parity in light AND dark, and the second-browser session-revocation check (row 6)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none — start immediately
- **Foundational (Phase 2)**: depends on T001 — BLOCKS both user stories (types/strings feed every screen; `fetchResetEligibility` feeds US1's service)
- **US1 (Phase 3)**: depends on Phase 2 — delivers the MVP request half
- **US2 (Phase 4)**: depends on Phase 2 only for infrastructure, but practically follows US1 (shares `passwordResetService.ts` file created in T011; the landing route completes the journey) — keep after US1 to avoid same-file conflicts
- **US3 (Phase 5)**: depends on US1 + US2 (extends their hooks and screens)
- **Polish (Phase 6)**: depends on all stories completing

### User Story Dependencies

- **US1**: starts right after Foundational; no dependency on other stories
- **US2**: needs T011's service file (extended by T021) and T016's validators; independently testable once Phase 2 + US1 exist
- **US3**: needs US1's hook/screen skeletons (T012/T013) and US2's form/screen (T022/T023)

### Within Each User Story

- RED tests before implementation; confirm each fails for the expected reason
- Services before hooks before screens; wrappers last (routing-only)
- Story checkpoint before moving to the next priority

### Parallel Opportunities

- Phase 2: T002, T003, T004 touch disjoint files ([P]); T005 → T006 sequential
- US1: T007/T008/T009/T010 are four independent RED suites runnable together; then T011 → T012 → T013 sequential chain, with T014 and T015 independent of that chain
- US2: T016/T017/T018/T019 four independent RED suites; then T020 → T022 → T023 chain with T021 slotted between T017 and T018-green, T024 last
- US3: T025/T026/T027 three independent RED suites; then T028 → T029

---

## Parallel Example: User Story 1

```bash
# Launch all independent RED suites together:
Task: "service tests in client/src/features/auth/services/passwordResetService.test.ts"   # T007
Task: "hook tests in client/src/features/auth/hooks/useForgotPassword.test.tsx"           # T008
Task: "screen tests in client/src/features/auth/screens/ForgotPasswordScreen/ForgotPasswordScreen.test.tsx"  # T009
Task: "LoginScreen row test in client/src/features/auth/components/LoginScreen/LoginScreen.test.tsx"         # T010

# Then implement in dependency order:
T011 -> T012 -> T013   (service → hook → screen)
T014, T015             (independent: LoginScreen row, route wrapper)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Finish Phase 1 + Phase 2 (foundation: strings, types, env doc, eligibility lookup)
2. Deliver Phase 3 (US1): Sign In → Forgot Password → reset email sent with persistent confirmation
3. STOP and validate manually (quickstart rows 1–3, 7–9)
4. This alone lets locked-out users request recovery emails

### Incremental Delivery

1. Foundation ready → US1 (MVP request half) → validate
2. Add US2 → full journey closes: link → new password → sign-in works → validate (quickstart rows 4–6, 10–11)
3. Add US3 → every failure path guided, no dead ends → validate (rows 8, 12–14)
4. Polish: full gates + complete quickstart walkthrough (row 15 theme parity included)

### Notes

- Commit after each logical group with conventional messages (Constitution: `Implemented <feature>`)
- Never implement ahead of a failing test (Constitution X)
- Stop at any story checkpoint to demo independently
- Zero `server/src/` edits expected anywhere in this list — flag immediately if a task seems to require one
