# Feature Specification: Login Screen and Menu Screen

**Feature Branch**: `005-login-menu-screens`

**Created**: 2026-08-22

**Status**: Draft

**Input**: User description: "Implement ONLY two screens for the Everest Canteen app:
(1) a Login Screen with an orange branded header, 'Welcome back' form, email and
password inputs, show/hide password, Sign In button with loading state, field
validation, and static role-based login (@everest.engineering → User, any other valid
email → Chef); (2) one shared Menu Screen that displays the signed-in person's role with
placeholder dashboard cards. Reuse existing colors/fonts, support Light and Dark mode,
and stay responsive on Android mobile/tablet and Web mobile/desktop. No Firebase, no
backend calls, no registration, no forgot password."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in and land on the role-aware menu screen (Priority: P1)

An employee opens the canteen app and sees a polished login screen: a large brand-orange
header carrying the "E. Canteen" name, followed by a friendly "Welcome back / Sign in to
your account" form. They enter their email address and password, tap **Sign In**, and are
taken straight to the menu screen, which greets them by role. Employees whose email ends
with `@everest.engineering` are recognized as **User**; anyone else signing in with a
valid email is treated as **Chef**.

**Why this priority**: This is the entire point of the feature — getting a person into
the app with the right role. Without it nothing else on either screen matters.

**Independent Test**: Can be fully tested by entering a valid email plus any non-empty
password, tapping Sign In, and confirming arrival on the menu screen showing the correct
role greeting — once with an `@everest.engineering` address and once with another valid
address.

**Acceptance Scenarios**:

1. **Given** the login screen, **When** a person enters `chaitanya@everest.engineering`
   and any non-empty password and taps Sign In, **Then** they land on the menu screen
   showing "Welcome User", "User Menu", and "Role: User".
2. **Given** the login screen, **When** a person enters `chef@gmail.com` and any
   non-empty password and taps Sign In, **Then** they land on the same menu screen
   showing "Welcome Chef", "Chef Menu", and "Role: Chef".
3. **Given** the login screen, **When** a person enters `USER@EVEREST.ENGINEERING` and
   any non-empty password and taps Sign In, **Then** they are treated exactly as a User
   (role detection ignores letter casing).
4. **Given** the login screen, **When** a person enters a mixed-case variant such as
   `Chef@Example.COM` with a non-empty password, **Then** they are treated as a Chef.

---

### User Story 2 - Clear validation before sign-in is attempted (Priority: P1)

A person who taps Sign In with missing or malformed details is stopped immediately with
a specific, readable message under the offending field — never a silent failure and
never a navigation to the menu screen.

**Why this priority**: Validation protects every subsequent flow; shipping sign-in that
accepts garbage would make the role logic meaningless.

**Independent Test**: Can be tested by tapping Sign In under each error condition
(empty email, empty password, malformed email) and confirming the exact expected message
appears and the menu screen is not shown.

**Acceptance Scenarios**:

1. **Given** an empty email field, **When** Sign In is tapped, **Then** the message
   "Email address is required." appears and no navigation happens.
2. **Given** a filled email and an empty password field, **When** Sign In is tapped,
   **Then** the message "Password is required." appears and no navigation happens.
3. **Given** a value that is not shaped like an email (for example `chaitanya@` or
   `hello world`), **When** Sign In is tapped, **Then** the message "Please enter a
   valid email address." appears and no navigation happens.
4. **Given** all fields valid, **When** Sign In is tapped, **Then** no validation
   messages are displayed.

---

### User Story 3 - Comfortable, trustworthy sign-in interaction (Priority: P2)

While typing their password a person can toggle between hidden and visible characters
with a show/hide control inside the password field. After tapping Sign In, the button
immediately shows a loading state and cannot be tapped again until sign-in completes,
so nobody wonders whether their tap registered or accidentally signs in twice.

**Why this priority**: These are usability and trust refinements on the core flow;
valuable, but the flow works without them.

**Independent Test**: Can be tested by toggling the password visibility while typing,
then by tapping Sign In repeatedly during the brief sign-in moment and confirming only
one sign-in proceeds.

**Acceptance Scenarios**:

1. **Given** text typed into the password field, **When** the show/hide control is
   activated, **Then** the characters switch between masked and readable without
   clearing the input.
2. **Given** a pending sign-in, **When** the button is tapped again, **Then** the extra
   tap is ignored and only one transition to the menu screen occurs.
3. **Given** a pending sign-in, **When** the loading state is active, **Then** the
   button visibly communicates that sign-in is in progress.

---

### User Story 4 - One menu screen that reflects who you are (Priority: P2)

After signing in, Users and Chefs arrive at the same menu screen. It displays the
"E. Canteen" name, a role-specific welcome ("Welcome User" / "Welcome Chef"), a
role-specific heading ("User Menu" / "Chef Menu"), an explicit "Role: User" /
"Role: Chef" line, and placeholder cards: Menu Item, Orders, Profile for a User;
Manage Menu, Orders, Profile for a Chef. The cards are visual placeholders only —
tapping them does nothing yet.

