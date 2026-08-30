# Feature Specification: Email Verification via Separate Tab with Return-to-Registration

**Feature Branch**: `012-email-verification-tab`

**Created**: 2026-08-28

**Status**: Draft

**Input**: User description: "Allow users to verify their email through a separate browser tab and continue registration from the original tab. The user starts registration in TAB 1, enters their email, and requests verification. The verification link received by email opens in TAB 2, where Firebase verifies the user's email and displays a success message. After successful verification, the user manually returns to TAB 1 to continue the registration process. TAB 1 detects that the email has been successfully verified and allows the user to proceed to the Registration Details screen. The user completes registration details in TAB 1 and, after successful registration, is redirected to the Menu Screen."

## Clarifications

### Session 2026-08-28

- Q: When the user returns to TAB 1 after verifying in TAB 2, how should TAB 1 detect that verification succeeded? → A: Auto-detect on return — TAB 1 automatically detects the verified status when the user returns/switches back, without requiring a manual refresh.
- Q: If the verification email doesn't arrive, what recovery option should TAB 1 offer while waiting? → A: No resend — keep current behavior where the Verify button stays disabled after the first send and the user checks inbox/spam.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start Verification in TAB 1 (Priority: P1)

A new user opens registration in TAB 1, enters their Everest Engineering email address, and taps **Verify**. The system sends a verification email to that address and shows an on-screen confirmation that the email has been sent, telling the user to check their inbox (and spam folder). The user remains on TAB 1 awaiting verification.

**Why this priority**: This is the entry point of the whole flow. Unless the verification email is successfully dispatched from TAB 1, nothing downstream can proceed.

**Independent Test**: Can be fully tested by entering a valid Everest email in TAB 1, tapping Verify, and confirming (a) the success message appears in TAB 1 and (b) the verification email is received in that address's inbox.

**Acceptance Scenarios**:

1. **Given** the registration screen is open in TAB 1, **When** the user enters a valid Everest Engineering email and taps **Verify**, **Then** a verification email is sent and TAB 1 displays a clear message that the email has been sent.
2. **Given** the verification email has been sent, **When** the user checks their inbox and (if needed) spam folder, **Then** the verification link is available there.
3. **Given** the email field is empty, malformed, or not an Everest Engineering address, **When** the user taps **Verify**, **Then** inline validation blocks the attempt and no email is sent.

---

### User Story 2 - Verify Email in TAB 2 (Priority: P1)

The user opens the verification link from the email. This opens in a separate browser TAB 2, where the system verifies the email address. When verification succeeds, TAB 2 shows a success message telling the user their email has been verified and to return to the previous tab (TAB 1) to continue registration. TAB 2 does not continue or complete the registration process — it only confirms verification.

**Why this priority**: This is the core of the cross-tab pattern. Verification completion in TAB 2 is what unblocks TAB 1, and preventing TAB 2 from completing registration is an explicit acceptance criterion.

**Independent Test**: Can be fully tested by clicking the verification link in TAB 2 and confirming the success message appears, and that no registration-details flow begins in TAB 2.

**Acceptance Scenarios**:

1. **Given** the verification link is opened, **When** TAB 2 loads, **Then** the system verifies the email address.
2. **Given** verification succeeds, **When** TAB 2 finishes, **Then** it displays a message such as "Your email has been successfully verified. Please return to the previous tab to continue registration."
3. **Given** TAB 2 has displayed the success message, **When** the process continues, **Then** TAB 2 does not progress into Registration Details or complete registration — it only confirms verification.

---

### User Story 3 - Continue Registration in TAB 1 after Verification (Priority: P1)

After verification succeeds in TAB 2, the user manually returns to TAB 1. TAB 1 detects that the email has been successfully verified and updates its state so the user can proceed. The user taps through to the Registration Details screen, completes the required details, and submits. On successful registration, the user is redirected to the Menu Screen.

**Why this priority**: This is the resolution of the entire journey. Registering and reaching the Menu Screen is the end goal, so this story delivers the feature's ultimate value.

**Independent Test**: Can be fully tested by returning to TAB 1 after verifying in TAB 2, completing the details, submitting, and confirming arrival at the Menu Screen.

**Acceptance Scenarios**:

1. **Given** the email was verified in TAB 2, **When** the user returns to TAB 1, **Then** TAB 1 automatically reflects the verified status without a manual refresh and allows the user to proceed to the Registration Details screen.
2. **Given** the user proceeds to Registration Details, **When** they complete all required fields and submit, **Then** registration completes and the user is redirected to the Menu Screen.
3. **Given** the email was NOT successfully verified, **When** the user tries to continue in TAB 1, **Then** TAB 1 does not allow continuation into Registration Details.

---

### User Story 4 - Persist Verified Status across Tab Refresh (Priority: P2)

The user refreshes or reopens TAB 1 after verification has succeeded in TAB 2. The verified status is retained, so the user can continue registration without being asked to verify the same email again.

