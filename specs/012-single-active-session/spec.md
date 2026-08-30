# Feature Specification: Single Active Session

**Feature Branch**: `012-single-active-session`

**Created**: 2026-08-26

**Status**: Draft

**Input**: User description: "Restrict a user to one active login session at a time across browser windows/tabs or supported devices."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New Login with Conflict Detection (Priority: P1)

A user is already logged in on Browser Window A. They open a new Browser Window B and attempt to log in with the same credentials. Instead of completing the login immediately, the system detects the existing active session and displays a prompt: "You are already logged in in another window." The prompt offers two options: **Continue Here** and **Go Back to Last Session**.

**Why this priority**: This is the core mechanism of the entire feature. Without conflict detection, the single-session restriction cannot function. This delivers the fundamental value proposition — preventing duplicate active sessions.

**Independent Test**: Open two browser windows, log in on Window A, then attempt to log in on Window B with the same credentials. Verify the conflict prompt appears and that both options work correctly.

**Acceptance Scenarios**:

1. **Given** a user has an active session on Window A, **When** the user attempts to log in on Window B with the same credentials, **Then** the system detects the existing session and displays a conflict prompt instead of completing the login.
2. **Given** the conflict prompt is displayed, **When** the user reads the prompt, **Then** they see a clear message indicating they are already logged in elsewhere, along with both action options.
3. **Given** the conflict prompt is displayed, **When** the user selects **Continue Here**, **Then** the previous session on Window A is immediately invalidated and the new session on Window B becomes the active session.
4. **Given** the conflict prompt is displayed, **When** the user selects **Go Back to Last Session**, **Then** the new login attempt on Window B is cancelled, no new session is created, and the existing session on Window A remains active.
5. **Given** the user selects **Continue Here** and the previous session is invalidated, **When** the user looks at Window A, **Then** Window A detects the invalidation and logs the user out.

---

### User Story 2 - No Active Session on Login (Priority: P1)

A user is not logged in anywhere. They open a browser window and log in with valid credentials. The login completes normally without any conflict prompt, and a new active session is established.

**Why this priority**: This is the baseline happy path. The single-session feature must not interfere with normal login when no conflict exists. This is equally critical as P1 because a broken normal login would block all users.

**Independent Test**: Log out completely from all sessions, then log in fresh. Verify the login completes without any conflict prompt and a session is registered.

**Acceptance Scenarios**:

1. **Given** the user has no active session anywhere, **When** the user logs in with valid credentials, **Then** the login completes normally and a new session is established.
2. **Given** the user logs in successfully, **When** the session is registered, **Then** the system records the session as the user's single active session.

---

### User Story 3 - Explicit Logout Clears Session (Priority: P2)

A user is logged in on Window A. They explicitly log out from Window A. After logging out, the user opens Window B and logs in. The login completes without a conflict prompt because the previous session was properly cleared.

**Why this priority**: Proper session cleanup on logout is essential for the feature to work end-to-end. Without this, users would be locked out after intentionally logging out.

**Independent Test**: Log in on one window, explicitly log out, then log in from another window. Verify logout clears the session and new login succeeds without conflict.

**Acceptance Scenarios**:

1. **Given** a user is logged in on Window A, **When** the user explicitly logs out from Window A, **Then** the active session is cleared from the system.
2. **Given** the user's session was cleared by explicit logout, **When** the user logs in from Window B, **Then** the login completes normally without a conflict prompt.

---

### User Story 4 - Session Invalidation Failure Handling (Priority: P2)

A user has an active session on Window A. They attempt to log in on Window B, triggering the conflict prompt. They select **Continue Here**, but the system fails to invalidate the previous session due to a network error or server issue. The system must not silently succeed — it should inform the user that the session switch could not be completed.

**Why this priority**: Error handling ensures the system fails safely. Without this, partial failures could result in two concurrent active sessions, violating the core constraint.

**Independent Test**: Simulate a network failure during the invalidation request. Verify the new session is not established and an error message is shown to the user.

**Acceptance Scenarios**:

1. **Given** a conflict prompt is displayed and the user selects **Continue Here**, **When** the system fails to invalidate the previous session, **Then** the new session is not established and the user sees an error message.
2. **Given** a conflict prompt is displayed and the user selects **Continue Here**, **When** the invalidation fails, **Then** the previous session on Window A remains active and usable.

---

### User Story 5 - Cross-Tab Session Synchronization (Priority: P2)

A user has an active session on Window A. Window B opens the app (without a fresh login). If the session on Window A is invalidated (e.g., by a Continue Here action from Window C), Window B should detect the invalidation and log the user out without requiring a manual refresh.

**Why this priority**: Cross-tab synchronization ensures all open windows reflect the true session state. Without this, stale windows could continue making requests with an invalidated session.

**Independent Test**: Open three browser windows. Log in on Window A. Load the app on Window B. Use Window C to invalidate Window A's session via Continue Here. Verify Window B detects the invalidation and logs out.

**Acceptance Scenarios**:

1. **Given** a user has an active session and multiple windows open, **When** the session is invalidated from one window, **Then** all other open windows detect the invalidation and log the user out automatically.
2. **Given** a window detects session invalidation, **When** the user refreshes the page, **Then** the session is not restored and the user remains logged out.

