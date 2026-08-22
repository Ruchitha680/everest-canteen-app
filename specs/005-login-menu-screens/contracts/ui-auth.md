# UI Contract: Authentication (Login) — static sign-in

**Feature**: 005-login-menu-screens | **Date**: 2026-08-22

Contracts for the login capability: the pure sign-in service and the two components
that consume it. All copy referenced here lives in `client/src/constants/strings.json`
under `auth` (constitution VII); all colors/fonts come from `useTheme()` tokens
(research R9). No network, no storage, no exceptions-based control flow.

## 1. `features/auth/services/authService.ts`

### Exported signatures

```ts
export type Role = 'user' | 'chef';
export type ValidationError = 'emailRequired' | 'passwordRequired' | 'emailInvalid';
export type SignInResult = { ok: true; role: Role } | { ok: false; error: ValidationError };

export const SIGN_IN_LATENCY_MS = 500;

validateEmail(email: string): boolean;
determineRole(email: string): Role;
signIn(email: string, password: string): Promise<SignInResult>;
```

### Semantics

| Function | Input handling | Behavior |
|---|---|---|
| `validateEmail` | Trims input | True iff trimmed value matches `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` |
| `determineRole` | Trims + lowercases input | `'user'` iff result ends with `@everest.engineering`; otherwise `'chef'`. Assumes shape already validated. |
| `signIn` | As given | Empty/whitespace-only email → `{ ok:false, error:'emailRequired' }`; empty/whitespace-only password → `'passwordRequired'`; invalid email shape → `'emailInvalid'`; else resolves after ~500 ms with `{ ok:true, role:determineRole(email) }` |

### Behavioral guarantees

1. Case-insensitivity: `USER@EVEREST.ENGINEERING`, `User@Everest.Engineering`, … all
   yield `'user'`; any other domain, any casing, yields `'chef'` (FR-011, FR-012).
2. Whitespace-only password is "empty" (`'   '` → `passwordRequired`) per spec edge
   case.
3. The password value influences only emptiness — never the role, never an error kind.
4. No password material appears in any return value, thrown error, or log line
   (FR-013).
5. Repeated calls are pure with respect to inputs; latency is constant
   (`SIGN_IN_LATENCY_MS`) so tests can use fake timers deterministically.

## 2. `features/auth/components/AuthField`

Labeled text field shared by email and password inputs.

```ts
interface AuthFieldProps {
  label: string;                       // strings.json sourced by caller
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;               // rendered below input when present
  secure?: boolean;                    // enables masked entry + show/hide control
  keyboardType?: 'email-address' | 'default';  // FR-023
  autoComplete?: 'email' | 'password' | 'off';
}
```

Behavior contract:

- Height ≈64 px, corner radius = theme token `radius.field` (18), background
  `theme.card`, border `theme.cardBorder`, label font `fonts.medium`.
- With `secure`, renders a trailing toggle (`Show` ⇄ `Hide`,
  `accessibilityRole="button"`, dynamic `accessibilityLabel`
  e.g. "Show password"/"Hide password"). Toggling flips masking only — the entered
  value MUST be preserved bit-for-bit (FR-005).
- Error text uses `theme.error`; its appearance must not shift layout of fields above.

## 3. `features/auth/components/LoginScreen`

Full-screen composition owned by route `app/index.tsx`.

Structure (top → bottom): brand header (background `theme.accent`, height 310 px
desktop / 240 px mobile via breakpoint ≤900 px, centered white app name from
`strings.auth.appName`, `fonts.extrabold`, optional logo asset if one exists) →
scrollable form area (centered, max width 580 desktop / full width with 16 px padding
mobile): welcome heading `strings.auth.welcomeTitle` ("Welcome back"), subtitle
`strings.auth.welcomeSubtitle`, email AuthField, password AuthField (secure), Sign In
button.

Interaction contract:

| Scenario | Required outcome |
|---|---|
| Submit with empty email | Inline `Email address is required.`; stays on screen (FR-007) |
| Submit with filled email, empty password | `Password is required.`; stays (FR-008) |
| Submit with malformed email (+ any password) | `Please enter a valid email address.`; stays (FR-009) |
| Submit valid | Button enters loading indication; further taps ignored; then `router.replace('/menu', { role })` (FR-014, FR-015) |
| Toggle password visibility | Masking flips, value unchanged (FR-005) |
| Keyboard opens (mobile/web) | Form remains reachable: ScrollView + web-only KAV padding (FR-024) |
| Either color scheme | Header/button stay `accent`; page surface/card/border/text follow active scheme (FR-020) |

The screen never stores credentials beyond component state and never logs field values.
