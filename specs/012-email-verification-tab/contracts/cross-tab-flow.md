# Cross‑Tab Flow Contract: Email Verification via Separate Tab

**Feature**: 012-email-verification-tab | **Date**: 2026-08-28

This feature introduces **no new HTTP endpoints**. It reuses existing endpoints and defines the client‑side navigation and cross‑tab messaging behavior for the two‑tab flow. Normative for `client/src/features/auth/` implementation.

## Reused HTTP endpoints (unchanged, normative references)

| Endpoint | Use |
|----------|-----|
| `GET /api/v1/auth/registration-status` | TAB 1 `reCheck()` / poll — returns `unknown | pending | registered` derived from Firebase `emailVerified` |
| `POST /api/v1/auth/registration-session` | establishes the signed‑in registration session after verification (`{ token }`) |
| `GET /api/v1/users/profile` | fetch `role` on auth state change (drives `/menu` access) |
| `POST /api/v1/users/profile` | persist profile on completion (`role: 'user'`) |

## TAB 1 (Verify Your Email) contract

- Route: `/screen/verify`.
- On send success: remember email, show confirmation, keep Verify disabled (no resend — clarified).
- **Auto‑detect on return (clarified)**: while a link is sent (state is `sent`/`active`), TAB 1 MUST immediately `reCheck()` when either:
  1. A `verify-return` message arrives on the `BroadcastChannel` (`everest-auth-handoff`) — via existing `subscribeToVerifyReturn`, **newly wired**; or
  2. The tab regains focus / visibility (`visibilitychange` with `document.visibilityState === 'visible'`, or `focus`).
- **On `verified`**: navigate to `/(auth)/complete-profile` exactly once (existing behavior).
- **On `unrecoverable`**: show `strings.auth.registration.verifiedEmailUnavailable`, navigate to `/screen/verify` exactly once (existing).
- **On `transientError`**: show recheck affordance wired to `reCheck()` (existing).

## TAB 2 (Email Verification) contract

- Email‑link landings arrive at one of three deep‑link routes, all rendering the verification flow:
  - `/(auth)/complete-profile`
  - `/(auth)/auth-action-redirect`
  - `/__/auth/action`
- On successful link validation (`useDeepLinkVerification`):
  1. Stash the pending auth link (`rememberPendingAuthLink`) and set the verified email (existing).
  2. **Broadcast** `notifyOriginalTab(oobCode)` (existing service, newly wired at this call site).
  3. **Navigate** to the `EmailVerifiedScreen` confirmation screen.
- `EmailVerifiedScreen` MUST display the message: *"Your email has been successfully verified. Please return to the previous tab to continue registration."*
- TAB 2 MUST NOT render the Registration Details form or complete registration (FR‑004).
- On failure (invalid/expired/duplicate link): show the appropriate existing error message and a route back to `/screen/verify` (no continuation).

## Registration completion → Menu (FR‑006)

- `completeAccount` (existing `profileCompletion`) MUST keep the session signed in on success (remove the terminal `signOut`).
- `CompleteProfileScreen.onComplete` MUST route to `/menu` (instead of `/sign-in`).
- `/menu` resolves `role: 'user'` from the retained session (existing `AuthGuard` + `SessionContext` role fetch).
- Failure paths unchanged (duplicate email, weak password, profile‑save failure keep the user on the form with clear messages).
