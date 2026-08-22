# Data Model: Implement Light and Dark Themes

**Feature**: 004-light-dark-theme | **Date**: 2026-08-22

## 1. Types

```ts
type ColorSchemeName = 'light' | 'dark' | null | undefined;   // from react-native

interface Theme {
  palette: Record<string, `#${string}`>; // raw values, written once
  colors: ColorTokenMap;                 // ACTIVE mode's semantic map (see §3)
  fonts: FontWeights;                    // five Poppins loadable names
  typography: Typography;                // family + size + textStyles(colors)
  spacing: SpacingScale;
  radius: RadiusTokens;
  dimensions: DimensionTokens;
  shadow: ShadowTokens;
}

function getTheme(scheme: ColorSchemeName): Theme;
function useTheme(): Theme;              // throws outside provider
```

## 2. Invariants (enforced by tests)

- **I1 Hex-once**: every raw hex appears exactly once in `palette`; both maps reference it.
- **I2 Parity**: `Object.keys(lightColors)` ≡ `Object.keys(darkColors)` (`ColorToken`).
- **I3 Hero invariants** identical across modes: `background`, `textPrimary`, `accent`,
  `price`, `activeTab`.
- **I4 Fallback**: scheme ≠ `'dark'` ⇒ light map.
- **I5 Sourcing**: `typography.textStyles` colors ∈ active map's values.
- **I6 On-accent adaptivity**: `textOnAccent` flips per mode — ink on yellow in Light,
  white on yellow in Dark (readability on the shared brand surface).

## 3. Semantic token mapping

Legend: `=` same raw value both modes; `→` dark value differs.

| Token | Light (current) | Dark |
|---|---|---|
| background | brandYellow `=` | brandYellow |
| textPrimary | white `=` | white |
| accent / price / activeTab | brandYellow `=` | brandYellow |
| textOnAccent | textOnAccentInk `#212121` *(new)* → | white |
| surface | grayBackground → | darkSurface `#1C1C1E` *(new)* |
| card | white → | darkCard `#2A2A2C` *(new)* |
| accentSoft | softCream → | darkAccentSoft `#3B3223` *(new, warm tint)* |
| heading | headingGray → | darkHeading `#F5F5F5` *(new)* |
| text | textGray → | darkText `#E6E6E6` *(new)* |
| textSecondary | textSecondaryGray → | darkTextSecondary `#ABABAB` *(new)* |
| muted / navMuted / inactiveTab | mutedGray → | darkMuted `#8A8A8A` *(new)* |
| border, cardBorder, inactiveCategoryBorder, tabBorder, actionBorder | borderCream → | darkBorder `#333333` *(new)* |
| actionBg | grayBackground → | darkActionBg `#242426` *(new)* |
| green, greenBorder | greenDark → | darkGreen `#34D399` *(new)* |
| lightGreen | greenLight → | darkGreenBg `#14332A` *(new)* |
| greenText | greenText `=` | greenText (already bright) |
| delete | redDelete `=` | redDelete (readable on dark) |
| deleteBorder | redBorder → | redDelete reference (deepened) |
| lightDelete | redLight → | darkRedBg `#3A2220` *(new)* |
| disabled | disabledGray → | darkDisabled `#5A5A5A` *(new)* |
| error | errorRed `=` | errorRed |

New raw hexes added to `palette` exactly once: 13 entries marked *(new)* plus none for
rows reusing existing palette entries.

## 4. Module contracts

### colors.ts (rewritten)
Exports: `palette`, `lightColors`, `darkColors`, `type ColorToken = keyof typeof
lightColors` (token names), `type ColorTokenMap = typeof lightColors` (the map shape;
darkColors MUST satisfy it, giving compile-time parity).
Flat legacy export `colors` is REMOVED — its sole consumer (Greeting styles) migrates in
the same change set (spec FR-013).

### Style factory convention (all components)
```ts
export const createStyles = (theme: Theme) => StyleSheet.create({ ... });
```
Factories receive the RESOLVED theme (single argument, memoized by callers on `theme`
identity) because styles legitimately mix color tokens with mode-aware text styles and
mode-neutral spacing/typography groups.

### typography.ts (rewritten as factory)
```ts
export function createTypography(colors: ColorTokenMap): Typography
```
`family`/`size` data unchanged inside the returned object; `textStyles.*.color` now come
from the passed-in map (fixes static bake-in discovered during planning).

### theme.ts (rewritten)
```ts
export function getTheme(scheme: ColorSchemeName): Theme
export type Theme = ReturnType<typeof getTheme>;
```
Static groups composed once; only `colors` + `colors`-derived typography vary per call.
Legacy static `theme` export removed; structural tests updated RED-first (FR-013).

### ThemeProvider.tsx (new)
Context holding `Theme`; provider resolves via `useColorScheme()` unless `colorScheme`
prop overrides; `useTheme()` throws a descriptive error outside a provider.

## 5. State transitions

```
OS appearance event ──▶ useColorScheme() emits new value
        ──▶ provider memoizes getTheme(scheme)
        ──▶ context value updates ──▶ consumers re-render with new resolved theme
```

No persisted state exists anywhere in this feature.
