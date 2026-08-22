# Data Model: Set Up Application Theme

**Date**: 2026-08-22 | **Feature**: [spec.md](./spec.md)

No database entities — this feature models **design token groups** as plain typed
constants.

## Token Groups

### 1. Palette (private, raw values — each written exactly once)

| Name | Value | Role |
|------|-------|------|
| brandYellow | `#ECA508` | Everest brand yellow |
| accentSoft | `#F9EFDF` | pale warm tint of the brand color |
| white | `#FFFFFF` | cards, text on accent |
| grayBackground | `#F7F7F7` | light neutral surface |
| headingGray | `#464646` | strongest readable gray |
| textGray | `#4A4A4A` | body gray |
| textSecondaryGray | `#666666` | secondary gray |
| mutedGray | `#9E9E9E` | quietest readable gray |
| borderCream | `#EDE8E2` | warm hairline border |
| disabledGray | `#C9C9C9` | disabled controls |
| greenDark | `#065F46` | success / availability |
| greenLight | `#D1FAE5` | success background |
| greenText | `#6EE7B7` | success accent text |
| redDelete | `#DE615D` | destructive actions |
| redBorder | `#EFA7A6` | destructive borders |
| redLight | `#F9E2E2` | destructive background |
| errorRed | `#F05757` | error messages |

### 2. Semantic colors (`colors`)

Purpose-named entries pointing at palette values. Includes: `background`, `surface`,
`card`, `accent`, `accentSoft`, `price`, `activeTab`, `inactiveTab`, `textOnAccent`,
`heading`, `text`, `textSecondary`, `muted`, `navMuted`, `border`, `cardBorder`,
`inactiveCategoryBorder`, `tabBorder`, `actionBg`, `green`, `greenBorder`, `lightGreen`,
`greenText`, `delete`, `deleteBorder`, `lightDelete`, `disabled`, `error`,
`textPrimary` (kept from current code for compatibility).

> Several semantic names intentionally share one palette value (e.g. accent/price/
> activeTab → brandYellow). The VALUE stays single-sourced; names stay meaningful for
> screens.

### 3. Fonts (`fonts`)

| Key | Value |
|-----|-------|
| regular | `Poppins_400Regular` |
| medium | `Poppins_500Medium` |
| semibold | `Poppins_600SemiBold` |
| bold | `Poppins_700Bold` |
| extrabold | `Poppins_800ExtraBold` |

### 4. Typography

Kept from current code: `typography.family` (→ fonts) and `typography.size`
(xs 12 · sm 14 · md 16 · lg 18 · xl 22 · xxl 26).
New: `typography.textStyles` — greeting(26/bold/heading), subtitle(14/medium/muted),
nav(14/regular), sectionHeading(22/extrabold/heading), itemTitle(21/extrabold/text),
description(17/medium/muted), price(25/extrabold/accent), categoryTab(15/semibold),
categoryHeading(18/extrabold/heading).

### 5. Spacing (`spacing`) — xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32

### 6. Radius (`radius`) — card 28 · button 28 · category 32 · statusPill 30

### 7. Dimensions (`dimensions`) — headerHeight 90 · avatarSize 44 · categoryHeight 50 ·
categoryPaddingX 22 · contentPaddingX 24 · maxContentWidth 1260

### 8. Shadow (`shadow`) — shadowColor black · shadowOffset {0, 2} · shadowOpacity 0.02 ·
shadowRadius 8 · elevation 2 (Android depth)

## Relationships

```text
palette ──▶ colors (semantic) ──┐
fonts  ──▶ typography.family ───┼──▶ typography.textStyles ──┐
typography.size ────────────────┘                            │
spacing / radius / dimensions / shadow ──────────────────────┴──▶ theme (single object)
```

## Compatibility notes

- Existing exports preserved: `colors.background` (#ECA508), `colors.textPrimary`
  (#FFFFFF), `typography.family.semibold`, `spacing.s/.m` — Greeting + tests untouched.
- Future dark theme = additional palette + semantic set behind the same shape; screens
  unaffected.