**Why this priority**: Users commonly refresh or accidentally close tabs. Retaining verified status keeps the flow usable and honors the rule that an already-verified email is never re-verified.

**Independent Test**: Can be fully tested by verifying in TAB 2, refreshing TAB 1 (or closing and reopening it), and confirming the verified status remains and continuation is allowed without re-verification.

**Acceptance Scenarios**:

1. **Given** the email has been verified, **When** the user refreshes TAB 1, **Then** the verified status is preserved and the user can continue without verifying again.
2. **Given** the email has been verified, **When** the user opens a fresh TAB 1 session, **Then** the verified status is recognized and the user is not asked to verify the same email again.
3. **Given** the verification email was already requested for that address, **When** the user attempts to verify it again, **Then** the system does not re-send or require re-verification of an already-verified email.

---

### Edge Cases

- What happens when the user closes TAB 1 before verification completes in TAB 2? A fresh TAB 1 session should still recognize the verified email and allow continuation (no re-verification of an already-verified address).
- What happens when the verification link fails (expired, already used, or invalid)? TAB 2 shows failure guidance, and TAB 1 does not allow continuation.
- What happens when the user opens the link in the same tab instead of a new one? The verification still succeeds in that window; the user is returned to the registration flow which detects the verified email.
- What happens when verification succeeds but the user never returns to TAB 1? The verified status persists for a future session, so the user can resume registration later.
- What happens when a validated email belongs to an already-registered account? The user is guided appropriately rather than creating a duplicate.
- What happens when the user attempts to continue in TAB 1 before visiting the link in TAB 2? Continuation is unavailable until verification completes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The registration TAB 1 MUST allow the user to enter their email address and initiate email verification with a **Verify** action.
- **FR-002**: On a valid submission, the system MUST send a verification email to the entered address and display a clear confirmation message in TAB 1 telling the user the email has been sent. After the first send for a given email, the system MUST NOT resend; the Verify control remains disabled and the user checks their inbox (and spam folder).
- **FR-003**: Opening the verification link MUST trigger email verification, independently of the tab from which registration was started.
- **FR-004**: On successful verification, TAB 2 MUST display a message instructing the user to return to the prior tab to continue registration, and MUST NOT proceed to, or complete, the registration-details process itself.
- **FR-005**: TAB 1 MUST automatically detect when the email has been successfully verified and, only then, allow the user to proceed to the Registration Details screen; the detection MUST occur when the user returns to TAB 1 without requiring a manual page refresh.
- **FR-006**: The user MUST be able to complete all required registration details in TAB 1 and, after successful registration, MUST be redirected to the Menu Screen.
- **FR-007**: The system MUST NOT allow the user to continue registration when email verification has not succeeded.
- **FR-008**: The system MUST retain the verified email status across a tab refresh or reopening of TAB 1 so continuation remains possible without re-verification.
- **FR-009**: The system MUST NOT require the user to re-verify an email that has already been successfully verified.
- **FR-010**: When verification fails (expired, invalid, or already-consumed link), the system MUST present clear failure guidance and MUST NOT allow continuation in TAB 1.
- **FR-011**: The system MUST NOT create duplicate accounts or modify existing completed registrations.

### Key Entities *(include if feature involves data)*

- **Verified Email Identity**: The user's email address together with a persisted confirmed-verified status that survives tab refresh and is recognized across sessions; one per user account.
- **Registration Session**: The in-progress registration state in TAB 1 comprising the verified email and pending registration details; transitions to Completed once details are submitted.
- **Verification Outcome**: The result of email verification (success or failure) that TAB 2 reports and TAB 1 observes to gate continuation.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From tapping **Verify** in TAB 1 to receiving the verification email takes under 1 minute under normal delivery conditions, with clear on-screen confirmation.
- **SC-002**: At least 95% of test participants who verify in TAB 2 and return to TAB 1 can proceed to Registration Details without re-entering or re-verifying their email.
- **SC-003**: Users can complete all required registration details in TAB 1 and reach the Menu Screen in under 3 minutes after verification.
- **SC-004**: 100% of participants who attempt to continue registration without a successful verification are blocked from doing so.
- **SC-005**: After a tab refresh or reopen, 100% of already-verified emails are recognized and continue without re-verification.
- **SC-006**: No registration is ever completed from TAB 2; QA verification finds TAB 2 always finishes by only showing the confirmation message.

## Assumptions

- The existing registration start (email entry + Verify) and Registration Details screens already exist from earlier work; this feature defines the cross-tab verification and continuation behavior around them.
- Only Everest Engineering domain emails proceed through this registration flow, preserving existing domain restrictions.
- TAB 1 retains or can re-establish the email being registered so that, on return after verification, it is recognized and the verified status applied without re-verification.
- Email delivery is asynchronous and may land in spam; the TAB 1 confirmation already advises the user to check their inbox and spam folder, and no resend action is provided after the first send.
- The verification link is treated as single-use and may expire; reuse or expiry yields failure guidance and no continuation.
- After successful registration the user is redirected to the Menu Screen as the final destination.
