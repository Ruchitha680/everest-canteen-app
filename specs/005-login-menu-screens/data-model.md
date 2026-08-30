# Data Model: Login Screen and Menu Screen

**Feature**: 005-login-menu-screens | **Date**: 2026-08-22

In-memory, navigation-scoped data only. Nothing persists (spec SC-005); no database,
storage, or network representation exists for any entity below.

## Entities

### Role

The single piece of state that survives sign-in.

| Field | Type | Notes |
|---|---|---|
| value | `'user'` \| `'chef'` | Discriminant for all downstream presentation |

**Derivation rule** (FR-010–FR-012): `determineRole(email)` lowercases and trims the
submitted email; a value ending with `@everest.engineering` yields `'user'`, any other
validly shaped email yields `'chef'`. Defined once in
`features/auth/services/authService.ts`; re-exported through
`features/auth/types.ts`.

### Login Attempt

Transient form state owned by `LoginScreen`. Lifetime: from first keystroke until
navigation away.

| Field | Type | Constraints |
|---|---|---|
| email | string | Raw typed value; trimmed before validation/derivation |
| password | string | Raw typed value; never leaves component state, never logged/stored/hard-coded/transmitted (FR-013) |
| isSubmitting | boolean | Set synchronously on submit; blocks re-entry (FR-014) |
| errors | `ValidationError[]` \| null | Populated only when validation fails |

**State transitions**

```text
            ┌────────────────────────────────────────────┐
            │                editing (idle)              │
            └───────┬───────────────────┬────────────────┘
        submit tap  │                   │ submit tap
                    ▼                   ▼
          validation fails       validation passes
                    │                   │
                    ▼                   ▼
        ┌───────────────────┐   ┌───────────────────┐
        │ errors displayed  │   │ submitting        │  ← isSubmitting=true;
        │ (stays on screen) │   │ button disabled + │    further taps ignored
        └─────────┬─────────┘   │ loading shown     │
                  │             └─────────┬─────────┘
                  │ edit fields           │ ~500 ms simulated latency
                  ▼                       ▼
            editing (idle)        ┌───────────────────┐
                                  │ signed-in         │ → router.replace('/menu', {role})
                                  └───────────────────┘
```

### SignInResult

Discriminated union returned by `authService.signIn()` — no exceptions for control
flow.

```ts
type SignInResult =
  | { ok: true; role: Role }
  | { ok: false; error: ValidationError };

type ValidationError = 'emailRequired' | 'passwordRequired' | 'emailInvalid';
```

### ValidationError → message mapping

Error keys are logical; display strings live exclusively in `strings.json`
(constitution VII). Exact texts are spec-mandated (FR-007…FR-009).

| Key | strings.json path | Exact rendered text |
|---|---|---|
| `emailRequired` | `auth.errors.emailRequired` | `Email address is required.` |
| `passwordRequired` | `auth.errors.passwordRequired` | `Password is required.` |
| `emailInvalid` | `auth.errors.emailInvalid` | `Please enter a valid email address.` |

### Email validity predicate

Format-only shape check applied to the trimmed email (research R3):

```ts
/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
```

Accepts every positive example (`chaitanya@everest.engineering`, `chef@gmail.com`,
mixed casing); rejects negatives (`chaitanya@`, `hello world`, empty/whitespace).

### Menu Route Params

Contract carried across navigation (full details in
[contracts/ui-navigation.md](./contracts/ui-navigation.md)).

| Param | Wire format | Parsed as |
|---|---|---|
| `role` | string `"user"` \| `"chef"` (URL-encoded by router) | `isRole()` type guard → `Role` \| `undefined`; undefined ⇒ redirect `/` |

### Menu Content Model

Pure derivation from `Role` inside `features/menu/components/MenuScreen` — no stored
state (FR-017, FR-018).

| Role | Welcome | Heading | Role line | Cards (inert placeholders) |
|---|---|---|---|---|
| `user` | Welcome User | User Menu | Role: User | Menu Item, Orders, Profile |
| `chef` | Welcome Chef | Chef Menu | Role: Chef | Manage Menu, Orders, Profile |

Card titles come from `strings.json` (`menu.cards.*`); only the role *word* is
interpolated at render time — templates themselves stay static per constitution VII.

## Relationships

```text
LoginScreen ──owns──▶ LoginAttempt ──signIn()──▶ SignInResult ──carries──▶ Role
                                                                      │
Menu route (/menu) ◀──params── router.replace ────────────────────────┘
      │
      └─narrows─▶ Role ──derives─▶ Menu Content Model ──renders─▶ MenuCard[]
```

## Retention & security notes

- `password`: component-state lifetime only; cleared implicitly when the screen
  unmounts on navigation. Never persisted, logged, or embedded in code (FR-013,
  SC-005).
- `role`: lives in the route history entry for the session's duration; no storage
  layer involved.
