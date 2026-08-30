# Feature Specification: User Details Registration Screen

**Feature Branch**: `feature/implement-user-registration-screen`

**Created**: 2026-08-22

**Status**: Draft

**Input**: User description: "Implement the User Details Registration Screen that appears after successful email verification. The Email Verification flow is being built by another team and is not yet merged, so this screen must work independently using a temporary verified-email source and be ready for future integration with minimal changes. Additive-only work: no changes to existing features, flows, design tokens, or tests. TDD required. Screen collects Username, read-only verified Email, Phone Number, Password, Confirm Password, and submits via Sign Up; on success the profile (with role and timestamps) is stored and the user is sent to Sign In; on any failure the user stays on the screen with a clear error. UI must match provided desktop and mobile designs exactly, support light/dark themes, reuse existing shared components and theme values, and be fully accessible."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Verified Email Is Shown Automatically and Cannot Be Changed (Priority: P1)

A user who has just completed email verification arrives at the User Details screen. Without doing anything, they see their verified email address already filled in the Email Address field. The field looks like every other field on the form, but it is locked: typing, pasting, or any other keyboard interaction has no effect, so the verified email can never be altered on this screen.

**Why this priority**: The verified email is the anchor of the registration — it identifies which account is being completed. If it were editable, users could register with unverified addresses, defeating the purpose of the verification step.

**Independent Test**: Can be fully tested by opening the screen with a known verified email and confirming (a) the email appears pre-filled without user action and (b) every attempt to modify the field leaves its value unchanged. Delivers trust that registration is tied to the verified identity.

**Acceptance Scenarios**:

1. **Given** a verified email exists for the current session, **When** the screen loads, **Then** the Email Address field displays the verified email automatically.
2. **Given** the Email Address field shows the verified email, **When** the user attempts to type into it, **Then** the displayed value remains unchanged.
3. **Given** the Email Address field shows the verified email, **When** the user attempts to paste content into it, **Then** the displayed value remains unchanged.
4. **Given** the Email Address field shows the verified email, **When** assistive technology reads the field, **Then** it announces the email together with its read-only status.

---

### User Story 2 - User Completes Profile and Registration Succeeds (Priority: P1)

The user fills in Username, Phone Number, Password, and Confirm Password, then taps Sign Up. All fields validate, the button enters a loading state and rejects further taps, the profile is created in the application's account store with the role "user" and creation/update timestamps, and upon success the user is taken to the Sign In screen to log in with their new credentials.

**Why this priority**: This is the core outcome of the feature — turning a verified email into a complete, registered user profile.

**Independent Test**: Can be fully tested by submitting a fully valid form and verifying that a profile containing username, verified email, phone number, role "user", and timestamps is stored exactly once, and that navigation goes to Sign In. Delivers the primary business value: new registered users.

**Acceptance Scenarios**:

1. **Given** all fields contain valid values and a verified email is present, **When** the user taps Sign Up, **Then** a user profile is created containing username, verified email, phone number, role "user", and creation/update timestamps.
2. **Given** registration succeeds, **When** the success response is received, **Then** the user is navigated to the Sign In screen.
3. **Given** the user double-taps Sign Up quickly during submission, **When** the second tap lands while submission is in progress, **Then** only one registration request is made.
4. **Given** submission is in progress, **When** the user views the Sign Up button, **Then** it shows a loading state and cannot be tapped again.

---

### User Story 3 - Invalid Input Is Blocked With Clear Field-Level Messages (Priority: P1)

The system prevents incomplete or invalid submissions. Each failing field shows a specific, localized message under the field: empty username, empty phone number, empty password, password missing length/uppercase/special-character requirements, empty confirm password, or confirm password not matching. No account is created when validation fails.

**Why this priority**: Blocking bad data at the source protects account integrity and gives users immediate, actionable feedback instead of a failed registration later.

