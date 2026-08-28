# Quickstart: Email Verification via Separate Tab with Return-to-Registration

**Feature**: 012-email-verification-tab

End‑to‑end verification of the two‑tab flow, plus the automated gates each task run must pass.

## Prerequisites

- Node.js 22; repo‑root dependencies installed (`npm install`).
- Firebase project with Email/Password auth enabled.
- Environment (see `.env.example`):
  - Client `client/.env`: `EXPO_PUBLIC_FIREBASE_*`, `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN=everest.engineering`, `EXPO_PUBLIC_VERIFICATION_CONTINUE_URL=http://localhost:8081/screen/verify`.
  - Server env: `EXPO_PUBLIC_USER_DOMAIN=everest.engineering`, Firebase Admin credentials.
- Infra running: server locally (port 3000) and web client on port 8081.

## Happy path (TAB 1 → TAB 2 → TAB 1 → Menu)

1. Open `http://localhost:8081/screen/verify` (TAB 1), enter an unused `@everest.engineering` address, press **Send Link**. Expect the inbox hint; the Verify control disables (no resend).
2. In the same browser profile, open a **second tab** (TAB 2) and, from the verification email, click the link.
3. **Expect (TAB 2)**: the flow validates the link and shows the **Email Verified** screen with the message *"Your email has been successfully verified. Please return to the previous tab to continue registration."* TAB 2 does **not** show the registration form.
4. Return to TAB 1 (switch tab / refocus).
5. **Expect (TAB 1)**: auto‑detection occurs immediately (BroadcastChannel handoff and/or focus recheck — no manual refresh). TAB 1 navigates to **Complete Profile** with the verified email pre‑filled.
6. Fill Full Name, Phone (10 digits), Password (≥8 chars, 1 uppercase, 1 special), Confirm Password; press **Create Account**.
7. **Expect**: loading, then redirect to the **Menu Screen** (session retained with `user` role) — not Sign In.
8. Refresh/reopen TAB 1's session state as needed: an already‑verified email is never re‑verified; returns to a usable continuation point.
9. In Firestore, confirm `users/{uid}` has `profileComplete: true`, role `user`, status `active`.

## Failure‑path checks (SPEC stories / edge cases)

- **Continue before verify**: TAB 1 shows no path onward until verification succeeds.
- **Reused/expired link**: TAB 2 shows a friendly error and a route back to `/screen/verify`; no duplicate account, no completion from TAB 2.
- **Duplicate/registered email**: blocked on TAB 1 (`emailAlreadyRegistered`) and on TAB 2 (already‑registered error); no continuation.
- **Non‑Everest / malformed email**: rejected at TAB 1 input validation; no link sent.
- **Network interruption during recheck**: TAB 1 shows the retryable `verificationCheckFailed` message + **Recheck status** affordance (existing).

## Automated gates (run from repo root)

```bash
npm run test:client          # jest-expo client project (incl. new EmailVerifiedScreen + detection trigger tests)
npm run test:server          # supertest/node server project (should remain green — no server change)
npm run typecheck            # client TS strict
npm run typecheck:server     # server TS strict
# lint/format per package configs
```

All gates green + manual two‑tab happy path above = feature done (Constitution Definition of Done).
