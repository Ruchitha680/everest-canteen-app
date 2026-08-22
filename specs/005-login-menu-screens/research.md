# Research: Login Screen and Menu Screen

**Feature**: 005-login-menu-screens | **Date**: 2026-08-22

All NEEDS CLARIFICATION items from Technical Context: none were required — every
unknown below was resolved by inspecting the existing codebase (`client/app/`,
`client/src/theme/`, `client/src/constants/strings.json`, `client/package.json`,
`client/app.json`) against spec requirements FR-001…FR-025.

## R1: Navigation structure and how the role travels to the Menu screen

**Decision**: Two file-based routes — `app/index.tsx` (Login) and `app/menu.tsx`
(Menu). After successful static sign-in, Login navigates with
`router.replace({ pathname: '/menu', params: { role } })`. The Menu route reads
`useLocalSearchParams<{ role?: string }>`, narrows it through an `isRole()` type guard,
and renders `<MenuScreen role={role} />`. An absent/invalid param triggers
`router.replace('/')`.

**Rationale**: Expo Router is already the app's navigation system (`_layout.tsx` Stack)
and params are its idiomatic way to carry small navigation-scoped data — no new state
infrastructure, works identically on Android and Web deep links, and `replace` makes
Back from Menu return to the OS/home rather than re-submitting a login form.
Constitution III keeps both files thin (render feature component, parse one param).

**Alternatives considered**:
- Root-level Session/Auth Context provider — heavier infrastructure for exactly one
  value that lives only between two adjacent screens; violates XII (no unnecessary
  abstraction) for this scope.
- Module-level mutable variable — breaks on web refresh/deep link, untestable,
  anti-React.
- Async storage persistence of the session — explicitly out of scope (spec: nothing
  persists; SC-005 requires no credential traces).

## R2: Where the static sign-in logic lives and its shape

**Decision**: Pure logic in `client/src/features/auth/services/authService.ts`:

```ts
export type Role = 'user' | 'chef';                    // re-exported from types.ts
validateEmail(value: string): boolean                  // format-only check
determineRole(email: string): Role                     // case-insensitive domain rule
signIn(email: string, password: string): Promise<SignInResult>  // orchestrates + simulated latency
```

Validation of empty fields happens in the screen before calling `signIn`; `signIn`
returns `{ ok: true, role }` or `{ ok: false, error }` as a discriminated union — no
exceptions for control flow, fully synchronous-testable except the deliberate delay.

**Rationale**: Constitution IV places auth capability code inside `features/auth/`;
pure functions satisfy TDD (X) perfectly — the entire FR-010…FR-013 matrix (domain
suffix, casing, whitespace trimming, password non-empty) is testable without rendering
anything. No network call exists anywhere (FR-010), so "service" means local business
logic, matching the constitution's feature-services pattern without inventing an API
layer.

**Alternatives considered**:
- Logic inline in `LoginScreen.tsx` — untestable in isolation, mixes concerns,
  constitution XI/XII violations.
- Global `src/services/` placement — not shared across features; constitution V/IV
  says promote only when genuinely shared.

## R3: Email validity rule

**Decision**: Format-only check on the trimmed value:
`/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)` — at least one non-`@` character
before and after a single `@`, plus a dot-containing domain. This defines "validly
shaped email" used by FR-009/FR-011/FR-012.

**Rationale**: Spec Assumptions fix this as shape-checking only ("local@domain.tld",
no deliverability). The regex is the smallest rule that rejects the spec's negative
examples (`chaitanya@`, `hello world`) while accepting all positive examples including
any TLD length and inner dots.

**Alternatives considered**:
- HTML5-spec-grade email regex / RFC 5322 parser — massive overkill, harder to test,
  zero user-visible benefit here.
- Domain whitelist (e.g., must be everest.engineering or gmail…) — contradicts FR-012,
  which deliberately accepts *any* other valid email as chef.

## R4: Case-insensitive role detection mechanics

**Decision**: `const normalized = email.trim().toLowerCase();
normalized.endsWith('@everest.engineering') ? 'user' : 'chef'`.

**Rationale**: Single lowercase normalization handles every casing variant
(`USER@EVEREST.ENGINEERING`, `Chef@Example.COM`) with one operation; `.endsWith` on the
normalized string implements "email ends with @everest.engineering" literally per
FR-011. Covered exhaustively by authService tests before implementation (RED-first).

**Alternatives considered**: Regex match with `/i` flag — equivalent but less readable;
splitting host and comparing parts — more code, same outcome.

## R5: Loading state and double-submission guard

