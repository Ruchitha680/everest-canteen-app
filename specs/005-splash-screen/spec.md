# Feature Specification: Set Up Splash Screen for User and Chef

**Feature Branch**: `feature/splash-screen`

**Created**: 2026-08-22

**Status**: Draft

**Input**: User description: "Set up a splash screen shown to both the User and the Chef
on app launch. The screen shows the brand on the yellow background: a simple logo mark
on top, the big E. Canteen name below it, and the tagline 'Your canteen simplified'
below that. After about 2 seconds it moves to a placeholder Sign In screen (EPIC 3 will
fill in real authentication). The splash must support light and dark theme using the
shared theme, and every string and style value must come from the defined reusable
files — nothing hardcoded."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A branded first impression (Priority: P1)

A person opens Everest Canteen — whether they will end up as a customer or as a chef.
The very first thing they see is the brand moment: the signature yellow fills the
screen, a simple food-dome mark sits above the large "E. Canteen" wordmark with the tagline
"Your canteen simplified" underneath. It looks intentional, not like a default template.

**Why this priority**: This is the card's whole purpose — the app currently opens onto a
temporary greeting widget instead of a brand screen.

**Independent Test**: Launch the app and observe the first screen: yellow background,
mark above name above tagline, all centered and readable.

**Acceptance Scenarios**:

1. **Given** a cold app launch, **When** the first route renders, **Then** it shows the
   full-screen branded splash: food-dome mark, then "E. Canteen" in a large display
   size, then the tagline.
2. **Given** the rendered splash, **When** its layout is inspected, **Then** the three
   elements are vertically stacked in that exact order, centered horizontally.
3. **Given** any user-facing text on the splash, **When** searched for in the codebase,
   **Then** it is read from the centralized strings file, never written inline.

---

### User Story 2 - Automatic handoff to Sign In (Priority: P1)

After roughly two seconds the splash hands off by itself: the app lands on a simple,
themed Sign In placeholder screen. Nothing to tap, nothing to wait through beyond the
brand beat; real login arrives later with EPIC 3.

**Why this priority**: A splash without a destination is a dead end; this story makes
the launch flow complete end-to-end.

**Independent Test**: Launch the app, wait two seconds without touching anything, and
observe arrival at the Sign In placeholder.

**Acceptance Scenarios**:

1. **Given** the splash has been visible for 2 seconds, **When** the timer completes,
   **Then** the app navigates to the `/sign-in` route replacing the splash in history.
2. **Given** the Sign In placeholder, **When** it renders, **Then** it shows a title and
   supporting line from the centralized strings file using the shared theme's colors and
   type styles.
3. **Given** the user pressed back on the Sign In placeholder, **When** they go back,
   **Then** they do not land on the finished splash again (replace semantics).

---

### User Story 3 - Constant yellow stage, themed ink, official assets (Priority: P2)

In Light or Dark mode the splash keeps the same Figma-matched yellow stage; only the
content ink follows the theme — dark charcoal in Light mode, white in Dark mode. The
official transparent logo floats on the yellow without a tile, the app icon carries
the golden-on-black artwork, and both ship from files committed once in the repo.

**Why this priority**: Stakeholders reviewed the screen live and settled the pairing:
constant brand background with theme-aware ink for maximum readability in each mode.

**Independent Test**: Render the splash under each appearance setting and verify an
identical background color across runs while wordmark/tagline ink flips between dark
charcoal and white, then compare packaged icons against the committed assets.

**Acceptance Scenarios**:

1. **Given** Light mode versus Dark mode, **When** the splash renders in each, **Then**
   backgrounds are byte-identical and content ink differs by design (dark charcoal vs.
   white).
2. **Given** the rendered splash, **When** inspected, **Then** the logo image displays
   without any opaque tile box around it.
3. **Given** the repository, **When** the app icon, web favicon, and splash logo are
   compared against their source assets, **Then** they match the committed files.

---

### User Story 4 - Reused files only; quality gates stay green (Priority: P2)

Every visible value comes from the defined files: strings from `strings.json`, colors
and type styles from the theme modules consumed via `useTheme()`. The temporary greeting
widget and its strings are removed so no dead branding lingers. Type check, lint,
format checks, and tests all pass when the work lands.

