# Quickstart: Password Reset Flow

Feature: `specs/009-password-reset-flow` · Date: 2026-08-24

## Prerequisites

1. Server + client running as for any auth feature (`server` local startup, `client` Expo web/Android).
2. `client/.env` additions:

   ```bash
   EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL=http://localhost:8081/screen/reset-password
   ```

   (Existing `EXPO_PUBLIC_USER_DOMAIN`, `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_FIREBASE_*` unchanged.)
3. Web authorized domain: `localhost` (dev) already authorized from prior features; deployed hosts must be added to Firebase Authentication → Settings → Authorized domains.
4. A signed-up user on the Everest domain with a known password, e.g. `alice@everest.engineering`.

## Manual walkthrough

| # | Scenario | Steps | Expected |
|---|----------|-------|----------|
| 1 | Entry point | Open Sign In | "Forgot your password? **Reset it here**" row visible below the register row |
| 2 | Happy request | Tap Reset it here → enter `alice@everest.engineering` → Send reset link | Button shows sending state; screen swaps to persistent "check your inbox" confirmation with inbox/spam guidance and a Back-to-sign-in affordance; stays put (no auto-nav) |
| 3 | Email arrives | Open inbox within ~1 min | Reset email present; link opens `/screen/reset-password?mode=resetPassword&oobCode=…` in the app |
| 4 | Set new password | Enter `Str0ng!Pass9` (>8 chars, uppercase, special) + identical confirm → Update password | Success state appears; tap Back to sign in → Sign In screen |
| 5 | New credential works | Sign in with new password | Succeeds; old password now fails |
| 6 | Sessions revoked (FR-020) | Before step 4: sign in as alice in a second browser/device. After step 4: use that session | Session is terminated at next action/token refresh; re-authentication required |
| 7 | Empty / malformed / wrong domain | Submit ``, `abc@@x`, `bob@gmail.com` on Forgot Password | Distinct inline messages ("required", "valid email", "Only Everest Engineering…"); no network send |
| 8 | Unregistered email | Submit `nobody@everest.engineering` | "No account exists for this email"; no reset email dispatched |
| 9 | Duplicate taps | During a send, tap Send rapidly | Exactly one email for that submission |
| 10 | Per-rule validation | Try `short1!`, all-lowercase long password, no-special long password | Separate messages: too short / needs uppercase / needs special character |
| 11 | Mismatch | Confirm field ≠ password | "Passwords do not match"; nothing submitted |
| 12 | Consumed/expired link | Reopen the link from step 3 after success (or wait past expiry) | Invalid-link guidance without jargon + "Request a new reset email" affordance |
| 13 | Garbage landing | Open `/screen/reset-password` directly (no params) | Same invalid-link guidance |
| 14 | Transient failure | Kill API server → submit valid registered email (eligibility lookup fails); or simulate SDK rejection on update | Retryable plain-language error; old credential still works; no partial state |
| 15 | Theme parity | Repeat scenarios 1–4 in light and dark themes | All states legible and consistent in both |

## Smoke-test order (fastest path)

Run through rows 1→2→3→4→5 once end-to-end, then spot-check 7, 8, 12.
Rows 6 and 14 matter most for regressions — they are the two behaviors this
feature cannot see in unit tests alone.