**Decision**: `signIn` resolves after a fixed ~500 ms simulated delay
(`await new Promise<void>((resolve) => setTimeout(resolve, 500))`). The screen guards
with an `isSubmitting` state set synchronously before awaiting and cleared in a
finally-style path; the Sign In button is disabled and shows a visible loading
indication (activity indicator text/state) while `isSubmitting` is true.

**Rationale**: Static auth would otherwise flip screens within one frame, making the
loading state required by FR-006 imperceptible and untestable. The state-flag guard
makes rapid double-taps provably single-submission (SC-007) and is trivially testable
by firing two presses before advancing fake timers.

**Alternatives considered**: Random latency — flaky tests; no delay — cannot satisfy
FR-006's "visibly communicates progress"; disabling via ref-mutation only — misses the
visible-state requirement.

## R6: Password show/hide control without adding dependencies

**Decision**: A text-based toggle rendered inside the password field row
(`Show` / `Hide` label switching with the input's `secureTextEntry`), implemented with
`Pressable`/`Text` and proper accessibility props (`accessibilityRole="button"`,
dynamic `accessibilityLabel`). No icon library is added.

**Rationale**: `@expo/vector-icons` is not installed (verified in node_modules and
package.json), and constitution XII/the brief prohibit unnecessary dependencies. A
clearly-labeled text control satisfies FR-005 (toggle without altering the entered
value — toggling only flips `secureTextEntry`) and remains accessible on both
platforms.

**Alternatives considered**: Installing @expo/vector-icons or react-native-vector-icons
— new dependency for one glyph, rejected per XII; emoji eye glyphs — inconsistent
across platforms, poor contrast in Dark mode.

## R7: Responsive strategy (header heights, form width, breakpoints)

**Decision**: One breakpoint constant (`MOBILE_MAX_WIDTH = 900`, component-local):
viewport width ≤ 900 → mobile presentation (header height 240, side padding
`spacing.lg` = 16, reduced heading sizes); > 900 → desktop presentation (header height
310, form centered with `FORM_MAX_WIDTH = 580`, larger headings). Dimensions come from
`useWindowDimensions()`. All values sit inside the spec's ranges (300–320 / 220–260 /
~580 / ~16 px). The Menu screen uses the same breakpoint to cap card list width (~580)
and center it on wide viewports.

**Rationale**: `useWindowDimensions` reacts live to rotation/window resize on both
platforms (works under jest-expo too). Header/form dimensions are *this feature's*
layout constants — the brief assigns them sensible design values rather than theme
tokens; existing `dimensions.headerHeight` (90) and `maxContentWidth` (1260) belong to
other layouts and are left untouched. `spacing.lg` (16) already equals the required
mobile padding, so it is reused per constitution VIII.

**Alternatives considered**: Platform.OS branching — wrong axis (tablet vs phone, not
Android vs web); adding react-native-responsive-screen or similar — new dependency,
rejected; media-query libraries — same rejection.

## R8: Keeping the form reachable while the keyboard is open (FR-024)

**Decision**: Wrap the login content in a `ScrollView`
(`keyboardShouldPersistTaps="handled"`); add `KeyboardAvoidingView` with
`behavior="padding"` on Web only. Android relies on Expo's default
`softwareKeyboardLayoutMode: 'resize'` (confirmed absent from `app.json`, so default
applies), which resizes the window so the ScrollView stays visible above the keyboard.

**Rationale**: Covers all four targets with minimal machinery: Android resize mode +
scrollable container; Web browsers also natively scroll focused inputs into view, with
KAV-padding smoothing the header compression. Landscape short-height edge case is
covered because the ScrollView scrolls regardless of keyboard state.

**Alternatives considered**: `android:windowSoftInputMode="adjustPan"` config change —
global blast radius for a local need; KAV on Android too — double-compensation glitches
with resize mode; ignoring web keyboard — fails FR-024 on web-mobile.

## R9: Mapping spec colors/fonts onto the existing token set (zero new tokens)

**Decision**: Spec's "Everest orange" → existing `theme.accent` (`palette.brandYellow`
#ECA508, identical in Light and Dark maps) for the header background, Sign In button,
role indicator accents, and card leading accents. Inputs → `theme.card` background +
`theme.cardBorder` border; labels/headings → `theme.heading`/`theme.text`;
secondary copy → `theme.textSecondary`; validation errors → `theme.error`; menu cards →
`theme.card` + `theme.cardBorder`; page backgrounds → `theme.surface` (Light
`#F7F7F7` gray / Dark `#1C1C1E`) behind white/dark cards — satisfying FR-020's light/
dark surface rules with stock tokens. Text on orange surfaces → `textOnAccent` (ink in
Light, white in Dark) except the header title which is always white per spec FR-001
(white-on-orange passes contrast in both modes). Fonts → existing Poppins families:
`fonts.extrabold` (app name, welcome heading), `fonts.semibold` (button, section
headings), `fonts.medium` (labels, subtitles, cards), `fonts.regular` (inputs).
Corner radii: inputs/button need 18 px (spec 16–20 / 18–20) while `radius.button` is
28 — add ONE additive token `radius.field = 18` to `theme/radius.ts` (existing keys
untouched).

