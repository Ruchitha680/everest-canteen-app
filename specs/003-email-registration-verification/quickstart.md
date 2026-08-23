# Quickstart: Email Registration with Verification

**Feature**: 003-email-registration-verification

Runnable validation scenarios proving the feature end-to-end. Implementation details live in [plan.md](./plan.md) / [tasks.md](./tasks.md); wire format in [contracts/http-api.md](./contracts/http-api.md); state rules in [data-model.md](./data-model.md).

## Prerequisites

1. Node.js 22, one root install: `npm ci`
2. Firebase project with **Email/Password sign-in enabled** (Authentication → Sign-in method)
3. Web authorized domain: add `localhost` (dev) and your web host to Authentication → Settings → Authorized domains
4. Server Admin credentials for local runs: `GOOGLE_APPLICATION_CREDENTIALS=/path/service-account.json`
5. Env files (never committed — gitignore blocks `.env*` except examples):
   - `client/.env`: `EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN=everest.engineering`, `EXPO_PUBLIC_FIREBASE_API_KEY=…`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=…`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID=…`, `EXPO_PUBLIC_FIREBASE_APP_ID=…`, `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000`, `EXPO_PUBLIC_VERIFICATION_CONTINUE_URL=http://localhost:8081/register`
   - root `.env` (server): `EVEREST_EMAIL_DOMAIN=everest.engineering` (+ optional `PORT`)
   - Copy shapes are documented in the `.env.example` files created by this feature

## Automated checks (must all pass)

```bash
npm run test:client          # jest-expo: validator, hook state machine, AppTextInput/AppButton, screen
npm run test:server          # supertest: status endpoint contract, controller validation, service mapping
npm run typecheck && npm run typecheck:server
npm run lint:client && npm run lint:server
npm run format:check:client && npm run format:check:server
```

## Run the apps

```bash
npm run build:server && node server/dist/local.js     # API on :3000
npm run start --prefix client                          # then press w (web) or a (Android)
```

Open `/register` on web (`http://localhost:8081/register`) or deep-link it on Android.

## Scenario walkthroughs (map to spec acceptance scenarios)

| # | Steps | Expected |
|---|-------|----------|
| US1 happy path | Enter `alice@everest.engineering` → tap Verify | Button shows loading; success confirmation appears; Verify now disabled with no resend action; email arrives in inbox within ~1 min |
| Post-send guidance | Observe confirmation after US1 | Message tells User to check inbox/spam and to re-check the entered address if no link arrives (FR-011) |
| Empty field | Clear input → tap Verify | "required" message; no network calls made |
| Bad format | Enter `abc@@x` → tap Verify | Format message; no send |
| Wrong domain | Enter `bob@gmail.com` → tap Verify | "Everest only" message; no send, no status lookup |
| Casing/whitespace | Enter ` Alice@EVEREST.Engineering ` → tap Verify | Accepted (trim + case-insensitive domain) and proceeds normally |
| Already registered | Submit an email that completed verification previously | Status endpoint returns `registered`; "already registered" message; nothing sent |
| Already sent (fresh session) | Reload/reopen `/register`, resubmit the pending email from US1 | Returns `pending`; informational "already sent" message; NO second email (verify single inbox receipt) |
| Send failure | Temporarily break connectivity/Firebase config → submit fresh email | Friendly failure message; Verify re-enabled for retry; no false success |
| Retry works | Restore connectivity → tap Verify again | Normal success flow completes |
| Rapid taps | Double-tap Verify during any in-flight phase | Second tap ignored (disabled while busy) — exactly one account/email |
| Themes & platforms | Toggle OS light/dark on web + Android | Screen renders correctly in both palettes; layout intact on both platforms |

## Success criteria spot-checks

- SC-001 journey (open screen → confirmation) comfortably under 30 s locally
- SC-004: repeat submissions above leave exactly one Auth user (Firebase Console → Authentication)
- SC-002/SC-003: every rejection happens before any verification dispatch (observe server logs / Firebase Console email count)
