# Research: Set Up Splash Screen for User and Chef

**Feature**: [spec.md](./spec.md) | **Created**: 2026-08-22

## R1 — How long should a splash screen stay visible?

**Decision**: 2000 ms. Industry norm spans roughly 1.5–3 s (HungerBox-class canteen apps,
food delivery leaders). Two seconds reads as an intentional brand beat without testing
patience on every launch. Configurable in exactly one place (the component's constant)
if stakeholders tune it later.

## R2 — Splash appearance under Dark mode

**Decision**: Brand yellow stays identical in both modes. The light-dark card (004)
already maps `background` → brand yellow in both palettes, so the splash inherits the
constant-brand behavior for free by consuming `colors.background`. Stakeholders
re-confirmed the constant-brand option during clarification.

**Consequence**: Foreground ink must NOT use `textOnAccent` (it flips to white in dark
mode and would vanish against yellow). A new symmetric `onBrand` token mapped to the
existing single-source `textOnAccentInk` palette value keeps dark-on-yellow contrast in
both modes without duplicating any hex.

## R3 — Logo without binary assets

**Decision**: Hand-build a minimal food dome/cloche from plain React Native primitives:
a half-circle dome (`borderTopLeftRadius`/`borderTopRightRadius` at 50% of width), a
small knob centered above it, and a thin base bar beneath — all colored from the shared
ink token. Zero new dependencies (no react-native-svg), zero image files, fully
test-renderable with the existing jest-expo setup, scales losslessly because every value
comes from the theme's dimension scale.

**Alternatives rejected**:
- AI-generated PNG logo: model cannot produce image files; binaries resist review.
- react-native-svg mark: adds a native dependency for one static shape; overkill.
- Text-only wordmark: loses the visual anchor stakeholders asked for ("logo below… e
  canteen below tagline").

## R4 — Timed navigation mechanics

**Decision**: `useEffect` + `setTimeout(2000)` calling `router.replace('/sign-in')`
from `expo-router`'s `useRouter()`. Replace (not push) so back navigation can never
return to a finished splash. Cleanup via `clearTimeout` in the effect's teardown makes
early unmounts (tests, fast navigation) inert. Fake timers in Jest verify both the
2-second firing and the cancellation path deterministically.

## R5 — Where strings live after Greeting is deleted

**Decision**: Introduce app-level keys `app.name` ("E. Canteen") and `app.tagline`
("Your canteen simplified" — the line already present as `home.subtitle`) plus
`signIn.title` / `signIn.subtitle`. Remove the whole `home` section in the same commit
that deletes its only consumer, keeping `strings.json` free of dead entries per the
centralized-strings principle.

## R6 — Typography for the big wordmark

**Decision**: Add two named styles to the typography module rather than inline values:
`appTitle` (extrabold family, display size ~48, `onBrand` color) and `appTagline`
(medium family, body size, `onBrand` color). The theme's largest existing size is 32
(`xxl`) which undersells "make it big"; display sizing belongs to typography's single
source of truth, so screens never write font literals.
