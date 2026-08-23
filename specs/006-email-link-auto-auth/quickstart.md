# Quickstart: Email Link Auto-Authentication to Profile Completion

**Feature**: 006-email-link-auto-auth

End-to-end verification of the one-journey registration flow, plus the automated gates every task run must pass.

## Prerequisites

- Node.js 22; repo-root dependencies installed (`npm install`).
- Firebase project with Email/Password auth enabled.
- Environment (see `.env.example` files):
  - Client `client/.env`: `EXPO_PUBLIC_FIREBASE_*` config values, `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN=everest.engineering`, and **`EXPO_PUBLIC_VERIFICATION_CONTINUE_URL=http://localhost:8081/screen/verify`** — the continue URL must point at the Verify screen so the landing lands in-app.
  - Server env: `EXPO_PUBLIC_USER_DOMAIN=everest.engineering`, plus Firebase Admin credentials (`FIREBASE_SERVICE_ACCOUNT` JSON or `GOOGLE_APPLICATION_CREDENTIALS`).
- Infra running: server locally (`npm run dev` equivalent via `server/src/local.ts`, port 3000) and web client on port 8081.

## Happy path (spec SC-001 → SC-004)

1. Open `http://localhost:8081/screen/verify`, enter an unused `@everest.engineering` address, press **Send Link**, and see the inbox hint appear.
2. Open the verification email in the same browser profile and click the link.
3. **Expect**: no Firebase-hosted page and **no Continue button** anywhere — the browser returns directly to the app, which shows a brief progress state and then lands on **Complete Profile** with the verified email pre-filled read-only.
4. Fill Full Name, Phone Number (10 digits), Password (≥8 chars, 1 uppercase, 1 special), Confirm Password; press **Create Account**.
5. **Expect**: loading state during submission, then navigation to **Sign In**.
6. Sign in with the same email + the chosen password → menu screen appears.
7. In Firestore, confirm `users/{uid}` contains fullName, email, E.164 phone, `profileComplete: true`, role `user`, timestamps.

## Failure-path checks (spec Story 3)

- **Reused/expired link**: replay the same email link URL after completing once → friendly "couldn't confirm your verified email" message and return to `/screen/verify`; no duplicate account, existing profile untouched.
- **Unverified account race**: call `POST /api/v1/auth/registration-session` for an account that has not clicked its link yet → `409 EMAIL_NOT_VERIFIED`.
- **Unknown / foreign emails**: same endpoint with unknown address → `404 USER_NOT_FOUND`; `@gmail.com` → `400 INVALID_DOMAIN`; malformed string → `400 INVALID_EMAIL`.
- **Interrupted sign-in**: block network between apply-code and session establishment → retryable "recheck your status" message with the **Recheck status** affordance; recovery completes without reloading.
- **Double-tap**: rapid Create Account taps fire exactly one completion request.

## Automated gates (run from repo root)

```bash
npm run test:client          # jest-expo client project
npm run test:server          # supertest/node server project
npm run typecheck            # client TS strict
npm run typecheck:server     # server TS strict
# lint/format per package configs
```

All gates green + manual happy path above = feature done (Constitution Definition of Done).
