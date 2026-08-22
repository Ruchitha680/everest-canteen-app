# UI Contract: Navigation & role passing

**Feature**: 005-login-menu-screens | **Date**: 2026-08-22

Route-level contract for the two screens. Expo Router (file-based) is already the
app's navigation system; this feature adds one route and repurposes the entry route.
`app/_layout.tsx` remains untouched — routes register automatically, and each screen
owns its local `expo-status-bar` styling (research R11).

## Route map

| Route file | Path | Renders | Params |
|---|---|---|---|
| `client/app/index.tsx` | `/` | `LoginScreen` (features/auth) | — |
| `client/app/menu.tsx` | `/menu` | `MenuScreen` (features/menu) | `role?: string` |

Both route files stay thin per constitution III: parse params (menu only), render the
feature component. No business logic in `app/`.

## Transitions

| From | Trigger | To | Mechanics |
|---|---|---|---|
| `/` | Successful static sign-in (`SignInResult.ok`) | `/menu?role=<role>` | `router.replace(...)` — replaces history so Back from Menu does not return to a submitted form |
| `/` | Validation failure | `/` | No navigation; inline errors only (FR-007…FR-009) |
| `/menu` | Param missing or fails `isRole()` guard | `/` | `router.replace('/')` — defensive fallback for deep links/refreshes |
| `/menu` | OS/hardware back or browser Back | previous history entry (`/`) | Default platform behavior; no interception |

## Param contract

```ts
// app/menu.tsx
const { role } = useLocalSearchParams<{ role?: string }>();
isRole(role) ? <MenuScreen role={role} />  // narrowed to 'user' | 'chef'
             : <Redirect href="/" />       // or router.replace in an effect
```

- Wire values are exactly `'user'` or `'chef'`; anything else (including case variants
  like `'User'`, arbitrary strings, arrays on repeated params) is invalid → fallback
  path. The type guard lives beside `Role` in `features/auth/types.ts` so both features
  share one definition without duplication (constitution VI).
- Role detection itself happens once, inside `authService.determineRole`, before
  navigation; `/menu` never re-derives roles from emails.

## Deep-link / refresh behavior (Web)

- Opening `/menu` directly with a valid `?role=chef` renders Chef presentation — the
  param *is* the session context for that page view.
- Opening `/menu` without a valid param redirects to `/` (login). This is acceptable
  because the feature deliberately persists nothing (spec SC-005); a future real auth
  layer would replace param-passing with a session store.

## Platform notes

- Android hardware Back on `/menu` returns to `/` (login), matching the replace-based
  history stack.
- No custom transitions, gestures, or headers: root Stack keeps
  `headerShown: false`; screens provide their own chrome.