**Independent Test**: Can be fully tested by submitting the form with each individual defect and verifying the matching message appears under the correct field and no registration occurs. Delivers data quality and low support burden.

**Acceptance Scenarios**:

1. **Given** the username field is empty or contains only spaces, **When** the user taps Sign Up, **Then** "Username is required" appears and no registration starts.
2. **Given** the phone number field is empty, **When** the user taps Sign Up, **Then** "Phone number is required" appears and no registration starts.
3. **Given** the password field is empty, **When** the user taps Sign Up, **Then** "Password is required" appears and no registration starts.
4. **Given** a password of 8 characters or fewer (e.g., "pass@"), **When** the user taps Sign Up, **Then** "Password must be at least 8 characters" appears and no registration starts.
5. **Given** a password without an uppercase letter (e.g., "password123"), **When** the user taps Sign Up, **Then** "Password must contain an uppercase letter" appears and no registration starts.
6. **Given** a password without a special character (e.g., "Password123"), **When** the user taps Sign Up, **Then** "Password must contain a special character" appears and no registration starts.
7. **Given** the confirm password field is empty, **When** the user taps Sign Up, **Then** "Confirm Password is required" appears and no registration starts.
8. **Given** confirm password differs from password in any character including case (e.g., password "MySecure#Pass1" vs confirm "mysecure#pass1"), **When** the user taps Sign Up, **Then** "Passwords do not match" appears and no registration starts.
9. **Given** a valid username with leading/trailing spaces (e.g., "  Aayush  "), **When** the form is submitted, **Then** the username is trimmed before validation and storage.
10. **Given** all fields are valid, **When** the user views the Sign Up button before tapping, **Then** the button is enabled; given any field invalid, **Then** no registration proceeds until corrected.

---

### User Story 4 - Registration Failure Keeps the User On Screen With Guidance (Priority: P2)

If the account service fails at any point — creating the credential or saving the profile — the user remains on the User Details screen, sees the localized error "Registration failed. Please try again.", the Sign Up button becomes tappable again, and no success indication or navigation occurs.

**Why this priority**: Failures are less frequent than happy-path usage, but handling them correctly is essential to avoid users believing they are registered when they are not (a serious support and trust problem).

**Independent Test**: Can be fully tested by forcing the account service to fail during either phase (credential creation or profile save) and verifying the user stays on the screen, sees the error, sees no success state, can retry, and no partial success is indicated. Delivers resilience and honest feedback.

**Acceptance Scenarios**:

1. **Given** the account creation step fails, **When** the failure response arrives, **Then** "Registration failed. Please try again." is shown, the user remains on the User Details screen, and no navigation occurs.
2. **Given** the profile save step fails after credential creation, **When** the failure response arrives, **Then** "Registration failed. Please try again." is shown, no success state is displayed, and the user remains on the User Details screen.
3. **Given** a failed submission attempt, **When** the error is shown, **Then** the Sign Up button is enabled again so the user can correct and retry.

---

### User Story 5 - Consistent Experience Across Devices, Themes, and Abilities (Priority: P3)

The screen matches the approved desktop and mobile designs exactly — golden header band, centered layout, large "Complete Profile" title with "Step 2 of 2" subtitle, back button, centered form container, large rounded inputs, and large rounded call-to-action button — using only the project's established visual language. It adapts between mobile and desktop widths, works in both light and dark themes, supports keyboard navigation with a logical focus order, and is usable with screen readers.

**Why this priority**: Essential polish, but the feature delivers value once Stories 1–4 work; visual/accessibility conformance ensures brand consistency and inclusivity without changing core behavior.

**Independent Test**: Can be visually compared against both approved designs at mobile and desktop widths, rendered in light and dark themes, and operated end-to-end using only a keyboard and a screen reader. Delivers a pixel-faithful, accessible experience.

**Acceptance Scenarios**:

