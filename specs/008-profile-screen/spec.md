# Feature Specification: Profile Screen (User / Chef)

**Feature Branch**: `feature/profile-screen`

**Created**: 2026-08-24

**Status**: Draft

**Input**: User description: "Allow User and Chef to view their profile information
from the Profile screen. Display: first letter of the name inside the profile circle,
username, email, phone number, notification status, edit icon, Sign Out button,
Delete Account button. Use the same Profile screen for User and Chef, showing the
appropriate account information based on the logged-in role. No profile image upload
or edit option. Profile data is retrieved through the registered email. Clicking the
profile icon navigates to the Profile screen."

## Clarifications

### Session 2026-08-24

- Q: What does "Username" display when the stored name is absent? → A: The readable
  part of the member's email address (full name remains primary).
- Q: Where do chef account details come from, given chefs do not complete employee
  registration? → A: Derived from the configured chef identity; unavailable details
  render as "Not provided".
- Q: What notification status shows when no preference was ever saved? → A:
  Defaults to "On".
- Q: What do Edit, Sign Out, and Delete Account do in this iteration? → A: Rendered
  only; their flows are owned by a separate workstream.
- Q: Where do members open Profile from on small screens? → A: The pressable header
  avatar; no new bottom-tab item.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Signed-in member opens Profile and sees their account card (Priority: P1)

A signed-in **User** or **Chef** taps the avatar in the top header of any main screen
(Menu, Orders, Tickets). The app navigates to the shared **Profile** screen. A large
circle shows the first letter of their name; below it a card lists their username,
email address, phone number, and current notification status, together with an edit
icon. Two buttons close the card: **Sign Out** and **Delete Account**. The content
adapts to the logged-in role: a User sees employee details, a Chef sees chef account
details. There is no way to upload or change a profile picture anywhere on the screen.

**Why this priority**: This is the entire user-facing value of the feature; without
the readable account card there is nothing else to deliver.

**Independent Test**: Sign in as each role → tap the header avatar → verify the
Profile screen renders the circle initial, the four information rows, the edit icon,
and the two action buttons for that role.

**Acceptance Scenarios**:

1. **Given** a signed-in User on the Menu screen, **When** they tap the profile
   avatar in the header, **Then** the Profile screen opens and shows their name
   initial inside the profile circle.
2. **Given** the Profile screen is open for either role, **When** it finishes
   loading, **Then** username, email, phone number, and notification status rows are
   all present, plus an edit icon and Sign Out and Delete Account buttons.
3. **Given** a signed-in Chef opens Profile, **Then** the displayed account
   information reflects the chef account (chef email), not an employee record.
4. **Given** any role, **When** the whole Profile screen is inspected, **Then** no
   image-upload control and no editable name/email/phone field exist.
5. **Given** the device is in light or dark mode, **When** Profile renders, **Then**
   all text, card, and button colors follow the active theme.

---

### User Story 2 - Profile degrades gracefully when information is incomplete (Priority: P2)

Account records may be incomplete (for example a phone number was never captured) or
temporarily unavailable (network/service problem while loading). When a value is
missing, the screen still renders every row and shows a neutral "Not provided"
placeholder instead of crashing or hiding the row. When loading fails entirely, the
screen shows an understandable error message with a retry affordance rather than a
blank page.

**Why this priority**: Real registration data is unevenly populated today; the
screen must never break, but perfecting every failure path can follow the core
view.

**Independent Test**: Load Profile against an account record that lacks phone/name
fields and against a forced service failure; confirm placeholders in the first case
and an error state with retry in the second.

**Acceptance Scenarios**:

1. **Given** an account record without a phone number, **When** Profile loads,
   **Then** the phone row displays the placeholder text and the rest of the screen
   behaves normally.
2. **Given** an account record without a stored name, **When** Profile loads,
   **Then** the circle still shows a sensible initial (derived from the available
   identity information) and the username row shows the fallback display name.
3. **Given** the profile source cannot be reached, **When** the user opens Profile,
   **Then** an error message explains the problem and offers Retry; choosing Retry
   re-attempts the load.
4. **Given** a successful retry after a failure, **Then** the error state is
   replaced by the normal profile card.

### Edge Cases

- What happens when someone reaches `/profile` without being signed in? → They are
  redirected to the sign-in screen.