**Why this priority**: Extends the constitution built over the previous cards — single
sources of truth, no duplication — into the new screen, and retires the placeholder it
replaces.

**Independent Test**: Search client code outside the theme folder for color literals
and outside `strings.json` for user-facing text (expect zero of each), confirm the
greeting component no longer exists, run the quality suite (expect green).

**Acceptance Scenarios**:

1. **Given** all client code outside `src/theme/`, **When** searched for raw hex color
   codes or Poppins font-family literals, **Then** none are found.
2. **Given** the repository, **When** the old greeting component folder is looked for,
   **Then** it no longer exists and no import references it.
3. **Given** repository root, **When** type check, lint, format check, and client/server
   tests run, **Then** all exit successfully.

### Edge Cases

- What if the splash unmounts before the 2 seconds finish (fast navigation, test
  teardown)? Its timer is cancelled during cleanup and no navigation fires afterwards —
  no crash, no stray transition.
- What if someone presses back while the splash is up? The splash is the entry route;
  replace-based navigation means the flow can never return to a finished splash later.
- What if the component tree renders the splash without the theme provider? Development
  fails fast with the provider's existing clear error rather than silently wrong colors.
- What if fonts are still loading at launch? The root layout already waits for fonts
  before rendering anything, so the splash always appears fully styled.
- What if the timer elapses while the app is backgrounded? Navigation still occurs on
  return; refining background-timer behavior is deferred to EPIC 3's session handling.

## Clarifications

### Session 2026-08-22

- **Q1: How long should the splash show?** → **A: 2 seconds.** Industry norm sits
  between 1.5–3 s; 2 s reads as deliberate without delaying entry.
- **Q2: What does the splash look like in Dark mode?** → **A: Yellow in both modes.**
  Stakeholders chose the constant-brand option: the yellow hero never flips; only the
  ink drawn on it is theme-managed.
- **Q3: Where does the logo come from?** → **A: Hand-built mark, zero image assets.**
  A simple food dome/cloche constructed from plain React Native primitives (no SVG
  dependency, no binary file), colored from the same ink token as the text.
- **Q4: Which tagline text is used?** → **A: "Your canteen simplified".** Already the
  app's line in the centralized strings file; relocated to an app-level key since the
  greeting screen it belonged to is being removed.
- **Q5: What replaces the current welcome/greeting widget?** → **A: Deletion.** The
  splash becomes the launch experience; the greeting component trio (component, styles,
  tests) and its now-unused string entries are removed.
- **Q6: Where does the splash lead?** → **A: Placeholder Sign In.** A themed `/sign-in`
  route with a title and supporting line; EPIC 3 replaces its contents with real
  authentication.