1. **Given** the screen is viewed at desktop width, **When** compared to the approved desktop design, **Then** layout, header treatment, typography hierarchy, input sizes, radii, and button styling match.
2. **Given** the screen is viewed at mobile width, **When** compared to the approved mobile design, **Then** spacing, typography hierarchy, field heights, border radii, button styling, and visual hierarchy match.
3. **Given** the app is in light theme and then dark theme, **When** the screen renders in each, **Then** all colors come from the project's defined palette and both themes are readable and consistent.
4. **Given** a keyboard-only user, **When** tabbing through the screen, **Then** focus moves through Back → Username → Phone Number → Password → Confirm Password → Sign Up in a logical order and every control is operable.
5. **Given** a screen reader user, **When** interacting with the form, **Then** every field exposes a proper label and the read-only email is announced appropriately.

### Edge Cases

- What happens when the screen is reached without a verified email? Submission is blocked because the email is mandatory and immutable; the user cannot register from this state (the flow leading here should prevent it).
- What happens when the username or phone number contains only spaces? Trimmed values are validated; whitespace-only input is treated as empty and rejected.
- What happens with a password of exactly 8 characters? Rejected — the rule requires more than 8 characters (see Assumptions on boundary interpretation).
- What if confirm password differs only by letter case from the password? Rejected — comparison is exact and case-sensitive.
- What if the user taps Sign Up repeatedly very fast? Only one submission is allowed; subsequent taps are ignored while submission is in progress.
- What if the user presses Back mid-form? Standard back behavior returns to the previous step of the flow; no partial data is saved.
- What if the same verified email was already registered earlier? The existing account-service failure path applies — the error message is shown and the user remains on the screen.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The screen MUST display the header area, title "Complete Profile", subtitle "Step 2 of 2", a back control, and the form container per the approved desktop and mobile designs.
- **FR-002**: The screen MUST present these fields in order: Username, Email Address, Phone Number, Password, Confirm Password, and a Sign Up action.
- **FR-003**: The Email Address field MUST be auto-populated with the verified email supplied to the screen and MUST be strictly read-only: typing, pasting, and all other editing paths MUST leave the value unchanged.
- **FR-004**: The verified email MUST reach the screen through an injectable source (navigation parameter or provider abstraction), so that replacing the temporary source with the real email-verification flow later requires no change to the screen's interface, validation, or behavior.
- **FR-005**: Username MUST be required; leading/trailing spaces MUST be trimmed before validation and storage; an empty result MUST show "Username is required".
- **FR-006**: Phone Number MUST be required; an empty value MUST show "Phone number is required"; where the project already defines a phone format pattern, it MUST also be applied.
- **FR-007**: Password MUST be required and MUST satisfy all rules: more than 8 characters, at least one uppercase letter, and at least one special character; each violated rule MUST show its specific localized message ("Password must be at least 8 characters", "Password must contain an uppercase letter", "Password must contain a special character").
- **FR-008**: Confirm Password MUST be required ("Confirm Password is required") and MUST match the password exactly, case-sensitively ("Passwords do not match" otherwise).
- **FR-009**: Validation messages MUST appear at field level next to the offending field, and MUST come from the project's centralized string resources (new strings added there if absent); no user-facing text may be hardcoded inline.
- **FR-010**: The Sign Up action MUST trigger full validation first; when any check fails, NO registration request may start.
- **FR-011**: While a submission is in progress, the Sign Up action MUST show the project's standard loading indicator pattern, become disabled, and ignore further activations; it MUST be re-enabled if the attempt fails.
- **FR-012**: On successful submission, the system MUST store a user profile containing: user identifier, username (trimmed), verified email, phone number, role set to "user", and creation and last-update timestamps recorded per the project's existing timestamp convention.
- **FR-013**: On success, the system MUST navigate the user to the Sign In screen.
- **FR-014**: On any failure — account creation failure or profile-save failure — the system MUST keep the user on the User Details screen, show "Registration failed. Please try again.", show no success indication, and perform no navigation.
- **FR-015**: Profile creation and storage MUST go through the application's existing account infrastructure and patterns; no parallel or new persistence mechanism may be introduced.
- **FR-016**: All colors, typography, spacing, sizing, corner radii, shadows, and other visual values MUST come from the project's existing theme definitions; hardcoded visual values are prohibited; light and dark themes MUST both render correctly.
- **FR-017**: The screen MUST reuse existing shared building blocks (text input, password input, primary button, validation utilities, form and theme components) rather than duplicating them.
- **FR-018**: The implementation MUST be additive only: existing screens, authentication/navigation flows, shared components, theme structure, and string resources used elsewhere MUST remain unchanged, and all pre-existing tests MUST continue to pass.
- **FR-019**: The screen MUST be responsive, matching the approved desktop composition at desktop widths and the approved mobile composition at mobile widths, using the project's existing responsive conventions.
- **FR-020**: The screen MUST support accessibility: labeled controls, logical focus order, full keyboard operability, and a screen-reader announcement conveying that the email field is read-only together with its value.
- **FR-021**: Registration MUST NOT be submittable when no verified email is available to the screen.
- **FR-022**: New development MUST follow test-driven development: automated tests covering the scenarios in this specification are written first and observed to fail before implementation.

