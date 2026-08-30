# Theme Implementation Checklist: Set Up Application Theme

**Purpose**: Verify the theme delivers one trustworthy source of design values
**Created**: 2026-08-22
**Feature**: [spec.md](../spec.md)

## Single Source of Truth

- [X] Every color hex appears exactly once in the client (inside the palette)
- [X] No color literal exists outside the theme folder
- [X] No font-family name exists outside the theme folder
- [X] All theme groups are reachable through ONE combined theme object

## Token Coverage

- [X] Brand yellow (#ECA508) and light gray (#F7F7F7) both exist as named tokens
- [X] Five Poppins weights exposed by exact loadable names
- [X] All nine named text styles present and reference theme colors/fonts only
- [X] Spacing scale covers xs through xxl
- [X] Radius tokens cover card, button, category, status pill
- [X] Dimension tokens cover header height, avatar size, category height/padding,
      content padding, max content width
- [X] Shadow token renders on BOTH supported platforms (web/iOS-style properties AND
      Android depth equivalent)

## Compatibility & Rules

- [X] Existing Greeting component and tests pass WITHOUT modification
- [X] All five font weights load at app startup before first render
- [X] Strings remain only in constants strings file; nothing moved into the theme
- [X] No barrel index files introduced anywhere
- [X] Strict TypeScript holds: no `any`, no unnecessary assertions in new modules

## Readiness for Later Work

- [X] Structure leaves room to add an alternate (dark) color set later without touching
      screens
- [X] Adding one new brand color requires exactly one line in one file

## Notes

- Verified 2026-08-22 via full quality suite: `typecheck`, `lint:client`,
  `format:check:client`, `test:client` — all green; 11/11 client tests pass.
- Documented exception to the "no hex outside theme" audit: the pre-existing brand-guard
  assertion `expect(colors.background).toBe('#ECA508')` in
  `Greeting.test.tsx` remains untouched, protected by spec FR-014. It is a test asserting
  the token value, not a screen style.
