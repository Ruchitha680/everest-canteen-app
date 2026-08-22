# Splash Branding Checklist: Set Up Splash Screen for User and Chef

**Purpose**: Verify the delivered screen matches the agreed brand design before merge
**Created**: 2026-08-22
**Feature**: [spec.md](../spec.md)

## Brand Presentation

- [ ] BRD001 - The splash shows the identical brand yellow (`#E3A73B`) background in both light and dark modes via `splashBackground`.
- [ ] BRD002 - Official transparent logo image renders above the wordmark with no tile box around it.
- [ ] BRD003 - "E. Canteen" wordmark uses the dedicated large display text style (extrabold, display size).
- [ ] BRD004 - Tagline "Your canteen simplified" sits directly below the wordmark.
- [ ] BRD005 - All three elements are horizontally centered with balanced vertical rhythm.
- [ ] BRD006 - App icon (1024×1024 square, golden-on-black artwork) and web favicon derive from the committed icon asset; splash uses the transparent logo asset.

## Theme Compliance

- [ ] THM001 - Every color on the screen comes from `useTheme()` tokens; zero hex literals outside `src/theme/`.
- [ ] THM002 - Wordmark and tagline use `onSplash`: dark charcoal in Light, white in Dark, symmetric across palettes.
- [ ] THM003 - Text styles come from named entries in the typography module; no inline font family or size values.
- [ ] THM004 - Spacing/radius values come from the theme scale; no magic pixel paddings.

## Strings Compliance

- [x] STR001 - App name and tagline read from app-level keys in `strings.json`; nothing hardcoded on screens.
- [x] STR002 - Sign In placeholder title and supporting line read from their own strings section.
- [x] STR003 - Retired greeting strings removed together with the greeting component.

## Launch Flow

- [x] FLW001 - Splash mounts automatically as the first route; no tap required to see it.
- [x] FLW002 - Navigation to `/sign-in` fires exactly once, 2000 ms after mount.
- [x] FLW003 - Unmount before 2000 ms cancels the pending navigation cleanly.
- [x] FLW004 - Sign In placeholder renders themed content using shared tokens only.

## Quality Gates

- [x] QLT001 - Type check passes (`npm run typecheck`).
- [x] QLT002 - Lint passes (`npm run lint:client`).
- [x] QLT003 - Format check passes (`npm run format:check:client`).
- [x] QLT004 - Client tests pass including new splash coverage and updated theme parity tests.
- [x] QLT005 - Greeting component directory deleted; no imports reference it anywhere.
