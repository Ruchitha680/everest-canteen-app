# Feature Specification: Password Reset Flow

**Feature Branch**: `[009-password-reset-flow]`

**Created**: 2026-08-24

**Status**: Draft

**Input**: User description: "Allow an existing User to request a password reset email from the Sign In screen. Provide Forgot Password navigation. Allow User to enter their registered email. Accept only Everest Engineering emails. Send Firebase password reset email. Show confirmation after the email is sent. [...] Allow the User to create a new password after opening the Firebase password reset link. The new password must be more than 8 characters, contain an uppercase letter, and contain a special character. The User should enter new password, confirm new password, and submit the new password."

## Clarifications

### Session 2026-08-24

- Q: After the "email sent" confirmation appears, where does the User end up? → A: The Forgot Password screen stays in a confirmed state (guidance remains visible) until the User chooses to return to Sign In; no automatic navigation.
- Q: When the password update succeeds, what happens to existing signed-in sessions? → A: All existing sessions are signed out everywhere immediately; re-authentication with the new password is required.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Request a password reset email from Sign In (Priority: P1)

A User who has forgotten their password taps **Reset it here** on the Sign In screen and lands on a Forgot Password screen. They enter their registered Everest Engineering email address and request a reset. The system sends a password reset email to that address and immediately confirms on screen that the email is on its way, with guidance to check the inbox and spam folder. The screen stays in this confirmed state so the guidance remains visible while the User checks their email, until they choose to go back to Sign In.

**Why this priority**: Without this entry point, a forgotten password permanently locks the User out of the canteen app; this story restores access and is the trigger for everything else.

**Independent Test**: Can be fully tested by opening Forgot Password from Sign In, submitting a registered `@everest.engineering` address, seeing the confirmation, and receiving the reset email in the inbox.

**Acceptance Scenarios**:

1. **Given** the Sign In screen, **When** the User taps **Reset it here**, **Then** the Forgot Password screen opens.
2. **Given** the Forgot Password screen, **When** the User enters a registered Everest email (e.g., `alice@everest.engineering`) and submits the request, **Then** a password reset email is dispatched to that address and a clear confirmation appears stating the email has been sent.
3. **Given** a confirmed request, **When** the User checks their inbox, **Then** the reset email arrives within about a minute and contains a working reset link.
4. **Given** a request is being submitted, **When** the User taps the request control repeatedly, **Then** only one reset email is sent for that submission.
5. **Given** a successful request, **When** the confirmation appears, **Then** the screen remains in the confirmed state with guidance visible until the User chooses to return to Sign In — no automatic navigation occurs.

---

### User Story 2 - Set a new password from the reset link (Priority: P2)

The User opens the password reset email and follows the reset link, which opens the app's new-password step. They enter a new password, confirm it, and submit. The system enforces the password policy — more than 8 characters, at least one uppercase letter, at least one special character — updates the credential immediately on success, signs out all of the User's existing sessions everywhere so re-authentication is always required, and returns the User to Sign In where the new password works and the old one does not.

**Why this priority**: This is the payoff of the whole feature — the moment access is actually restored. It depends on Story 1 only for how the User arrives; the password-setting experience itself stands alone.

**Independent Test**: Can be fully tested by opening a valid reset link, entering a compliant new password twice, submitting, and signing in successfully with the new password afterwards.

**Acceptance Scenarios**:

1. **Given** the User activates a valid reset link from the email, **When** the new-password step opens, **Then** fields for entering and confirming the new password are presented.
2. **Given** the User enters a password meeting all rules (more than 8 characters, at least one uppercase letter, at least one special character) and an identical confirmation, **When** they submit, **Then** the password is updated successfully and a success outcome is communicated.
3. **Given** a successful update, **When** the User goes to Sign In, **Then** signing in with the new password succeeds and signing in with the old password fails.
4. **Given** the User submits a password violating any rule, **When** the submission is attempted, **Then** nothing is updated and inline messages identify each violated rule specifically (too short, missing uppercase, missing special character, mismatched confirmation).
5. **Given** the User was signed in on another device when the password update completes, **When** the update succeeds, **Then** every pre-existing session has been terminated and re-authentication with the new password is required.