- **Q7: Which branch does work start from?** → **A: Fresh `dev`.** Created after the
  light-dark-theme merge (PR #5) landed, so the splash consumes the scheme-aware theme
  directly.

### Session 2026-08-22 (logo asset & theme flip)

- **Q8: What replaces the hand-drawn dome mark?** → **A: The official brand logo
  image.** A neon-style "E Canteen" artwork (solid black background, kept intentionally
  as a bold tile) committed once under `client/assets/images/`; the same file yields a
  square 1024×1024 app icon and the web favicon.
- **Q9: How does the splash behave in Dark mode?** → **A: Constant yellow stage, themed
  ink.** After two live reviews, stakeholders settled the pairing: the same
  Figma-matched yellow background fills the screen in BOTH modes, while wordmark and
  tagline ink flips — dark charcoal in Light mode, white in Dark mode. Dedicated
  splash tokens keep this rule explicit and symmetric across palettes.
- **Q10: What does the native launch screen show before JavaScript loads?** → **A: Logo
  on brand yellow.** The Expo splash configuration points at the logo image over the
  brand-yellow background.
- **Q11: Does the layout change with the real image?** → **A: No.** Order stays logo on
  top, then the big wordmark, then the tagline.

### Session 2026-08-22 (final assets & palette)

- **Q12: Which artwork ships where?** → **A: Two committed sources.** The transparent
  square golden `app_icon.png` artwork is the splash logo; the golden-on-black square
  artwork becomes the 1024×1024 app icon and the web favicon.
- **Q13: Which yellow is THE brand yellow?** → **A: `#E3A73B`.** Sampled directly from
  the stakeholder's Figma design; it replaces `#ECA508` as the single-source
  `brandYellow` palette value used everywhere (splash, accents, native splash).
- **Q14: How is delivery gated?** → **A: Live approval first.** No commits land until
  the stakeholder reviews the running web preview and approves the UI.
- **Q15: Does splash content ink follow the theme?** → **A: Yes.** Stakeholders chose a
  themed ink over constant charcoal: dark charcoal in Light mode, white in Dark mode,
  always over the same yellow stage.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST render the branded splash as the first route on launch.
- **FR-002**: The splash MUST present, top to bottom in order: the official brand logo
  image, the "E. Canteen" wordmark in a dedicated large display style, then the tagline
  — all centered horizontally on a full-screen container.
- **FR-003**: The splash background MUST use a dedicated `splashBackground` token that
  resolves to the identical brand yellow in both palettes.
- **FR-004**: The splash wordmark and tagline MUST use a dedicated `onSplash` ink token,
  mapped from single-source palette values — dark charcoal in Light mode, white in Dark
  mode; both palettes MUST define it symmetrically.
- **FR-005**: After 2000 ms on the splash, the app MUST navigate to `/sign-in` using a
  replace-style navigation so the splash leaves the history stack.
- **FR-006**: The splash MUST cancel its pending navigation timer on unmount.
- **FR-007**: The `/sign-in` route MUST exist and render a themed placeholder (title +
  supporting line) using only shared theme tokens and centralized strings.
- **FR-008**: Every user-facing string on splash and sign-in MUST be stored once in
  `client/src/constants/strings.json`; the retired greeting keys MUST be removed in the
  same change that removes the greeting component.
- **FR-009**: The display wordmark and tagline styles MUST live as named text styles in
  the typography module (single source); client components MUST NOT write font family,
  size, or color literals.
- **FR-010**: The splash MUST display the committed brand logo image via an `Image`
  asset (no drawn replacement, no new runtime dependencies); the same artwork MUST
  provide the square app icon and the web favicon, each derived once at build time.
- **FR-011**: The native launch configuration MUST present the logo over the brand
  yellow background while the application loads.
- **FR-012**: The greeting component directory MUST be deleted along with its test, and
  no module may reference it afterwards.
- **FR-013**: Work MUST land on `feature/splash-screen` branched from updated `dev`,
  committed incrementally with messages starting with a capital letter in simple present
  tense.

### Key Entities *(include if feature involves data)*

- **Splash sequence**: the timed launch state — branded presentation, then automatic
  replace to sign-in; owns exactly one pending timer at a time.
- **Splash color tokens**: two semantic colors defined symmetrically in both palettes —
  `splashBackground` (brand yellow vs dark surface) and `onSplash` (dark ink vs
  near-white) so the screen flips cleanly per mode.
- **Brand logo asset**: one committed artwork file under `client/assets/images/`
  providing the splash image, the square 1024×1024 app icon, and the web favicon.
- **App identity strings**: `app.name` and `app.tagline` plus `signIn.title` /
  `signIn.subtitle` entries in the centralized strings file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On launch, the branded splash (logo + wordmark + tagline) renders as the
  first thing users see, fully styled.
- **SC-002**: With no interaction, the app shows `/sign-in` exactly 2000 ms after the
  splash mounts.
- **SC-003**: Unmounting the splash before 2000 ms results in zero navigation calls.
- **SC-004**: Searching client code outside `src/theme/` returns zero hex literals and
  zero Poppins literals.
- **SC-005**: Searching client code outside `constants/strings.json` returns zero
  hard-coded user-facing sentences for splash/sign-in.
- **SC-006**: The splash keeps an identical yellow background across Light and Dark
  modes while its ink flips by theme (verified by test), and 100% of quality gates pass
  on the feature branch.

## Assumptions

- The existing root layout continues to gate rendering on font loading, so the splash
  never flashes unstyled text.
- The status bar stays as configured at root (white icons read fine on the yellow hero).
- No animation is required on the splash in this card; a plain timed presentation is
  acceptable and animations can layer on later.
- EPIC 3 owns real authentication; `/sign-in` content here is deliberately minimal.