**Why this priority**: The menu screen is the destination of the login flow and proves
the role was carried through, but its cards deliberately have no behavior in this
feature.

**Independent Test**: Can be tested by signing in as each role and verifying the exact
headings and card set shown for each, then tapping each card and confirming nothing
breaks or navigates.

**Acceptance Scenarios**:

1. **Given** a signed-in User, **When** the menu screen renders, **Then** it shows
   "E. Canteen", "Welcome User", "User Menu", "Role: User", and cards labeled Menu
   Item, Orders, and Profile.
2. **Given** a signed-in Chef, **When** the menu screen renders, **Then** it shows
   "E. Canteen", "Welcome Chef", "Chef Menu", "Role: Chef", and cards labeled Manage
   Menu, Orders, and Profile.
3. **Given** any menu card, **When** tapped, **Then** no navigation, data change, or
   error occurs — the cards are placeholders.

---

### User Story 5 - Branded look that adapts to theme and device (Priority: P3)

Both screens use the application's existing brand colors and typography — the orange
header, orange primary buttons, and established fonts — with no new palette invented.
In Light mode the screens show light backgrounds, white cards, and dark text; in Dark
mode dark backgrounds, dark surfaces, and light text, with the Everest orange reserved
for primary actions in both. On phones everything fits within the screen width with a
shorter header; on larger displays the form is centered at a comfortable maximum width
under the taller header, and the on-screen keyboard never hides what a person is typing.

**Why this priority**: Presentation quality makes the feature feel finished, but the
flows above already work regardless of theme or viewport.

**Independent Test**: Can be tested by viewing both screens in Light and Dark mode
across a phone-sized and a desktop-sized window and checking colors, readability,
header proportions, and form centering in each combination.

**Acceptance Scenarios**:

1. **Given** Light mode, **When** either screen renders, **Then** backgrounds are
   light, cards white, text dark, and primary actions use the existing Everest orange.
2. **Given** Dark mode, **When** either screen renders, **Then** backgrounds and
   surfaces are dark, text light, and primary actions still use the existing Everest
   orange.
3. **Given** any supported appearance setting, **When** either screen renders, **Then**
   only the application's existing brand colors and fonts are used — no new palette or
   typefaces appear.
4. **Given** a phone-width viewport, **When** the login screen renders, **Then** the
   header is noticeably shorter than on desktop, headings are smaller, inputs and the
   Sign In button span the width within horizontal padding, and focusing an input keeps
   the form usable with the keyboard open.
5. **Given** a desktop-width window, **When** the login screen renders, **Then** the
   header is tall (roughly 300–320 px) and the form is centered with a maximum width of
   about 580 px rather than stretching edge to edge.

### Edge Cases

- What happens when the email has leading/trailing spaces? The system trims
  surrounding whitespace before validating and determining the role.
- What happens when a password contains only spaces? It is treated as empty and the
  "Password is required." message is shown.
- What happens when someone double-taps Sign In just as it starts? The second tap is
  ignored; only one sign-in proceeds.
- What happens when the email is valid but the domain differs in case
  (`@EVEREST.Engineering`)? Role detection still yields User — comparison is
  case-insensitive throughout the whole domain match.
- What happens when a person returns to the login screen after signing out? Fields
  start empty and no previous password remains anywhere.
- What happens on very small landscape phone heights? The form remains scrollable so
  the Sign In button is always reachable.

## Requirements *(mandatory)*

### Functional Requirements

**Login screen presentation**

- **FR-001**: The login screen MUST display a full-width header filled with the
  existing brand orange, containing the centered "E. Canteen" application name in
  large bold white text and the application logo if one exists.
- **FR-002**: Below the header, the login screen MUST display the headings
  "Welcome back" and "Sign in to your account".
- **FR-003**: The login screen MUST present an email field labeled "Email address"
  with placeholder "you@example.com", rounded corners, roughly 64 px height, a
  light/white background, and a light border.
- **FR-004**: The login screen MUST present a password field labeled "Password",
  styled identically to the email field, which masks typed characters by default.
- **FR-005**: The password field MUST provide a show/hide control that toggles between
  masked and visible characters without altering the entered value.
- **FR-006**: The login screen MUST present a full-width "Sign In" button using the
  existing Everest orange with white semi-bold/bold text, roughly 64–66 px height and
  18–20 px corner rounding.

**Validation**

- **FR-007**: Tapping Sign In with an empty email MUST display "Email address is
  required." and MUST NOT navigate.
- **FR-008**: Tapping Sign In with an empty password MUST display "Password is
  required." and MUST NOT navigate.
- **FR-009**: Tapping Sign In with a value in the email field that is not a validly
  shaped email address MUST display "Please enter a valid email address." and MUST NOT
  navigate.

**Static authentication and roles**

