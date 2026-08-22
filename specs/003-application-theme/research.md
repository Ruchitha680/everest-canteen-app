# Research: Set Up Application Theme

**Date**: 2026-08-22 | **Feature**: [spec.md](./spec.md)

## R1. TypeScript modules vs JSON for design tokens

**Decision**: TypeScript modules under `client/src/theme/` (card wording updated from
"JSON" to match).

**Evidence**

- Shopify Restyle (used in Shopify's own RN apps): theme is a typed TS object via
  `createTheme()`; TypeScript enforces that components can only use colors/spacing that
  exist in the theme.
- Ignite boilerplate by Infinite Red (9+ years, used on Fortune 500 client apps): ships
  `app/theme/` split into `colors.ts` (+`colorsDark.ts`), `fonts.ts`, `spacing.ts`,
  `timing.ts`.
- Cheesecake Labs and other large RN agencies: separate `colors.js`, `spacing.js`,
  `typography.js` plus one entry module.
- JSON only wins when a design tool pipeline (Style Dictionary / Figma Token Studio)
  generates code from it. This project has no such pipeline, so JSON would give zero
  autocomplete and fail silently on typos.

**Consequence**: tokens get literal types + editor autocomplete; wrong token names fail
at build time instead of rendering wrong at runtime.

## R2. One file vs many files

**Decision**: several small files grouped by concern + ONE composed `theme.ts`.

Both patterns exist in the wild: single `theme.ts` for small apps; per-concern files +
entry module as apps grow. This app has 8 EPICs of screens incoming → per-concern files
scale better, and `theme.ts` satisfies "available from one place".

**Constraint**: project constitution forbids barrel `index.ts` files — so `theme.ts`
exports a composed object; it does not re-export sibling modules.

## R3. Palette-first colors ("write every hex once")

**Decision**: a private `palette` of raw values; public semantic names point at palette
entries.

Pattern used by Shopify Restyle docs ("palette should preferably not be directly
included... assign semantic meaning") and Ignite (`palette.ts` + `colors.ts`). Prevents
the duplicate-hex drift present in earlier drafts (#ECA508 ×4, #EDE8E2 ×6).

## R4. Fonts: how Poppins weights actually work in Expo

**Finding**: React Native ignores numeric `fontWeight` when a custom `fontFamily` is
set. With `@expo-google-fonts/poppins`, each weight is its own font family name:
`Poppins_400Regular`, `Poppins_500Medium`, `Poppins_600SemiBold`, `Poppins_700Bold`,
`Poppins_800ExtraBold`. Every referenced name MUST be loaded via `useFonts` before use,
otherwise text silently falls back or errors.

**Decision**: `fonts.ts` maps semantic weight names → exact loadable names; root layout
loads all five.

## R5. Named text styles

**Decision**: expose ready-made styles (greeting, subtitle, nav, sectionHeading,
itemTitle, description, price, categoryTab, categoryHeading) assembled FROM theme colors
and fonts. Mirrors Restyle `textVariants` / common "text variants" practice; keeps
per-screen typography consistent without repeating size/weight/color triples.

## R6. Shadows across platforms

**Finding**: web/iOS use `shadowColor/shadowOffset/shadowOpacity/shadowRadius`; Android
ignores those and uses the single integer `elevation`. A shadow missing `elevation`
silently shows nothing on Android.

**Decision**: `shadow.ts` exports complete style objects containing BOTH mechanisms.
