# Feature Specification: Set Up Application Theme

**Feature Branch**: `feature/application-theme`

**Created**: 2026-08-22

**Status**: Draft

**Input**: User description: "Set up the common design values that will be used throughout the Everest Canteen application. All common design values available from one place. Colors and fonts never hardcoded in screens. User and Chef screens share the same theme configuration. Theme ready before feature screen development starts."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One home for every design value (Priority: P1)

A developer building any screen opens one theme folder and finds every color, font,
text style, size, spacing, corner radius, common dimension, and shadow value the app
uses. They import everything from a single theme object instead of remembering numbers
by heart.

**Why this priority**: Every screen in EPIC 3–8 depends on these values existing first.
Without one trusted source, each screen invents its own numbers and the app looks broken
and inconsistent.

**Independent Test**: Can be fully tested by opening the theme folder, confirming all
value groups are present, and importing the combined theme object from a fresh screen.

**Acceptance Scenarios**:

1. **Given** the theme folder, **When** a developer looks for a design value (a color, a
   spacing step, a text style), **Then** they find it there without searching the whole
   codebase.
2. **Given** a new or existing screen, **When** it needs a design value, **Then** it gets
   it through one theme import.
3. **Given** the whole codebase, **When** searched for raw color codes or font names,
   **Then** none appear outside the theme folder.

---

### User Story 2 - No repeated or hardcoded values in screens (Priority: P1)

A component style never writes `#ECA508` or `"Poppins..."` directly. Every raw value is
written down exactly once in the theme, and screens refer to it by name. If the brand
color changes tomorrow, one edit updates the entire app.

**Why this priority**: This is what makes the theme trustworthy. One duplicated hex code
is enough to cause an inconsistency bug later.

**Independent Test**: Can be tested by searching the codebase outside the theme folder
for color literals and font names, expecting zero results, and by changing one palette
value and observing the change everywhere it is used.

**Acceptance Scenarios**:

1. **Given** all component styles, **When** inspected, **Then** colors and fonts come
   from named theme values, not literal codes.
2. **Given** the theme palette, **When** any single value changes, **Then** every place
   using that name reflects the change with no other edits.

---

### User Story 3 - Same theme for User and Chef sides (Priority: P2)

Both sides of the app — what the canteen user sees and what the chef sees — pull design
values from the same theme configuration. There is no separate "chef theme" and no
copied second copy of the values.

**Why this priority**: Keeps the two roles visually consistent and prevents drift, but
it builds on Stories 1–2 being in place first.

**Independent Test**: Can be tested by confirming a User screen and a Chef screen both
resolve their styles from the same imported theme object.

**Acceptance Scenarios**:

1. **Given** a User screen and a Chef screen side by side, **When** both use the same
   semantic token (for example the accent color), **Then** they render identically.
2. **Given** the repository, **When** searched for a second copy of theme values, **Then**
   none exists.

---

### User Story 4 - Existing branding untouched and quality gates green (Priority: P2)

The welcome screen keeps its yellow background and white Poppins text. Nothing that
already works breaks. Type checking, linting, and tests all still pass after the theme
work lands.

**Why this priority**: Protects shipped work while new structure is added underneath it;
required before merge.

**Independent Test**: Can be tested by running the existing test suite and quality
commands and confirming zero failures with no edits to existing components or tests.

**Acceptance Scenarios**:

1. **Given** the existing Greeting component and its tests, **When** the theme work is
   applied, **Then** the component and its tests pass without modification.
2. **Given** the repository root, **When** type check, lint, format check, and tests run,
   **Then** every command exits successfully.

### Edge Cases

- What happens when a screen needs a value the theme does not have yet? The developer
  adds the token to the theme first, then uses it — never a local magic number.
- What happens when the wrong color was picked for a screen? Because usage decisions
  belong to each screen and all values live in one place, swapping to another named
  token is a one-line change.
- What happens when dark mode arrives later? The structure leaves room for an alternate
  set of colors without rewriting any screen; this task does not add dark values itself.
- What happens when a font weight is referenced that was never loaded? The theme only
  exposes weights the app actually loads at startup, so this cannot happen silently.

## Clarifications

### Session 2026-08-22

- **Q1: Which font family does the app standardize on?** → **A: Poppins only.** Earlier
  drafts naming other families were dropped: one is not installed, the other does not
  render on Android. Poppins with five weights is already in place.
