# Feature Specification: Implement Light and Dark Themes

**Feature Branch**: `feature/light-dark-theme`

**Created**: 2026-08-22

**Status**: Draft

**Input**: User description: "Implement Light and Dark themes for the application using
the common theme configuration. The application should use the device/system theme. The
same theme must apply across the application, including both User and Chef screens.
Application displays Light theme when the device is in Light mode; Dark theme when in
Dark mode. Screens and reusable components follow the selected theme. Colors and text are
readable in both themes. No separate hardcoded colors on individual screens."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - App follows the device appearance (Priority: P1)

A user with their phone set to Light mode opens the app and sees the light look. They
switch the phone to Dark mode and the app presents its dark look. No restart, no setting
to find inside the app — it simply matches the device.

**Why this priority**: Matching the system setting is the core promise of this card;
without it nothing else matters.

**Independent Test**: Can be fully tested by toggling the device (or browser) appearance
between Light and Dark and observing the app switch between two clearly different, both
readable presentations.

**Acceptance Scenarios**:

1. **Given** the device is in Light mode, **When** any screen renders, **Then** every
   surface, card, text, border, and status color uses the light presentation.
2. **Given** the device is in Dark mode, **When** any screen renders, **Then** every
   color role uses the dark presentation.
3. **Given** the app is open, **When** the device appearance changes, **Then** visible
   colors update to match without restarting the app.

---

### User Story 2 - One shared theme for every screen and component (Priority: P1)

A developer building a new screen — on either the User side or the Chef side — writes no
appearance-mode logic at all. They ask the shared theme for the current colors and get
whatever the device chose. Reusable components behave identically everywhere they are
dropped.

**Why this priority**: Reuse is what keeps fifty future screens consistent; per-screen
branching would rot immediately.

**Independent Test**: Can be tested by rendering a component that consumes the shared
resolved theme under each device setting and confirming it adopts that setting with zero
mode-specific code written in the component.

**Acceptance Scenarios**:

1. **Given** any current or future screen, **When** it requests the active theme,
   **Then** it receives one resolved configuration matching the device setting.
2. **Given** a reusable component used on both User and Chef screens, **When** rendered
   anywhere, **Then** it follows the same single resolved theme — no side-specific copies.
3. **Given** the codebase, **When** searched for screens branching on the appearance
   setting themselves, **Then** none exist; resolution happens in exactly one place.

---

### User Story 3 - Brand hero constant, on-accent text adaptive, everything readable (Priority: P2)

The welcome screen keeps the signature yellow background in BOTH modes — brand identity
never flips. Its greeting/subtitle text, however, adapts to the active mode via the
`textOnAccent` token: dark ink in Light, white in Dark, so the theme is visibly working
on the very first screen while the brand surface stays untouched. Every other role —
surfaces, cards, body text, borders, status colors — flips to values chosen so text
stays readable against them in whichever mode is active.

**Why this priority**: The yellow hero is the app's identity; a first screen that loses
it (or shows unreadable text on it) would be rejected at review.

**Independent Test**: Can be tested by toggling modes and observing that the welcome
background stays `#ECA508` while its text changes color, and by inspecting that each
color role has a defined, distinctly darker-or-lighter counterpart appropriate to its
mode.

**Acceptance Scenarios**:

1. **Given** the welcome screen, **When** viewed in Light vs Dark mode, **Then** the
   background remains the identical brand yellow while the heading/subtitle colors
   differ (dark ink vs white).
2. **Given** Dark mode, **When** body or heading text is shown on a surface, **Then**
   light-on-dark pairings are used rather than the light-mode grays.
3. **Given** Light mode, **When** the same roles render, **Then** the established light
   values remain unchanged from today.

---

### User Story 4 - No hardcoded colors; quality gates stay green (Priority: P2)

No screen ever writes a raw color code. Raw values still live exactly once inside the
theme folder, now covering both modes. Type check, lint, format checks, and tests all
pass when the work lands.

**Why this priority**: Extends the trust built by the previous theme card into two modes;
gates protect it forever after.

**Independent Test**: Can be tested by searching outside the theme folder for color
literals (expect zero) and running the full quality suite (expect green).

**Acceptance Scenarios**:

1. **Given** all client code outside the theme folder, **When** searched for raw hex
   color codes, **Then** none are found.
2. **Given** both palettes, **When** compared, **Then** they expose the same token names
   so swapping modes never breaks a consumer.
3. **Given** repository root, **When** type check, lint, format check, and tests run,
   **Then** all exit successfully.

### Edge Cases

- What if the platform cannot report an appearance preference (e.g., a web browser with
  no setting)? The app falls back to Light.
