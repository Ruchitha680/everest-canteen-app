# Splash Branding Checklist: Set Up Splash Screen for User and Chef

**Purpose**: Verify the delivered screen matches the agreed brand design before merge
**Created**: 2026-08-22
**Feature**: [spec.md](../spec.md)

## Brand Presentation

- [ ] BRD001 - Background is the full-screen brand yellow from the `background` token in both light and dark modes.
- [ ] BRD002 - Food-dome mark renders above the wordmark, built only from View/StyleSheet primitives.
- [ ] BRD003 - "E. Canteen" wordmark uses the dedicated large display text style (extrabold, display size).
- [ ] BRD004 - Tagline "Your canteen simplified" sits directly below the wordmark.
- [ ] BRD005 - All three elements are horizontally centered with balanced vertical rhythm.

## Theme Compliance

- [ ] THM001 - Every color on the screen comes from `useTheme()` tokens; zero hex literals outside `src/theme/`.
- [ ] THM002 - Wordmark, tagline, and mark share one ink token that is identical in both palettes (readable on yellow).
- [ ] THM003 - Text styles come from named entries in the typography module; no inline font family or size values.
- [ ] THM004 - Spacing/radius values come from the theme scale; no magic pixel paddings.

## Strings Compliance

- [ ] STR001 - App name and tagline read from app-level keys in `strings.json`; nothing hardcoded on screens.
- [ ] STR002 - Sign In placeholder title and supporting line read from their own strings section.
- [ ] STR003 - Retired greeting strings removed together with the greeting component.

## Launch Flow

- [ ] FLW001 - Splash mounts automatically as the first route; no tap required to see it.
- [ ] FLW002 - Navigation to `/sign-in` fires exactly once, 2000 ms after mount.
- [ ] FLW003 - Unmount before 2000 ms cancels the pending navigation cleanly.
- [ ] FLW004 - Sign In placeholder renders themed content using shared tokens only.

## Quality Gates

- [ ] QLT001 - Type check passes (`npm run typecheck`).
- [ ] QLT002 - Lint passes (`npm run lint:client`).
- [ ] QLT003 - Format check passes (`npm run format:check:client`).
- [ ] QLT004 - Client tests pass including new splash coverage and updated theme parity tests.
- [ ] QLT005 - Greeting component directory deleted; no imports reference it anywhere.