---

### User Story 3 - Clear feedback and recovery on every failure path (Priority: P3)

Across both halves of the flow, every invalid input and every failure produces specific, plain-language feedback with a way forward: empty or malformed email, non-Everest domain, unregistered address, delivery failure, expired or already-used links, and interrupted updates. No situation leaves the User stranded without guidance.

**Why this priority**: Not part of the happy path, but essential so failures never become dead ends; it protects completion rates without blocking the primary journeys.

**Independent Test**: Can be fully tested by walking each unhappy path — bad inputs on the request form, an unregistered address, simulated delivery/update failures, and replaying a consumed reset link — and verifying each shows a distinct, accurate message plus recovery guidance.

**Acceptance Scenarios**:

1. **Given** the Forgot Password screen, **When** the User submits an empty field, a malformed value (e.g., `abc@@x`), or a foreign-domain address (e.g., `bob@gmail.com`), **Then** a specific validation message identifies the problem, no email is sent, and the User can correct and resubmit.
2. **Given** a well-formed Everest-domain email that has no registered account, **When** the User requests a reset, **Then** the system states that no account exists for that email and no reset email is dispatched.
3. **Given** the email-delivery step fails (e.g., connectivity loss or service outage), **When** the request cannot be completed, **Then** a plain-language, retryable error appears and no false success is shown.
4. **Given** a reset link that is expired, invalid, or already used, **When** the User activates it, **Then** the system explains the situation without technical jargon and offers a direct path to request a fresh reset email.
5. **Given** the password-update step fails after submission (e.g., network interruption), **When** the failure occurs, **Then** a plain-language, retryable error appears, the old password still works, and no partial state is left behind.

## Edge Cases

- What happens when the User types the domain in different casing (e.g., `USER@EVEREST.Engineering`)? Domain matching treats the domain part case-insensitively, so the request proceeds normally.
- What happens when the email has leading/trailing whitespace? Input is trimmed before validation.
- What happens when the same reset link is opened twice or on another device after the password was already changed? The second use is treated as consumed; the User sees the expired-link guidance and can request a new reset.
- What happens when a reset email is requested for an address repeatedly? Each valid request may dispatch its own email; the newest link supersedes older ones once used.
- What happens when the User abandons the flow midway (closes the app after confirming the email was sent)? Nothing breaks; the emailed link remains usable until it expires, and Sign In remains reachable.
- What happens when the new password equals the current password? The policy check applies identically; if it passes, the update succeeds without special treatment.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Sign In screen MUST provide a clearly visible **Reset it here** affordance that opens the Forgot Password screen.
- **FR-002**: The Forgot Password screen MUST let the User enter their registered email address and request a password reset.
- **FR-003**: The system MUST reject an empty email with a specific "required" message before any request is made.
- **FR-004**: The system MUST reject a syntactically invalid email with a specific format message before any request is made.
- **FR-005**: The system MUST accept only Everest Engineering email addresses; any other domain MUST be rejected with a message stating only Everest Engineering emails are accepted, and no reset email MAY be sent.
- **FR-006**: Email validation MUST trim surrounding whitespace and treat the domain portion case-insensitively.
- **FR-007**: For a valid Everest-domain email with a registered account, the system MUST send a password reset email to that address and MUST show a clear confirmation that includes guidance to check the inbox and spam folder.
- **FR-008**: For a well-formed Everest-domain email with no registered account, the system MUST show a message stating that no account exists for that email and MUST NOT dispatch any email.
- **FR-009**: When the reset email cannot be sent, the system MUST show a plain-language error indicating the request failed and offering retry.
- **FR-010**: While a request is being submitted, the system MUST prevent duplicate submissions (rapid repeat taps must not send multiple emails).
- **FR-011**: Following the reset link from the email MUST lead to a new-password step where the User enters a new password and a confirmation of it, then submits.
- **FR-012**: The new password MUST satisfy all of: more than 8 characters, at least one uppercase letter, at least one special character. Each unmet rule MUST produce its own specific inline message, and the update MUST NOT proceed until every rule passes.
- **FR-013**: A confirmation entry that differs from the new password MUST be rejected with a specific mismatch message.
- **FR-014**: On successful submission, the system MUST update the credential immediately so that the new password works for sign-in and the previous password stops working.
- **FR-015**: An invalid, expired, or already-used reset link MUST produce a plain-language explanation and a direct path to request a fresh reset email.
- **FR-016**: A failed password update MUST produce a plain-language, retryable error, leave the previous credential unchanged, and create no partial state.
- **FR-017**: After a successful password update, the system MUST confirm success and return the User to Sign In.
- **FR-018**: All screens in the flow MUST present user-facing text and visual styling from the application's central string, color, font, and size configuration, and MUST remain fully legible and visually consistent in both Light and Dark appearances.
- **FR-019**: After showing the sent-email confirmation, the Forgot Password screen MUST remain in the confirmed state (guidance visible) and MUST provide a clear way back to Sign In; it MUST NOT navigate away automatically.
- **FR-020**: On a successful credential update, the system MUST immediately sign out all of the User's existing sessions everywhere; any subsequent use of those sessions requires re-authentication with the new password.

