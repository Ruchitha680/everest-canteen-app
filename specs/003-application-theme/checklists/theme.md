# Theme Implementation Checklist: Set Up Application Theme

**Purpose**: Verify the theme delivers one trustworthy source of design values
**Created**: 2026-08-22
**Feature**: [spec.md](../spec.md)

## Single Source of Truth

- [ ] Every color hex appears exactly once in the client (inside the palette)
- [ ] No color literal exists outside the theme folder
- [ ] No font-family name exists outside the theme folder
- [ ] All theme groups are reachable through ONE combined theme object

## Token Coverage

- [ ] Brand yellow (#ECA508) and light gray (#F7F7F7) both exist as named tokens
- [ ] Five Poppins weights exposed by exact loadable names
- [ ] All nine named text styles present and reference theme colors/fonts only
- [ ] Spacing scale covers xs through xxl
- [ ] Radius tokens cover card, button, category, status pill
- [ ] Dimension tokens cover header height, avatar size, category height/padding,
      content padding, max content width
- [ ] Shadow token renders on BOTH supported platforms (web/iOS-style properties AND
      Android depth equivalent)

## Compatibility & Rules

- [ ] Existing Greeting component and tests pass WITHOUT modification
- [ ] All five font weights load at app startup before first render
- [ ] Strings remain only in constants strings file; nothing moved into the theme
- [ ] No barrel index files introduced anywhere
- [ ] Strict TypeScript holds: no `any`, no unnecessary assertions in new modules

## Readiness for Later Work

- [ ] Structure leaves room to add an alternate (dark) color set later without touching
      screens
- [ ] Adding one new brand color requires exactly one line in one file