**Rationale**: FR-019 forbids new palettes/typefaces; every color and font above is an
existing token consumed via `useTheme()`. The single additive radius token is layout
configuration (explicitly allowed by the brief: "for … border radius … use sensible
values"), avoids hard-coding 18 in three style files, and changes no existing consumer.
The dark-mode `textOnAccent` nuance keeps button labels readable in both themes
without introducing conditional literals.

**Alternatives considered**: Reusing `radius.button` (28) — visibly violates the
spec's explicit 16–20 px requirement; local literal `18` per component — duplication
prohibited by VIII once two components share it; extending palette with an "orange"
alias of brandYellow — pure duplication, rejected.

## R10: User-facing copy centralized in strings.json

**Decision**: Add `"auth"` and `"menu"` sections to
`client/src/constants/strings.json` holding every new user-visible string: header name,
welcome heading/subtitle, field labels/placeholders, show/hide labels, exact validation
messages (FR-007…FR-009 verbatim), Sign In label, loading label, menu welcome/heading/
role-label templates (role word interpolated at render time), and the six card titles.
Remove the superseded `"home"` section together with its only consumer (see R11).

**Rationale**: Constitution VII mandates centralization and single-sourcing; the exact
error strings are acceptance-critical, so they must exist in exactly one place.
Interpolating only the role word keeps dynamic values out of strings.json per the
constitution's rule against dynamic content there.

**Alternatives considered**: Inline literals — direct VII violation; template strings
with `{role}` placeholders parsed at runtime — over-engineered for one substitution;
keeping `home` strings — dead data after R11.

## R11: Fate of the Greeting scaffold and `app/index.tsx`

**Decision**: Replace `app/index.tsx`'s body with `<LoginScreen />` and delete the
Greeting triad (`Greeting.tsx/.styles.ts/.test.tsx`) plus the now-orphaned `home`
strings section. `_layout.tsx` needs **no edits** — Expo Router registers routes from
files automatically, and each new screen renders its own theme-appropriate
`expo-status-bar` StatusBar locally (login: light icons over the orange header in both
modes; menu: adaptive icons over light/dark background), leaving the root StatusBar
declaration untouched.

**Rationale**: The entry flow of the app genuinely changes in this feature — this is
related work, not unrelated refactoring. Leaving Greeting orphaned violates XII's
no-unused-code rule; keeping it mounted anywhere has no home in the spec. Per-screen
StatusBar keeps the root layout byte-stable and scopes appearance to the screens that
own it.

**Alternatives considered**: Keeping Greeting unused "until needed" — dead code;
mounting it on the Menu screen — invents unspecified UI; editing root StatusBar to
adaptive — touches shared layout when a local solution exists.

## R12: Testing approach per artifact

**Decision**: jest-expo client project with `react-test-renderer` (established repo
pattern). `authService.test.ts` — pure-function matrix: role detection (both domains ×
casings), trimming, invalid shapes, password emptiness incl. whitespace-only,
double-call idempotence of results, delay respects guard (fake timers). Component
tests render through `ThemeProvider colorScheme={...}` override: AuthField (label/
placeholder/error/toggle-mask cycle), LoginScreen (validation messages block
navigation; valid submit calls router mock with correct role; disabled button during
submission; password visibility toggle), MenuCard (renders title; press does not
navigate), MenuScreen (exact heading sets per role; Role line; card lists per role;
invalid-param fallback handled at route level). Router interactions mocked at the
`expo-router` boundary; strings asserted from `strings.json` imports so copy stays
single-sourced.

**Rationale**: Matches constitution X/XI (RED-first, behavior-focused, beside the
code) and the existing jest.config.js client project; ThemeProvider's `colorScheme`
prop exists precisely to make scheme-dependent rendering deterministically testable
(established by 004's tests).

**Alternatives considered**: React Native Testing Library — not installed; adding it
violates XII. E2E tooling — out of scope for this phase; quickstart.md covers manual
cross-platform verification instead.

## Consolidated open questions

None remaining — all decisions above are internally consistent with the constitution
and the approved spec.
