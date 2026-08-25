# Quickstart: Validating Authentication Session Management

Feature: `specs/010-auth-session-management/spec.md` · Date: 2026-08-25

Manual + automated validation proving the spec's acceptance scenarios end-to-end.
Implementation code lives in the repo; this guide only tells you how to run and what
to expect.

## Prerequisites

- Node.js with repo dependencies installed (`npm install` at repo root).
- Infisical dev environment providing `EXPO_PUBLIC_FIREBASE_*`,
  `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_CHEF_EMAIL`, `EXPO_PUBLIC_CHEF_PASSWORD`
  (see `client/.env.example`).
- A registered user account (completed registration flow) for restore scenarios.

## Run

```bash
# from repo root — client (Expo) + server together
npm run dev

# web target
npm run dev:client -- --web     # or press w in the Expo CLI
```

## Automated checks

```bash
npm run test:client          # context, guard, splash routing, sign-out behavior
npm run test:server          # profile endpoint role field
npm run typecheck && npm run typecheck:server
npm run lint:client && npm run format:check:client
npm run lint:server && npm run format:check:server
```

## Scenarios

### S1 · Cold start, never signed in (US2)

1. Clear site data / app storage. Launch.
2. **Expect**: themed splash only — no Sign-In flash, no protected content — then
   Sign-In screen. Verify both light and dark modes.

### S2 · Session restoration (US1)

1. Sign in as a registered user; force-close app/tab; relaunch.
2. **Expect**: brief splash → lands directly on `/menu?role=user`; no credential
   prompt; total time within SC budget (~3 s on a working connection).

### S3 · Chef continuity (US1/US2)

1. Sign in with configured chef credentials; restart.
2. **Expect** (provisioned chef Firebase account): restored straight into chef menu.
3. **Expect** (demo fallback without Firebase account): returns to Sign-In after
   splash — documented non-persistent fallback (research R3), no crash, no flash of
   protected content.

### S4 · Protected route guard (US3)

1. Signed out, deep-link / navigate directly to `/orders`, `/tickets`, `/profile`.
2. **Expect**: redirect to `/sign-in` each time, ≤ ~1 s, no protected frame rendered.
3. Open `/sign-in`, `/forgot-password`, `screen/verify`, `(auth)/complete-profile`
   while signed out → all reachable, no redirect loop.
4. Signed in, wrong role param (e.g., chef opening `/menu?role=user`) → existing
   correction to own role still works.

### S5 · Revoked session (US4)

1. Sign in; keep app open; revoke the session from the Firebase console (or delete
   the account / invalidate refresh token).
2. **Expect**: app clears state and lands on Sign-In by itself, showing the
   session-expired notice (clarification Q2). No restart needed.

### S6 · Sign out (US5)

1. Signed in → Profile → tap **Sign Out**.
2. **Expect**: arrival at Sign-In ≤ ~2 s, zero residual personal info on screen,
   no errors; repeating rapidly stays stable.
3. Sign back in → **Expect**: no session-expired notice (silent landing).

### S7 · Role-load failure retry (FR-014, Q3)

1. With server stopped (or network blocked after sign-in), sign in as a valid user.
2. **Expect**: themed startup surface swaps loading for an understandable error +
   Retry; protected screens never appear.
3. Restart server, tap Retry → **Expect**: full entry into `/menu?role=user`.

## Pass criteria

All scenarios behave as stated on **both Android (emulator/device) and Web**, in
light and dark themes; automated checks exit clean.
