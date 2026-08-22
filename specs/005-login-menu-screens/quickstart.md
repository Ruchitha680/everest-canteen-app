# Quickstart: Login Screen and Menu Screen

**Feature**: 005-login-menu-screens | **Date**: 2026-08-22

End-to-end validation guide. Automated checks first (fast feedback), then manual
cross-platform scenarios mapped to spec acceptance criteria. Details of rules live in
[data-model.md](./data-model.md) and [contracts/](./contracts/ui-auth.md); this file
only tells you how to run and what to expect.

## Prerequisites

- Node.js ≥ 22 (repo `engines` requirement)
- Dependencies installed once at repo root: `npm install`
- No environment variables, Firebase config, or server processes needed — the feature
  is fully static/local by design (FR-010)

## Automated checks (from repo root)

```bash
npm run typecheck        # strict TS across client (+ server unchanged)
npm run lint:client      # eslint over client/
npm run format:check:client
npm run test:client      # Jest projects:client — authService matrix + component tests
```

Expected: all green. The authService test matrix must cover both roles × casing
variants (`USER@EVEREST.ENGINEERING` → user; `Chef@Example.COM` → chef), whitespace
trimming, invalid shapes, whitespace-only password, and the double-submit guard with
fake timers.

## Run the app

```bash
# Web (desktop browser or device-emulated mobile viewport)
cd client && npm run web          # Expo serves on http://localhost:8081

# Android emulator/device
cd client && npm run android
```

## Manual scenarios

### A. Branded login presentation (FR-001–FR-003, FR-021, FR-022)

Open `/` in a desktop-width browser window.

Expect: full-width orange header (~310 px) with centered white "E. Canteen"; below it a
centered form (≤580 px wide): "Welcome back", "Sign in to your account", labeled email
field ("Email address" / "you@example.com"), password field, orange full-width Sign In
button (~64 px tall, rounded). Resize to phone width (<900 px): header shrinks (~240
px), paddings tighten to 16 px, everything stays within screen width.

### B. User flow (US1.1)

Enter `chaitanya@everest.engineering`, any password (e.g. `test1234`) → Sign In.

Expect: brief button loading state, then Menu screen: "Welcome User", "User Menu",
"Role: User", cards **Menu Item / Orders / Profile**.

### C. Chef flow (US1.2)

Sign out by going Back to `/`; enter `chef@gmail.com` + non-empty password → Sign In.

Expect: same menu route showing "Welcome Chef", "Chef Menu", "Role: Chef", cards
**Manage Menu / Orders / Profile**.

### D. Case-insensitive role detection (US1.3, US1.4)

`USER@EVEREST.ENGINEERING` → lands as User. Then `Chef@Example.COM` → lands as Chef.

### E. Validation (US2, FR-007…FR-009)

| Do | Expect inline message, no navigation |
|---|---|
| Tap Sign In with empty email | `Email address is required.` |
| Fill email only, tap Sign In | `Password is required.` |
| Enter `chaitanya@` (or `hello world`) + password | `Please enter a valid email address.` |

### F. Password visibility toggle (US3, FR-005)

Type into the password field → tap Show: characters readable; tap Hide: masked again;
value intact either way (submit afterwards still works).

### G. Double-submission guard (US3, FR-014, SC-007)

Double-tap Sign In rapidly on a valid form. Expect exactly one transition to `/menu`.

### H. Placeholder cards are inert (US4.3, FR-018)

Tap every card on `/menu`. Expect no navigation, no crash, no visual state change.

### I. Light/Dark themes (US5, FR-020, SC-006)

Toggle OS/browser appearance (`prefers-color-scheme`) while on each screen.

Expect: header/button stay Everest orange in both modes; login page background,
inputs/cards, text flip light⇄dark and remain readable; menu cards use white /
dark-surface cards respectively.

### J. Keyboard does not hide the form (FR-024)

On Android (or web-mobile emulation), focus the email field with the keyboard visible.

Expect: focused field and Sign In button reachable (Android resize behavior +
scrollable form).

### K. Defensive deep link (contracts/ui-navigation.md)

Web: open `http://localhost:8081/menu` directly (no param) → redirected to login.
Then `/menu?role=chef` → renders Chef presentation.

### L. No credential traces (FR-013, SC-005)

After signing in, inspect Metro terminal output and (web) localStorage/sessionStorage.
Expect: no password values anywhere; nothing persisted under app keys.

## Done when

All automated checks pass **and** scenarios A–L behave as described on Web **and**
Android. Any deviation is a defect against the referenced FR/SC, not a styling opinion.
