# Feature Specification: Email Registration with Verification

**Feature Branch**: `003-email-registration-verification`

**Created**: 2026-08-22

**Status**: Draft

**Input**: User description: "Allow a new User to start registration using their Everest Engineering email and send an email verification link through Firebase. Display: Email input, Verify button. Registration should accept only Everest email addresses, send the verification email through Firebase, and inform the User that the verification email has been sent."

## Clarifications

### Session 2026-08-22

- Q: After the verification email is sent successfully, what should the screen do? → A: No resend action; disable the Verify button and show a message telling the User the email was sent (check your inbox/spam folder to verify) and, if the link hasn't arrived, re-check the email address entered.
- Q: When a User returns in a fresh session and submits an email whose verification was already sent but not completed, what happens? → A: B - Do not send again; show an informational "verification email already sent" message reminding them to check inbox/spam and re-check the entered address.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start Registration with a Valid Everest Email (Priority: P1)

A new User opens the registration screen, enters their Everest Engineering email address, and taps **Verify**. The system confirms the email belongs to the Everest Engineering domain, triggers delivery of a verification email through the platform's email service, and clearly tells the User the email has been sent so they can continue by following the link in their inbox.

**Why this priority**: This is the core value of the feature — without successfully capturing a valid Everest email and delivering the verification email, no new User can register for the canteen app.

**Independent Test**: Can be fully tested by entering a valid `@everest.engineering` address, tapping Verify, observing the success confirmation on screen, and receiving the verification email in the inbox.

**Acceptance Scenarios**:

1. **Given** the registration screen, **When** the User enters a valid Everest email (e.g., `alice@everest.engineering`) and taps **Verify**, **Then** a verification email is sent to that address and the User sees a clear message confirming the email has been sent.
2. **Given** the User has received the confirmation, **When** they open the verification email and follow the link, **Then** they are able to continue the registration process.
3. **Given** the User taps **Verify**, **While** the verification email is being sent, **Then** the screen shows an in-progress indication and the Verify control is disabled until the attempt finishes.
4. **Given** the send succeeded, **When** the confirmation state is shown, **Then** the Verify control remains disabled (no resend action) and the message guides the User to check their inbox/spam folder and to re-check the entered email address if no link arrives.

---

### User Story 2 - Reject Invalid or Non-Everest Emails Before Sending (Priority: P2)

A User who submits an empty field, a malformed email, or an address outside the Everest Engineering domain receives immediate, specific validation feedback. No verification email is sent for invalid submissions, protecting real inboxes and avoiding confusing downstream errors.

**Why this priority**: Input quality gates the entire flow. Rejecting bad input early prevents failed verifications, support burden, and abuse of the email-sending capability, and it is required before the flow can be trusted in production.

**Independent Test**: Can be fully tested by submitting an empty field, a malformed string (e.g., `abc@@x`), and a foreign-domain address (e.g., `bob@gmail.com`), and verifying each shows a distinct, accurate validation message and no email is dispatched.

**Acceptance Scenarios**:

1. **Given** the email field is empty, **When** the User taps **Verify**, **Then** a validation message indicates the email is required and no verification email is sent.
2. **Given** the entered text is not a syntactically valid email address, **When** the User taps **Verify**, **Then** a validation message indicates the email format is invalid and no verification email is sent.
3. **Given** the entered text is a valid email format but its domain is not the Everest Engineering domain (e.g., `someone@gmail.com`), **When** the User taps **Verify**, **Then** the submission is rejected with a message stating that only Everest Engineering emails are accepted, and no verification email is sent.
4. **Given** the User enters an email with leading or trailing whitespace, **When** they tap **Verify**, **Then** the surrounding whitespace is ignored during validation.

---

### User Story 3 - Handle Existing Accounts and Repeat Requests Gracefully (Priority: P3)

The system distinguishes between a genuinely new email and one already associated with an existing (verified) account, showing an appropriate message instead of failing cryptically. When a User submits an email whose verification was already requested — for example because the first email never arrived — the system does not send additional emails or create duplicate registrations; it guides the User back to their inbox instead.

**Why this priority**: These situations are common in real usage (lost email, double taps, returning users) and directly affect trust and data integrity, but the primary journey already works without them.

**Independent Test**: Can be fully tested by requesting verification for a new email and then submitting the same email again (exactly one account results; the second submission shows the "already sent" message without sending another email), and by requesting verification for an email that already completed registration (appropriate "already registered" message, no new account).

**Acceptance Scenarios**:

1. **Given** an account already exists and is verified for the entered email, **When** the User taps **Verify**, **Then** the system shows a message indicating this email is already registered (with guidance such as signing in instead) and does not create a new account or send a fresh verification email for a duplicate signup.
2. **Given** the User previously requested verification but has not yet verified, **When** they submit the same email again in a fresh session, **Then** no additional email is sent, the User sees an informational message that the verification email was already sent (check inbox/spam, re-check entered address), and no duplicate account is created.
3. **Given** the User taps **Verify** multiple times in rapid succession, **When** the requests arrive, **Then** the system does not create duplicate registrations for the same email.

---

### User Story 4 - Clear Feedback When Sending Fails (Priority: P4)

If the verification email cannot be delivered due to a service-side problem, the User sees a clear, friendly error explaining that sending failed, and can retry. The User is never left wondering whether the email went out.

**Why this priority**: Failure handling protects the experience when the email service is unavailable; important, but it only matters once the primary send path exists.

**Independent Test**: Can be fully tested by simulating a send failure, verifying an understandable error message appears, and confirming the User can retry successfully once service recovers.

**Acceptance Scenarios**:

1. **Given** the verification email fails to send, **When** the failure occurs, **Then** the User sees an error message explaining the send did not succeed, with an option to try again, and no false success confirmation is shown.
2. **Given** a send failure occurred, **When** the User taps **Verify** again after service recovers, **Then** the verification email is sent and the normal success confirmation appears.

---

### Edge Cases

- What happens when the User enters the domain in different letter casing (e.g., `USER@EVEREST.Engineering`)? Domain matching treats the domain part case-insensitively, so this is accepted.
- What happens when the User taps Verify repeatedly while a send is in progress? The control is disabled during the in-flight attempt, preventing duplicate sends.
- How does the system handle a network outage when tapping Verify? The User sees an error indicating the request could not be completed and may retry when connectivity returns.
- What happens when the User leaves the screen while a send is in progress? The in-flight attempt resolves safely without crashing; the outcome is reflected if the User returns.
- What happens when the verification email lands in spam? The confirmation message guides the User to check their inbox (and spam folder) if the email does not arrive.

## Requirements *(mandatory)*

### Functional Requirements

**Screen & Entry Points**

- **FR-001**: The registration screen MUST display an email text input and a **Verify** button.
- **FR-002**: The registration screen MUST function consistently on both Android and Web.
- **FR-003**: The screen MUST render correctly in both Light and Dark themes.

**Email Validation**

- **FR-004**: The system MUST reject an empty email field with a visible validation message.
- **FR-005**: The system MUST reject text that is not a valid email address format with a visible validation message.
- **FR-006**: The system MUST accept only email addresses whose domain is the Everest Engineering email domain; all other domains MUST be rejected with a message stating only Everest Engineering emails are accepted.
- **FR-007**: The accepted email domain MUST be provided through environment/configuration settings, NOT hardcoded in application code, so it can be changed without code changes.
- **FR-008**: The system MUST treat the domain portion of the email case-insensitively when validating.
- **FR-009**: The system MUST trim leading/trailing whitespace from the entered email before validating.

**Verification Email Flow**

- **FR-010**: The system MUST send a verification email containing a continuation link through the platform's email verification service when the entered email passes validation.
- **FR-011**: The system MUST inform the User on-screen, immediately after a successful send, that the verification email has been sent and that they should follow the link in their inbox to continue. The confirmation message MUST also tell the User to check their spam folder, and that if the link has not arrived they should re-check the email address they entered.
- **FR-012**: While a verification email is being sent, the system MUST show an in-progress indicator and disable further Verify taps until the attempt completes.
- **FR-013**: If the verification email fails to send, the system MUST display an appropriate error message and allow the User to retry; it MUST NOT show a success confirmation in this case.
- **FR-014**: If the entered email already belongs to a verified account, the system MUST show an appropriate "already registered" message and MUST NOT create a new account.
- **FR-015**: If the User submits an email for which verification was already requested but not yet completed (including in a fresh session), the system MUST NOT send another verification email. It MUST show an informational message that a verification email was already sent, reminding the User to check their inbox/spam folder and to re-check the email address they entered. No duplicate account is created.
- **FR-021**: After a successful send, the Verify control MUST remain disabled for the rest of the session and the screen MUST NOT offer a separate resend action; the guidance in FR-011 is the only post-send feedback.

**Reuse & Design System**

- **FR-016**: The email input MUST reuse the application's shared/reusable text input component.
- **FR-017**: The Verify action MUST reuse the application's shared/reusable button component.
- **FR-018**: Validation logic MUST reuse the application's existing validation code wherever equivalent rules already exist (e.g., general email-format validation).
- **FR-019**: All colors, fonts, sizes, and user-facing strings used on this screen MUST come from the application's central JSON design/string resources; no literal values hardcoded in screen code.
- **FR-020**: All user-facing messages (validation errors, success confirmation, failure errors, already-registered notice) MUST be defined as named string entries in the central strings resource so they can be reviewed and localized later.

### Key Entities *(include if feature involves data)*

- **Registration Request**: A new User's intent to register, represented by the submitted email address and its verification progress (not yet verified / verification sent / already registered). One and only one registration may exist per email address.
- **Verification Message**: The email delivered to the User containing a single-use continuation link; it targets exactly one Registration Request and expires if unused (expiry follows platform default behavior).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A User with a valid Everest email can go from opening the screen to seeing the "verification email sent" confirmation in under 30 seconds.
- **SC-002**: 100% of submitted emails with domains other than the Everest Engineering domain are rejected before any verification email is dispatched.
- **SC-003**: Every invalid submission (empty, malformed, wrong domain) produces a specific, distinguishable on-screen message — zero silent failures across the unhappy paths listed above.
- **SC-004**: Zero duplicate registrations exist after repeated verification requests for the same email (verified by attempting verification 3+ times for one address).
- **SC-005**: At least 95% of first-time verification attempts result in the User receiving the verification email within 2 minutes under normal operating conditions.
- **SC-006**: The screen behaves identically (layout, messages, actions succeed) on Android and Web, in both Light and Dark themes, with no visual defects in either theme.

## Assumptions

- The Everest Engineering email domain is `everest.engineering`; it will be supplied via environment configuration (not hardcoded) per the stated requirement.
- This feature covers only *starting* registration and delivering the verification email. Completing registration after the User clicks the link (and any sign-in/password steps) are separate screens outside this scope.
- An account is considered "already registered" only once registration was completed (email verified). An email whose verification was requested but not yet completed is treated as pending, and repeat submissions show an informational "already sent" message rather than sending again or erroring.
- Users have access to the inbox of the email address they enter during the registration session.
- Verification links follow the email platform's standard expiry behavior; the confirmation message reminds Users to act promptly and check their spam folder.
- Standard network conditions apply; brief connectivity loss is handled through the generic retry error path.
