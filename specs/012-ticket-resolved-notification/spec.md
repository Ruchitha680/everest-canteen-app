# Feature Specification: Ticket Resolved Notification

**Feature Branch**: `012-ticket-resolved-notification`

**Created**: 2026-08-29

**Status**: Draft

**Input**: User description: "Notify the specific user when their support ticket is resolved."

## Clarifications

### Session 2026-08-29

- Q: How should the "Ticket Resolved" notification be delivered to the ticket reporter? → A: Deliver via FCM push notification, reusing the existing notification infrastructure already in the project.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Notify the Ticket Reporter When a Chef Resolves Their Ticket (Priority: P1)

When a chef marks a support ticket as resolved, the user who raised that specific ticket receives a notification telling them it has been resolved. Only that user — not any other user — receives the notification, and it carries the relevant ticket information so the user knows which ticket was resolved.

**Why this priority**: This is the core value of the feature — closing the loop with the ticket reporter so they know their issue was addressed. Without it, users have no feedback when their ticket is resolved.

**Independent Test**: Can be fully tested by resolving one ticket and verifying that exactly the user who raised it receives a "Ticket Resolved" notification containing that ticket's details, while no other users receive anything.

**Acceptance Scenarios**:

1. **Given** a ticket exists with status `Open` and was raised by User A, **When** a chef successfully marks the ticket as `Resolved`, **Then** User A receives a notification indicating the ticket has been resolved with the relevant ticket information.
2. **Given** a ticket has been marked as `Resolved`, **When** the same resolution is triggered/attempted again (duplicate resolution event), **Then** no duplicate notification is sent — the user receives the notification exactly once.
3. **Given** a chef attempts to resolve a ticket, **When** the resolution fails (the ticket does not transition to `Resolved`), **Then** no notification is sent.
4. **Given** multiple users exist and one user (User A) raised a ticket, **When** that ticket is resolved, **Then** only User A receives the notification; other users (e.g., User B) receive nothing.
5. **Given** a user's ticket has been resolved and the notification is sent, **When** notification delivery fails or the recipient is temporarily unavailable, **Then** the ticket remains `Resolved` (the resolution is not undone by a notification failure).

---

### User Story 2 - Ticket Status Remains Resolved Even if Notification Fails (Priority: P2)

If the resolve action succeeds but the notification cannot be delivered, the ticket stays resolved. The notification failure must not roll back the successful resolution; the user may simply receive the notification at a later point or see the resolved state in the app.

**Why this priority**: Ensures that notification delivery problems never compromise the integrity of the resolution itself — the primary business action always takes precedence over the follow-up communication.

**Independent Test**: Can be tested by resolving a ticket while making notification delivery fail, then verifying the ticket is still `Resolved` and remains viewable as such.

**Acceptance Scenarios**:

1. **Given** a ticket has been successfully marked as `Resolved`, **When** the related notification delivery fails, **Then** the ticket remains `Resolved` and is not reverted to `Open`.
2. **Given** a chef resolves a ticket successfully, **When** the system attempts to notify the reporter, **Then** the resolution is saved first and the notification is attempted against that saved, successful resolution.

---

### Edge Cases

- What happens when the same ticket is resolved more than once (e.g., a retried resolve request)? The user should still receive exactly one notification for that resolution, never duplicates.
- What happens when notification delivery fails? The ticket remains resolved; no notification is sent for a failed delivery. If the reporter is offline, the push is delivered when their device comes back online (as handled by the push service); the resolution still stands.
- What happens when a user who is not the ticket reporter is active at the time of resolution? They receive no notification.
- What happens when the ticket reporter is offline or unavailable at resolution time? They receive the notification when possible; the resolution still stands.
- What happens when a resolve attempt fails (network error, permission denied)? No notification is sent because the ticket was not successfully resolved.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST send an FCM push notification to the user who raised a ticket when that ticket is successfully marked as `Resolved`, reusing the existing notification infrastructure already in the project.
- **FR-002**: The notification MUST indicate that the ticket has been resolved.
- **FR-003**: The notification MUST be sent ONLY to the user associated with the resolved ticket; no other users receive it.
- **FR-004**: The notification MUST contain relevant ticket information (e.g., the ticket that was resolved).
- **FR-005**: A notification MUST be triggered only after the ticket status has successfully transitioned to `Resolved`.
- **FR-006**: If a ticket resolution fails (the ticket does not become `Resolved`), the system MUST NOT send a notification.
- **FR-007**: The system MUST prevent duplicate notifications for the same ticket resolution — repeated or duplicate resolution events MUST NOT result in more than one notification.
- **FR-008**: If notification delivery fails, the ticket MUST remain in the `Resolved` state; a notification failure MUST NOT undo the resolution.

### Key Entities *(include if feature involves data)*

- **Ticket**: Represents a support request. Key attributes include its ID, the user who raised it, its current status (`Open` / `Resolved`), and the details describing the issue.
- **Notification**: Represents a push notification delivered to a user's device. Key attributes include the recipient user, the type ("ticket resolved"), the referenced ticket information, and deduplication state ensuring a single notification per resolution.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every time a ticket is successfully resolved, the reporting user receives exactly one "ticket resolved" notification (100% of successful resolutions produce a notification, and never more than one).
- **SC-002**: No user other than the ticket reporter receives a notification for a given ticket's resolution (0% leakage to non-reporters).
- **SC-003**: In 100% of resolution-failure cases, no notification is sent.
- **SC-004**: In 100% of notification-delivery-failure cases, the ticket remains in the `Resolved` state.
- **SC-005**: Duplicate resolution events produce no duplicate notifications (exactly one notification regardless of retries).

## Assumptions

- A user may access real-time app data and can also be reached via a notification mechanism that may fail independently of the resolution action.
- The "Ticket Resolved" notification is delivered as an FCM push notification to the reporter's registered device, reusing the notification infrastructure (token registration, sending) already built for other features in the project.
- The ticket is resolvable and reachable as described in Spec 010 only in the `Open` → `Resolved` direction; this feature does not change ticket resolution itself, only adds the follow-up notification.
- The existing ticket lifecycle (Spec 010) defines two statuses — `Open` and `Resolved` — and a ticket can only be resolved by a chef; this feature builds on that.
- "Relevant ticket information" includes enough detail for the user to identify which ticket was resolved (for example, the ticket itself or its identifying information).
- Notifications are delivered asynchronously and out-of-band from the resolution action; resolution success is the trigger, not the delivery result.
- Duplicate resolution events (e.g., retried requests) are possible and must be neutralized so only one notification is produced.
- The notification is informational only; the resolved ticket remains the source of truth for ticket state.