- **Q2: Should design values live in JSON files or TypeScript modules?** → **A: TypeScript
  theme modules.** Industry-standard for this stack; gives autocomplete and catches typos
  at build time. The original card wording ("keep values in JSON") was updated to match.
- **Q3: Is the main background yellow or light gray?** → **A: Both exist as named tokens;
  no global rule is frozen by this card.** Brand yellow serves brand-forward surfaces,
  light gray serves quieter/action surfaces, but each future screen picks what fits its
  design mockup, and switching later is a one-line change.
- **Q4: Where do common UI strings live?** → **A: In the existing centralized strings
  file only.** Text never moves into the theme.
- **Q5: Any shadow behavior requirement?** → **A: Shadows must actually render on both
  supported platforms**, including the Android depth mechanism, not just the iOS/web
  style properties.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: All shared design values — colors, font families, font sizes, font weights,
  named text styles, spacing, border radii, common dimensions, and shadows — MUST be
  defined in one place under the client theme folder.
- **FR-002**: Every raw value (each color code, each number) MUST be written exactly once;
  meaningful names must reference the underlying values rather than repeat them.
- **FR-003**: Brand yellow (#ECA508) and light gray (#F7F7F7) MUST both exist as clearly
  named tokens; which color a given screen uses is decided per screen during feature work.
- **FR-004**: The app MUST use Poppins as its only font family, exposed by exact loadable
  name per weight (Regular, Medium, SemiBold, Bold, ExtraBold).
- **FR-005**: Every font weight the theme exposes MUST be loaded at app startup before any
  screen renders.
- **FR-006**: Ready-made named text styles (greeting, subtitle, navigation, section
  heading, item title, description, price, category tab, category heading) MUST exist and
  MUST take their colors and fonts from other theme values, never from inline literals.
- **FR-007**: A spacing scale from extra-small to extra-extra-large MUST exist for all
  padding and margin needs.
- **FR-008**: Corner radius values for card, button, category chip, and status pill MUST
  exist as named tokens.
- **FR-009**: Common layout dimensions (header height, avatar size, category height,
  horizontal paddings, maximum content width) MUST exist as named tokens.
- **FR-010**: Shadow values MUST be expressed so shadows render on BOTH supported
  platforms (the web/iOS-style shadow properties AND the Android equivalent).
- **FR-011**: All theme groups MUST be reachable through ONE combined theme object that
  screens import.
- **FR-012**: User-facing text MUST stay centralized in the existing strings file; text
  MUST NOT be stored inside the theme.
- **FR-013**: Screens and components MUST NOT contain hardcoded colors or fonts.
- **FR-014**: Existing branding and behavior MUST remain unchanged; current components and
  tests MUST pass without modification.
- **FR-015**: The work MUST happen on a feature branch created from the development branch,
  committed incrementally with messages starting with a capital letter in simple present
  tense.
- **FR-016**: Folder-import shortcut files (barrels) MUST NOT be introduced; the single
  combined theme module satisfies the one-place rule instead.

### Key Entities *(include if feature involves data)*

- **Color palette**: the small set of raw brand and neutral colors, written once.
- **Semantic colors**: purpose-named entries (background, surface, card, accent, heading,
  text, muted, borders, success/green family, delete/red family, disabled, error…) that
  point at palette values.
- **Fonts**: the five loadable Poppins weight names.
- **Text styles**: ready-made combinations of font + size + weight + color for recurring
  text roles.
- **Spacing scale**: six steps from tiny to huge.
- **Radii / Dimensions / Shadow**: numeric tokens controlling roundness, sizes, and depth.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Restyling any screen that consumes the theme requires editing ONLY files in
  the theme folder — zero screen-level edits.
- **SC-002**: Searching the client outside the theme folder finds zero color literals and
  zero font-family names.
- **SC-003**: Adding one new brand color takes exactly one added line in one file.
- **SC-004**: 100% of existing tests, plus type check, lint, and format checks, pass on
  the feature branch.
- **SC-005**: Both a User-side and a Chef-side screen can render from the same imported
  theme with no duplicated configuration anywhere in the repository.

## Assumptions

- Poppins is already installed including all five weights; installing new fonts is out of
  scope.
- Light/dark mode comes as a separate later story; this work only prepares the structure
  so a second color set can slot in cleanly.
- Exact placement of yellow vs gray across future screens follows design mockups during
  EPIC 3–8; this card deliberately does not freeze those decisions.
- No new third-party libraries are introduced; this is pure configuration of existing
  tooling.