- What happens when a developer adds a new color token but forgets the dark value?
  Parity between the palettes is enforced automatically, so the omission fails loudly
  instead of shipping a broken dark screen.
- What if a component is rendered without the provider present? Development fails fast
  with a clear error explaining the missing wrapper, not a silent wrong-color bug.
- What about status/success/danger colors? Each has explicit values in both modes so
  semantic meaning survives the inversion.

## Clarifications

### Session 2026-08-22

- **Q1: How does the dark palette treat the brand yellow?** → **A: Kept.** The yellow
  hero/background/accent stays #ECA508 in both modes per stakeholder decision; only other
  roles invert.
- **Q2: How do non-hero tokens behave in dark mode?** → **A: Inverted dark surfaces.**
  Surfaces/cards become dark grays, text flips to light grays/white, borders deepen,
  status greens/reds adjusted for contrast.
- **Q3: Can users override the theme inside the app?** → **A: No — system-only.** The app
  strictly follows the device setting; no in-app toggle or persistence in this card.
- **Q4: Do User/Chef screens need scaffolding now?** → **A: No.** Theming applies at the
  root so both sides inherit automatically whenever those screens are built.
- **Q5: Should the welcome screen stay yellow in dark mode?** → **A: Yes — revised.**
  An interim change made the screen fully mode-aware (gray/dark surfaces), which
  stakeholders rejected as a loss of brand identity. Final decision: the yellow hero is
  constant across modes.
- **Q6: How does text stay readable on that fixed yellow?** → **A: `textOnAccent`
  adapts.** The token flips per mode — dark ink (`#212121`) in Light, white in Dark —
  so the theme switch stays visible on the welcome screen through its text, and any
  future yellow surface (buttons, headers) reuses the same rule.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST present the Light theme when the device reports Light mode.
- **FR-002**: The app MUST present the Dark theme when the device reports Dark mode.
- **FR-003**: Theme resolution MUST update live while the app runs when the device
  appearance changes.
- **FR-004**: All screens and components MUST obtain the active theme through ONE shared
  mechanism provided once at the app root; individual screens MUST NOT resolve or branch
  on the appearance setting themselves.
- **FR-005**: Brand hero tokens — yellow background (#ECA508) and white primary text —
  MUST be identical in both palettes.
- **FR-006**: Both palettes MUST expose the exact same set of named color tokens; a token
  present in one MUST exist in the other.
- **FR-007**: Every raw color value MUST continue to be written exactly once inside the
  client theme folder (both palettes reference these single-source values).
- **FR-008**: Non-hero dark values MUST invert toward dark surfaces with light text such
  that text remains readable against its background in each mode.
- **FR-009**: Client code outside the theme folder MUST contain zero hardcoded color
  literals or appearance-conditioned styling.
- **FR-010**: Platform configuration MUST permit the device appearance to reach the app
  (Android otherwise defaults to light-only).
- **FR-011**: Existing reusable components MUST adopt the resolved theme through context
  consumption without changing their public props.
- **FR-012**: This card MUST NOT add a manual in-app theme toggle or persistence layer.
- **FR-013**: Where the theming contract intentionally replaces previous static imports,
  affected components/tests MUST be updated deliberately and the full suite MUST pass.
- **FR-014**: Work MUST land on a feature branch created from `feature/application-theme`,
  committed incrementally with messages starting with a capital letter in simple present
  tense.

### Key Entities *(include if feature involves data)*

- **Appearance mode**: the device-reported setting — Light or Dark (unknown/unreported
  falls back to Light).
- **Resolved theme**: one object handed to consumers combining the palette-selected
  semantic colors with the mode-neutral groups (fonts, text styles, spacing, radii,
  dimensions, shadow).
- **Color palettes**: the existing single-source raw palette plus two same-shaped maps —
  light and dark — of purpose-named entries pointing into it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Toggling device appearance changes every themed color on screen within one
  interaction, with no app restart.
- **SC-002**: Searching client code outside the theme folder returns zero color literals.
- **SC-003**: The two palettes have a 100% name-for-name token parity, verified by test.
- **SC-004**: A newly written screen consuming the shared theme renders correctly under
  both modes containing zero mode-specific logic of its own.
- **SC-005**: 100% of quality gates (type check, lint, format checks, unit tests) pass on
  the feature branch.
- **SC-006**: Hero presentation (yellow + white Poppins) is byte-identical across modes.

## Assumptions

- When the platform reports no preference (some web browsers, test environments), the
  app resolves Light.
- Status bar icon style stays white because the dominant hero background remains yellow
  in both modes.
- No new third-party libraries; the solution uses only what React Native/Expo already
  provide.
- Exact dark hex choices follow the mapping table in the technical plan's data model;
  stakeholders approved "inverted dark surfaces" as the direction.