### Key Entities *(include if feature involves data)*

- **Registered User Account**: An existing account identified by a verified Everest Engineering email and protected by a password; the subject of the reset.
- **Password Reset Request**: A User-initiated request tied to a registered email; producing it delivers a time-limited reset entitlement to that email.
- **Reset Entitlement**: The single-use, time-limited authorization carried by the emailed link; it permits exactly one credential update and becomes unusable after use or expiry.
- **New Credential**: The replacement password produced by the flow; it satisfies the stated policy and replaces the previous credential atomically on success.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A signed-out User can go from the Sign In screen to a sent-confirmation on the Forgot Password screen in under 30 seconds (excluding email transit time).
- **SC-002**: 100% of valid reset requests result in a reset email arriving in the inbox within 1 minute under normal conditions.
- **SC-003**: 100% of invalid submissions (empty, malformed, non-Everest domain, unregistered address) receive a specific, distinguishable on-screen message, and zero reset emails are dispatched for any invalid submission.
- **SC-004**: At least 95% of test participants who reach the new-password step with a valid link complete the update in under 2 minutes, and every completed update allows immediate sign-in with the new password while rejecting the old one.
- **SC-005**: QA walkthroughs of every unhappy path listed above find zero dead ends — each ends in accurate, plain-language feedback plus an actionable next step.
- **SC-006**: Every screen in the flow renders correctly in both Light and Dark appearances, verified by a full manual pass in both modes.

## Assumptions

- The Everest Engineering email domain is `everest.engineering`, supplied through environment configuration rather than hardcoded, matching the restriction already enforced by registration and sign-in; domain comparison is case-insensitive.
- Reset email delivery is provided by the platform's existing authentication service capability (the same service that already delivers verification emails); this feature covers requesting the email and completing the new-password step, not mail infrastructure.
- The new-password step is presented inside the app, reached via the reset link's landing target, consistent with how the existing email-link flow behaves; the reuse requirements (shared password input, shared button, shared validation) presuppose an in-app screen.
- The password policy (more than 8 characters, at least one uppercase letter, at least one special character) matches the policy used during registration, and the existing shared password-validation behavior is reused rather than reimplemented.
- Existing shared input controls, buttons, and validation routines are reused throughout; no new variants of these are introduced by this feature.
- Showing "no account exists" for an unregistered email is an accepted product decision here (explicitly requested), acknowledging it reveals whether an address is registered; the domain gate runs first so foreign domains learn nothing.
- After a successful update the User signs in normally with the new password; no automatic sign-in is required by this feature.