### Key Entities *(include if feature involves data)*

- **User Profile**: The record produced by successful registration. Attributes: unique user identifier, username (trimmed), email address (the verified one), phone number, role (always "user" for this screen), creation timestamp, and last-update timestamp. One profile corresponds to one registered person; the role attribute drives what the account may do elsewhere in the application.
- **Verified Email**: An input artifact inherited from the preceding email-verification step. It identifies the account being completed, is displayed but never editable within this screen, and is the linkage point that the future verification feature will supply directly.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of arrivals with a verified email see their email pre-filled on first render with zero user actions required.
- **SC-002**: 100% of attempts to alter the email field through typing, pasting, or any input path leave the value unchanged (zero successful edits).
- **SC-003**: A user with all information at hand can complete registration in under 2 minutes.
- **SC-004**: 100% of invalid submissions are blocked before any account operation occurs, and each failing field displays its specific message.
- **SC-005**: 100% of failures leave the user on the screen with visible guidance and a re-enabled retry action; zero silent failures and zero navigation-on-error occurrences.
- **SC-006**: 100% of successful registrations produce a complete profile record (username, verified email, phone number, role "user", both timestamps) with no missing attributes.
- **SC-007**: The screen visually matches both approved designs across mobile and desktop widths and renders correctly in both light and dark themes.
- **SC-008**: All newly added automated tests pass alongside the existing suite, with zero pre-existing tests broken.

## Assumptions

- **Password minimum-length boundary**: The stated rule "more than 8 characters" is enforced literally (minimum accepted length is 9 characters). The mandated display copy "Password must be at least 8 characters" is retained verbatim as specified for the length-violation message.
- **Phone format validation**: If the project already provides a phone-number validation utility/pattern, it is applied on top of the required non-empty check; otherwise non-empty is sufficient.
- **Back button**: Uses the platform-standard back behavior, returning to the previous step of the flow; defining a new custom destination is out of scope.
- **Role assignment**: Every registration from this screen creates a regular "user"; administrative or other roles are out of scope.
- **Timestamps**: Recorded using the project's existing timestamp convention at the moment of successful registration; `updatedAt` is initialized alongside `createdAt` unless existing conventions dictate otherwise.
- **Responsive breakpoint**: The switch between mobile and desktop compositions follows the project's existing responsive breakpoint convention.
- **No verified email**: Reaching this screen without a verified email is considered an upstream flow defect; this screen defensively blocks submission (FR-021) but does not build recovery UX for it.
- **Dependencies**: Requires access to the project's shared component library, theme system, centralized string resources, existing account/persistence services, and the established navigation mechanism. The future Email Verification feature will replace only the temporary verified-email source; no other integration work is expected.