- What happens when the role in the address does not match the signed-in role? →
  The app redirects to that role's own menu view.
- What happens when multiple letters/casing edge names occur (e.g., lowercase
  emails only)? → Initial is uppercased; leading whitespace is ignored; a value
  with no usable letter falls back to the role's default letter ("U"/"C"); the
  derivation never crashes on empty input.
- What is shown while account information loads? → A loading indication within
  the profile area; the screen frame (header context, card shell) stays visible.
- What happens when the notification preference has never been set? → Status
  defaults to "On" and still renders.
- What happens when the same screen is opened repeatedly / quickly twice? → No
  duplicate stacking issues; navigation is idempotent.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide one shared Profile screen used by both User and
  Chef roles.
- **FR-002**: System MUST allow opening the Profile screen by selecting the profile
  avatar shown in the main screen header for both roles.
- **FR-003**: System MUST display the first letter of the member's name, uppercased,
  inside a circular profile element.
- **FR-004**: System MUST display username, email address, phone number, and
  notification status rows on the Profile screen.
- **FR-005**: System MUST fetch account information associated with the signed-in
  member's email address.
- **FR-006**: System MUST render role-appropriate account information based on the
  logged-in role.
- **FR-007**: System MUST show an edit icon on the profile card; this iteration
  provides no editing behavior behind it.
- **FR-008**: System MUST provide Sign Out and Delete Account buttons on the
  profile card; this iteration wires no account/session-changing behavior behind
  them (owned by a separate workstream).
- **FR-009**: System MUST NOT offer any profile-image upload or image-change
  control.
- **FR-010**: System MUST display "Not provided" in place of any account value that
  is absent, without breaking layout or other rows.
- **FR-011**: System MUST show an error message with a retry option when profile
  information cannot be loaded.
- **FR-012**: System MUST reflect the persisted notification preference status,
  defaulting to "On" when none was ever saved.
- **FR-013**: System MUST support light and dark themes using the existing theme
  tokens across all Profile elements.
- **FR-014**: System MUST restrict access to the Profile screen to signed-in
  members whose role matches the requested view.
- **FR-015**: System MUST show a non-disruptive loading indication inside the
  profile area while account information is being fetched.
- **FR-016**: System MUST expose accessible names for icon-only controls (edit
  icon, profile avatar) and keep every action button reachable by standard
  focus/navigation order.
- **FR-017**: Visual hierarchy MUST read top-to-bottom as identity circle →
  display name → information rows → actions, with the identity block visually
  dominant over secondary rows and destructive action separated from primary
  content.

### Key Entities *(include if feature involves data)*

- **Member Account**: A registered person record identified by email; attributes
  include display name, email address, phone number, and role (user or chef).
  Some attributes may be absent.
- **Notification Preference**: A per-device on/off setting consulted for the
  notification status row; independent of the account record.
- **Profile View Model**: The assembled, presentation-ready set of values (initial,
  display name, email, phone-or-placeholder, notification label) rendered by the
  screen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For both roles, 100% of the required elements (circle initial,
  username, email, phone, notification status, edit icon, Sign Out, Delete Account)
  are visible within 2 seconds of opening the screen on a working connection.
- **SC-002**: Opening the screen against an incomplete account record never
  crashes and always renders every row (placeholder substitution rate 100%).
- **SC-003**: A total load failure surfaces the error+retry state in 100% of
  attempts, and a successful retry recovers the full card.
- **SC-004**: Switching light/dark mode while viewing Profile updates every
  Profile element with zero manual refresh.
- **SC-005**: No flow within Profile exposes an image upload or field-editing
  capability.

## Assumptions

- Username means the member's stored full name; when absent, the readable part of
  their email address is used as the display name (chosen default).
- Chef accounts do not complete employee registration, so chef details are derived
  from the configured chef identity; any unavailable detail shows "Not provided".
- Notification status is read from the device-stored preference and defaults to
  "On"; managing/toggling the preference elsewhere is outside this feature.
- Edit, Sign Out, and Delete Account are visual-only in this iteration; another
  team owns those flows and APIs.
- Entry point is the pressable header avatar on Menu/Orders/Tickets screens for
  both roles; no new bottom-tab item is added on mobile.
