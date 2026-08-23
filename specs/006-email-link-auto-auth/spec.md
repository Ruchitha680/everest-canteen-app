# Feature Specification: Email Link Auto-Authentication to Profile Completion

**Feature Branch**: `[006-email-link-auto-auth]`

**Created**: 2026-08-23

**Status**: Draft

**Input**: User description: "when the user clicks on the link in email it should authenticate and remove that continue button after authentication, when user clicks on the email then it should authenticate and immediately navigates to the complete profile screen where user can enter their details to complete the create account, and then when user fills the details in complete profile screen then clicks on create account then user should successfully register and details should store in firebase."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One-tap continuation from the verification link (Priority: P1)

A new user who requested an account receives a verification email and taps the verification link. The system verifies their email address and signs them in automatically, with no intermediate confirmation step — the extra "Continue" button currently shown between authentication and the next screen is removed entirely. Immediately after authentication completes, the user lands directly on the Complete Profile screen, where their verified email address is already displayed as read-only.

**Why this priority**: This is the core friction the feature eliminates. Without automatic continuation, users must perform a redundant manual step and can lose their place between the email client and the app; every other part of registration depends on reaching this state.

**Independent Test**: Can be fully tested by requesting a verification email, clicking the link, and observing that no additional confirmation control appears and the Complete Profile screen is reached automatically with the verified email pre-filled.

**Acceptance Scenarios**:

1. **Given** a pending (unverified) registration for an organizational email, **When** the user activates the verification link from their email client, **Then** the system verifies the address, authenticates the user silently, and navigates straight to the Complete Profile screen without any "Continue" or similar intermediate button.
2. **Given** the user has just been authenticated via the link, **When** the Complete Profile screen appears, **Then** the verified email is shown as a read-only field and the user can immediately begin entering their details.
3. **Given** authentication from the link is in progress, **When** the system is completing verification and sign-in, **Then** the user sees a clear progress indication and cannot trigger duplicate continuations.

---

### User Story 2 - Completing the account from the profile form (Priority: P2)

On the Complete Profile screen, the user enters their full name, phone number, and a chosen password (with confirmation), then presses Create Account. The system finalizes the registration: the profile details are stored against the user's account, the chosen password becomes the permanent credential, and the user can immediately sign in with their organizational email and that password.

**Why this priority**: Registration is only delivered once details persist and the account is usable; this story is where the signup journey actually completes.

**Independent Test**: Can be fully tested by starting from an authenticated, verified-but-incomplete session, submitting valid profile details, and confirming success plus the ability to sign in afterwards with the chosen password.

**Acceptance Scenarios**:

1. **Given** an authenticated user with a verified but incomplete profile, **When** they fill all fields with valid values and press Create Account, **Then** registration succeeds, their full name, phone number, and email are stored with their account, and a success outcome is communicated.
2. **Given** a successful completion, **When** the user visits the sign-in screen, **Then** they can sign in using their organizational email and the password they chose during completion.
3. **Given** the user presses Create Account while submission is in progress, **When** the tap repeats rapidly, **Then** only one registration request is made.
4. **Given** any field fails validation or the password rules are not met, **When** the user presses Create Account, **Then** inline messages identify each offending field and nothing is stored until corrections are made.

---

### User Story 3 - Graceful recovery when continuation cannot complete (Priority: P3)

Sometimes the flow cannot continue: the link has expired or already been used, the app cannot confirm which pending registration the click belongs to, or a transient network failure interrupts silent sign-in. In these cases the user always sees a plain-language explanation and a way forward — returning them to the start of verification to request a fresh link — instead of a dead end.

**Why this priority**: Not part of the happy path, but essential so failures never strand users; it protects completion rates without blocking the primary experience.

**Independent Test**: Can be fully tested by replaying a consumed link (and by simulating connectivity loss during continuation) and observing clear recovery guidance that returns the user to verification start.

**Acceptance Scenarios**:

1. **Given** a verification link that was already used, **When** the user activates it again, **Then** the system explains the situation without technical jargon and offers a path back to the verification start screen.
2. **Given** a network interruption occurs after the link is clicked, **When** silent authentication fails, **Then** the user sees a retryable error message and can re-attempt without losing the page.
3. **Given** the system cannot determine which pending registration a landing belongs to, **When** the link resolves without an identifiable identity, **Then** the user is told their verified email could not be confirmed and is routed back to verify again.

## Edge Cases

- What happens when the user opens the app later (without the link) after verifying but before completing the profile? They are returned to a sensible entry point rather than a broken state.
- What happens when the same link is activated on a different device or browser than where registration started? The system relies on the identity carried inside the link itself; if absent, recovery guidance applies.
- What happens when the profile was already completed and an old link is reused? No duplicate accounts or overwritten profiles; the user is guided to sign in instead.
- What happens when the chosen password violates policy at the final step? The failure is reported inline and the account remains completable after correction.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST verify the email address and authenticate the user automatically upon activation of the verification link, without displaying any intermediate confirmation control such as a "Continue" button.
- **FR-002**: After successful link authentication, the system MUST navigate immediately to the Complete Profile screen with no further user action required.
- **FR-003**: The Complete Profile screen MUST display the authenticated user's verified email address as read-only.
- **FR-004**: The user MUST be able to submit full name, phone number, and a chosen password with confirmation to finalize account creation.
- **FR-005**: On successful submission, the system MUST persist the profile details against the user's account and make the chosen password the permanent credential so the user can sign in immediately afterwards.
- **FR-006**: The system MUST show progress feedback during link authentication and during final submission, and MUST prevent duplicate registrations from repeated activations or rapid taps.
- **FR-007**: When continuation fails (expired, invalid, or already-consumed link; unidentifiable pending registration), the system MUST present plain-language recovery guidance and route the user back to the verification start.
- **FR-008**: The system MUST NOT create duplicate accounts or modify existing completed profiles when links are reused.
- **FR-009**: Only organizational email addresses MAY proceed through this registration flow; the domain restriction of existing registration MUST be preserved.

### Key Entities *(include if feature involves data)*

- **Registration Session**: A temporary authenticated state established silently when the verification link is used; carries the verified identity from link activation until profile completion finishes, then is cleared.
- **Profile Completion Record**: The stored account details produced by this flow — full name, verified email, phone number, permanent credential, and a marker that the profile is complete; one record per user account.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From tapping the verification link to seeing the Complete Profile form takes under 5 seconds under normal connectivity, with zero required user interactions in between.
- **SC-002**: At least 95% of test participants who click the verification link reach the Complete Profile screen without pressing any intermediate button.
- **SC-003**: Users can finish entering details and complete registration in under 2 minutes, and can sign in successfully with the chosen password immediately afterwards.
- **SC-004**: 100% of completed registrations have their profile details retrievable with the account on subsequent sign-ins.
- **SC-005**: Every failed continuation presents actionable recovery guidance; QA walkthroughs of expired-link, reused-link, and interrupted-network scenarios find no dead ends.

## Assumptions

- Verification email delivery and the registration start screen already exist (earlier registration/verification work); this feature covers what happens after the link is clicked.
- Organizational-domain-only emails remain a hard requirement of registration.
- The password entered at profile completion becomes the account's permanent credential; before completion accounts carry no usable password.
- Same-device continuation is the primary supported path; cross-device link activation is handled best-effort using the identity embedded in the link itself, with recovery guidance otherwise.
- After successful registration the user is returned to the standard sign-in experience.
