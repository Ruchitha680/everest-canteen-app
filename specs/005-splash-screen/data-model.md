# Data Model: Set Up Splash Screen for User and Chef

**Feature**: [spec.md](./spec.md) | **Created**: 2026-08-22

## 1. Strings (`client/src/constants/strings.json`)

Single source for every user-facing sentence on splash and sign-in.

| Key (after change) | Value | Notes |
|---|---|---|
| `app.name` | `"E. Canteen"` | Wordmark text; replaces nothing previously centralized |
| `app.tagline` | `"Your canteen simplified"` | Relocated from `home.subtitle`; value unchanged |
| `signIn.title` | `"Sign In"` | Placeholder route heading |
| `signIn.subtitle` | `"User and Chef sign in is coming soon."` | Supporting line under the title |
| ~~`home.greeting`~~ | — | Removed with its only consumer (Greeting) |
| ~~`home.subtitle`~~ | — | Superseded by `app.tagline` |

Shape after the change:

```json
{
  "app": { "name": "E. Canteen", "tagline": "Your canteen simplified" },
  "signIn": { "title": "Sign In", "subtitle": "User and Chef sign in is coming soon." }
}
```

## 2. Color tokens (`client/src/theme/colors.ts`) — additive only

One new semantic token, defined symmetrically in both palettes from the existing
single-source palette value:

| Token | Light maps to | Dark maps to | Rationale |
|---|---|---|---|
| `onBrand` | `palette.textOnAccentInk` (#212121) | `palette.textOnAccentInk` (#212121) | Dark ink on brand yellow must not flip; `textOnAccent` already flips to white in dark mode and is unusable on the hero |

No raw hex is introduced — both entries point at the one existing palette constant.

## 3. Typography styles (`client/src/theme/typography.ts`) — additive only

| Style | Family | Size | Color | Used by |
|---|---|---|---|---|
| `textStyles.appTitle` | `fonts.extrabold` | 48 | `colors.onBrand` | "E. Canteen" wordmark |
| `textStyles.appTagline` | `fonts.medium` | 16 | `colors.onBrand` | Tagline line |

Both resolve through the existing `createTypography(colors)` factory, so they inherit
per-mode colors automatically even though their mapped value is identical.

## 4. Routes (`client/app/`)

| Route | File | Behavior |
|---|---|---|
| `/` (entry) | `index.tsx` | Renders `<SplashScreen />`; no own logic |
| `/sign-in` | `sign-in.tsx` | NEW: themed placeholder — surface background, centered `signIn.title` + `signIn.subtitle` |

Navigation contract: exactly one `router.replace('/sign-in')`, fired once at T+2000 ms,
cancelled on unmount.

## 5. Component: SplashScreen

```text
client/src/components/SplashScreen/
├── SplashScreen.tsx        # useTheme() + useRouter(); mark + wordmark + tagline; timer effect
├── SplashScreen.styles.ts  # createStyles(theme): container / markDome / markKnob / markBase / title / tagline
└── SplashScreen.test.tsx   # behavior tests (see quickstart)
```

Mark geometry (all values from theme scale or derived percentages):

| Part | Primitive | Shape |
|---|---|---|
| Dome | View | width 96, height 48, top corner radii = full → half-circle |
| Knob | View | 12×12 circle centered above dome |
| Base | View | width 120, height 4, rounded bar under dome |

All three colored with `theme.colors.onBrand`.

## 6. Deleted entities

| Path | Reason |
|---|---|
| `src/components/Greeting/Greeting.tsx` | Replaced by SplashScreen as launch experience |
| `src/components/Greeting/Greeting.styles.ts` | Consumer deleted |
| `src/components/Greeting/Greeting.test.tsx` | Assertions superseded by splash/theme tests |
| `strings.json → home.*` | Only consumer deleted; tagline relocated to `app.tagline` |

## 7. Invariants preserved

- Every hex exists exactly once inside `src/theme/` (constitution VIII).
- Both palettes keep identical token sets (004 parity test extended with `onBrand`).
- No user-facing sentence lives outside `strings.json`.
- Strict TypeScript; theme types flow unchanged into new code.