- **FR-010**: Successful sign-in MUST be determined statically from the submitted
  values alone: a non-empty password plus a validly shaped email is sufficient. No
  external service, credential store, or network call MAY be involved.
- **FR-011**: The system MUST assign the role "user" when the trimmed email ends with
  `@everest.engineering`, compared case-insensitively.
- **FR-012**: The system MUST assign the role "chef" for any other validly shaped
  email.
- **FR-013**: Passwords MUST NOT be stored, logged, hard-coded anywhere, or transmitted
  to any backend; they exist only transiently in the sign-in interaction.
- **FR-014**: While a sign-in is in progress, the Sign In button MUST show a loading
  state and MUST ignore further presses, guaranteeing a single submission per attempt.

**Navigation**

- **FR-015**: On successful sign-in, the application MUST navigate to the single shared
  menu screen, passing along the detected role.
- **FR-016**: Both roles MUST arrive at the same menu screen; there MUST NOT be
  separate User and Chef destinations.

**Menu screen**

- **FR-017**: The menu screen MUST display the "E. Canteen" name, a "Welcome User" /
  "Welcome Chef" welcome line, a "User Menu" / "Chef Menu" heading, and an explicit
  "Role: User" / "Role: Chef" indicator, matching the role received from sign-in.
- **FR-018**: The menu screen MUST show placeholder cards — Menu Item, Orders, Profile
  for a User; Manage Menu, Orders, Profile for a Chef — with no functionality attached.

**Design system, theme, and responsiveness**

- **FR-019**: Both screens MUST reuse the application's existing color and font
  configuration; creating a new palette, new font definitions, or duplicating existing
  values is prohibited.
- **FR-020**: Both screens MUST render correctly in Light mode (light background,
  white cards, dark text) and Dark mode (dark background/surfaces, light text), with
  the existing Everest orange used for primary actions in both modes.
- **FR-021**: The login header height MUST adapt to the viewport: approximately
  300–320 px on desktop-width displays and approximately 220–260 px on mobile widths.
- **FR-022**: The login form MUST be centered on wide viewports with a maximum width of
  approximately 580 px, and MUST fit within approximately 16 px side padding on mobile
  widths, using flexible layout rather than absolute positioning.
- **FR-023**: The email field MUST request the appropriate keyboard for email entry on
  touch devices.
- **FR-024**: The login form MUST remain reachable while the on-screen keyboard is
  open on mobile devices.
- **FR-025**: Both screens MUST be usable across Android phones, Android tablets, Web
  mobile browsers, and Web desktop browsers.

### Key Entities *(include if feature involves data)*

- **Login Attempt**: A transient submission consisting of an email address and a
  password. Only the email influences the outcome; the password must merely be
  non-empty. Nothing from the attempt persists after the interaction.
- **Role**: The outcome of sign-in — either "user" or "chef". Derived solely from the
  email's domain ending, case-insensitively, and passed forward to the menu screen.
- **Session Context**: The currently signed-in person's role, which drives the menu
  screen's greetings, heading, role indicator, and card set.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of sign-ins with an `@everest.engineering` email (any casing) plus a
  non-empty password land on the menu screen showing "Welcome User" and "Role: User".
- **SC-002**: 100% of sign-ins with any other validly shaped email plus a non-empty
  password land on the menu screen showing "Welcome Chef" and "Role: Chef".
- **SC-003**: Every sign-in attempt failing validation shows exactly one of the three
  specified messages and reaches the menu screen in 0% of such cases.
- **SC-004**: A person unfamiliar with the app can go from opening it to seeing their
  menu screen in under 30 seconds.
- **SC-005**: No trace of an entered password remains after sign-in — nothing stored,
  written to logs, or embedded in code (verifiable by inspecting storage and logs after
  a session).
- **SC-006**: Both screens pass a readability check in Light and Dark mode at phone,
  tablet, and desktop viewport sizes, with zero instances of new colors or fonts
  outside the existing configuration.
- **SC-007**: Rapid repeated taps on Sign In produce at most one navigation to the menu
  screen per validated attempt.
- **SC-008**: All menu cards respond to taps with no navigation, crash, or error,
  confirming placeholder status.

## Assumptions

- Static/mock sign-in is intentional for this phase; real credential verification,
  registration, password recovery, and backend authentication are explicitly out of
  scope.
- "Valid email" means a value shaped like `local@domain.tld`; the check is format-only,
  with no deliverability verification.
- Surrounding whitespace is trimmed from the email before validation and role
  determination; a whitespace-only password counts as empty.
- The brief loading state on Sign In exists purely to communicate progress and prevent
  duplicate submissions; since sign-in is local, it resolves almost instantly.
- The application logo will be reused if an asset already exists in the project; no new
  external logo will be created for this feature.
- Existing design tokens (colors, fonts) and the existing theme mechanism (Light/Dark)
  will be consumed as-is; this feature adds no new theme infrastructure.
- Menu cards are intentionally inert placeholders; their future functionality belongs
  to separate features.