---

### User Story 6 - Multiple Invalidated Sessions Cannot Persist (Priority: P3)

A user's session is invalidated (e.g., by a Continue Here action from another window). The user attempts to continue using the old window — refreshing the page, clicking links, or making any action. The system must prevent the invalidated session from being used for any authenticated operation.

**Why this priority**: This is the enforcement guarantee. It ensures that once a session is invalidated, it is truly dead and cannot be resurrected by user action.

**Independent Test**: Log in on Window A, use Window B to invalidate Window A's session, then refresh Window A or attempt any action. Verify Window A does not restore the old session and redirects to login.

**Acceptance Scenarios**:

1. **Given** a session has been invalidated, **When** the user refreshes the old window, **Then** the session is not restored and the user is redirected to the login screen.
2. **Given** a session has been invalidated, **When** the old window attempts any authenticated request, **Then** the request is rejected and the user is prompted to log in again.

---

### Edge Cases

- What happens when the user attempts to log in while offline? The system should fail safely — if it cannot verify session state, it should not create a duplicate active session.
- What happens when two windows simultaneously attempt to log in? The system should process them sequentially and ensure only one session is active after both complete.
- What happens when the session invalidation request times out? The system should treat this as a failure and show an error to the user attempting Continue Here.
- What happens when the user closes a window without logging out? The session remains active until it expires or is invalidated by another action. The system should handle stale sessions gracefully.
- What happens when the user logs in from a new device (not just a new browser tab)? The same conflict detection and resolution flow applies.
- What happens when the user is on the conflict prompt and navigates away or closes the tab? The login attempt is abandoned; no new session is created; the existing session remains active.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow only one active login session per user at any time.
- **FR-002**: System MUST detect an existing active session when a user attempts to log in and prevent the new login from completing immediately.
- **FR-003**: System MUST display a clear message to the user indicating they are already logged in elsewhere when a conflict is detected.
- **FR-004**: System MUST provide a "Continue Here" option that invalidates the existing session and establishes the new session as the only active session.
- **FR-005**: System MUST provide a "Go Back to Last Session" option that cancels the new login attempt without affecting the existing session.
- **FR-006**: System MUST immediately invalidate the previous session when "Continue Here" is selected.
- **FR-007**: System MUST notify all open windows/tabs of the user when a session is invalidated, so they can log the user out automatically.
- **FR-008**: System MUST prevent previously invalidated sessions from making authenticated requests.
- **FR-009**: System MUST not restore an invalidated session when the user refreshes the page.
- **FR-010**: System MUST clear the active session when the user explicitly logs out.
- **FR-011**: System MUST allow a new login after a previous session has been explicitly logged out or invalidated.
- **FR-012**: System MUST fail safely if session detection fails — it must not create multiple active sessions.
- **FR-013**: System MUST show an appropriate error message if session invalidation fails, and must not treat the new session as successfully established.
- **FR-014**: System MUST synchronize session state consistently across all supported browser windows/tabs.
- **FR-015**: System MUST apply session restrictions consistently across all supported platforms (web windows/tabs and any other supported login surfaces).

### Key Entities

- **Session**: Represents an active authenticated login for a user. Key attributes include the user it belongs to, when it was created, when it was last active, and whether it is currently active or has been invalidated.
- **User**: The account holder. A user may have at most one active session at any time.
- **Session Conflict Prompt**: The UI element presented to a user when a login attempt is made while another session is already active. Contains a message and two action options.
- **Invalidation Event**: A system event indicating that a session has been terminated. Used to notify other windows/tabs of the user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of users with an active session see the conflict prompt when attempting to log in from a second window/tab/device.
- **SC-002**: When "Continue Here" is selected, the previous session is fully invalidated within 2 seconds under normal network conditions.
- **SC-003**: 100% of open windows/tabs for the same user detect session invalidation and log the user out without requiring a manual refresh.
- **SC-004**: 0% of invalidated sessions are able to successfully complete any authenticated request after invalidation.
- **SC-005**: Normal login (no conflict) completes without any additional prompts or delays for users with no active session.
- **SC-006**: When invalidation fails, 100% of users see an error message and the new session is NOT established.
- **SC-007**: Users can complete the Continue Here / Go Back decision within 5 seconds of seeing the prompt (prompt is clear and actionable).
- **SC-008**: The feature works consistently across all supported browser environments (Chrome, Firefox, Safari, Edge) and any other supported login surfaces.

## Assumptions

- The application uses a centralized authentication system that can track active sessions per user across all login surfaces.
- Session state can be communicated between browser windows/tabs (via browser-native mechanisms such as shared storage or cross-tab communication channels).
- The application has an existing login flow that can be extended to include conflict detection without a full redesign.
- Session invalidation is a server-side operation — once invalidated, the session cannot be restored by any client action.
- Users are authenticated with a single identity (no multi-account or switch-account functionality considered in this feature).
- The existing authentication system supports token-based session validation that can be checked on each request.
- "Supported devices" refers to any device/browser combination where the application runs — no device-specific exclusions.
- Session expiry via inactivity timeout is handled separately and is not part of this feature's scope, though the system should handle gracefully when a timed-out session is encountered during conflict detection.
