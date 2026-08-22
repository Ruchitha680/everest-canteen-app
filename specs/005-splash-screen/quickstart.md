# Quickstart: Set Up Splash Screen for User and Chef

**Feature**: [spec.md](./spec.md) | **Created**: 2026-08-22

## Prerequisites

- Node.js 22+
- Dependencies installed once at the repo root (`npm install`)
- Working from the repo root (workspaces hoist `node_modules`)

## Run the quality gates

```bash
# All client tests (splash + theme + provider + sign-in coverage)
npm run test:client

# Strict TypeScript across client and server
npm run typecheck && npm run typecheck:server

# Lint and format checks for changed code
npm run lint:client
npm run format:check:client
```

## See it live

```bash
npm start            # from repo root; Expo picks the client
# press a → Android emulator, or w → browser
```

Expected: yellow splash with dome mark, big "E. Canteen", tagline below — then after
2 seconds, the Sign In placeholder. Toggle your device/browser appearance to Light and
Dark: the background stays the same yellow in both; nothing else on screen changes.

## What the automated tests pin down

SplashScreen.test.tsx (RED before GREEN):

1. Renders app name and tagline exactly as stored in `strings.json`.
2. Container background equals `theme.colors.background` under BOTH schemes
   (byte-identical brand yellow).
3. Wordmark/tagline/mark color equals `theme.colors.onBrand` under both schemes.
4. Wordmark style comes from `typography.textStyles.appTitle` (extrabold Poppins,
   display size); tagline from `appTagline`.
5. Exactly one navigation to `/sign-in` occurs 2000 ms after mount (fake timers).
6. Unmounting before 2000 ms produces zero navigation calls.

theme.test.ts additions:

7. Both palettes expose `onBrand` mapped to the identical palette value.
8. Typography exposes `appTitle`/`appTagline` styles referencing `onBrand`.

## Manual checklist mapping

Walk the delivered screen against `checklists/splash-branding.md` before merge — every
box there should be checkable without touching code.

## Troubleshooting

- **"useTheme must be used within a ThemeProvider"** → the screen is rendered outside
  the root layout's provider; only test harnesses should wrap components manually.
- **Navigation fires immediately in tests** → fake timers were not installed
  (`jest.useFakeTimers()`) before rendering, so real 2 s never elapsed.
- **Fonts render as system default** → root `_layout.tsx` gates on font loading; do not
  bypass it when adding routes.
