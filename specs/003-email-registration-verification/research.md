# Research: Email Registration with Verification

**Feature**: 003-email-registration-verification | **Date**: 2026-08-22

All NEEDS CLARIFICATION items from the plan's Technical Context are resolved below. Each decision records what was chosen, why, and the alternatives rejected.

---

## D1: How the verification email is actually sent

**Decision**: Use the Firebase JS SDK on the client: `createUserWithEmailAndPassword(...)` followed by `sendEmailVerification(user, actionCodeSettings)`. Firebase Authentication delivers its built-in verification email automatically — this is the literal "send the verification email through Firebase" capability.

**Rationale**: Only the client-SDK flow triggers Firebase's managed email delivery out of the box. It requires no SMTP provider, no email-template infrastructure, and no new server dependencies. The Firebase Web config (apiKey, authDomain, projectId, appId) is public-by-design — it identifies the Firebase project, it does not authorize database/admin access, so storing it in client env vars does not violate Constitution Principles I or XIII. Initialization lives once in `client/src/services/firebase/firebase.ts` per Principle IV ("Features MUST NOT duplicate Firebase initialization").

**Alternatives considered**:
- *Server-side `admin.auth().generateEmailVerificationLink()`*: generates a link but does NOT send anything — we would have to add an email provider (Trigger Email extension, SendGrid, SMTP), i.e., new external infrastructure for a problem Firebase already solves. Rejected as unnecessary dependency/complexity (Principle XII).
- *Server-side Identity Toolkit REST calls (`accounts:signUp` + `accounts:sendOobCode`)*: reimplements the client SDK over HTTP and forces the Web API key to live server-side; more moving parts, same result. Rejected.

## D2: Account creation with an email-only form (no password field)

**Decision**: Create the Auth account with a cryptographically random password generated in memory (`crypto.getRandomValues`, ≥ 32 chars base64url), never displayed, logged, or persisted. The account is unusable for sign-in until a real credential is established in the post-link completion flow, which is explicitly out of scope (spec Assumptions).

**Rationale**: The spec's screen has exactly one input (email). Email/password is the only Firebase provider that supports pre-creating an unverified account + `sendEmailVerification` without extra infrastructure, and pre-creation is REQUIRED by the clarified entity model: FR-014/FR-015 distinguish "already registered" (verified) from "already sent" (pending), which presupposes the account exists before verification. A random unusable password keeps that pending state safe.

**Alternatives considered**:
- *Email-link (passwordless) sign-in via `sendSignInLinkToEmail`*: creates NO account until the link is clicked, so "email already registered"/"already sent" detection and "do not send again" (FR-015) could not work as specified. Rejected.
- *Asking for a password field*: contradicts the approved spec (single email input + Verify button). Rejected.

## D3: Distinguishing unknown / pending / registered emails

**Decision**: New Express endpoint `GET /api/v1/auth/registration-status?email=<address>` backed by `admin.auth().getUserByEmail()`. Returns `{ "status": "unknown" | "pending" | "registered" }` — `unknown` when user-not-found, `pending` when the record exists with `emailVerified: false`, `registered` when `emailVerified: true`. The endpoint validates format + Everest domain server-side before any lookup (rejects with 400 otherwise).

**Rationale**: The client SDK cannot ask whether someone else's account exists or is verified without signing in as them. The Admin SDK lookup is authoritative, keeps privileged access server-side (Constitution I), fits the mandated layering (routes → controllers → services → external service), and lets the UI render exactly the three clarified messages (registered → "already registered"; pending → informational "already sent", no send; unknown → proceed to create + send).

**Alternatives considered**:
- *Attempt signup and interpret `auth/email-already-in-use`*: cannot tell pending from verified; would also race into unwanted sends. Rejected as the primary mechanism (kept as a defensive fallback mapping if the check races).
- *Mirror registration state in Firestore from the client*: writable-by-client state = spoofable; new storage surface. Rejected.

## D4: "JSON colors, fonts, sizes" vs. existing TypeScript theme modules

**Decision**: Keep theme values in the existing `client/src/theme/{colors,typography,spacing}.ts` modules and extend `colors.ts` with light + dark palettes selected by a single global hook (`client/src/hooks/useThemeColors.ts` wrapping react-native `useColorScheme`). Strings stay JSON (`client/src/constants/strings.json`).

**Rationale**: The constitution supersedes ad-hoc conventions: shared theme values live under `client/src/theme/` and MUST NOT be duplicated (VIII); migrating them to JSON would be unrelated refactoring touching the scaffold delivered by 002 (prohibited by XII). The spec requirement's intent — centralized, non-hardcoded design tokens and strings — is fully satisfied; strings genuinely are JSON today.

**Alternatives considered**:
- *Convert theme modules to JSON*: breaks existing imports, adds loader code, violates XII. Rejected.
- *Per-component dark-mode conditionals*: duplicates palette logic everywhere. Rejected in favor of one hook.

## D5: Environment configuration surface (domain never hardcoded)

**Decision**:
- Client (Expo): `EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN=everest.engineering`, `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_FIREBASE_*` (apiKey/authDomain/projectId/appId), `EXPO_PUBLIC_VERIFICATION_CONTINUE_URL` — read via `process.env.EXPO_PUBLIC_*` (inlined by Expo), documented in `client/.env.example`.
- Server: `EVEREST_EMAIL_DOMAIN` added to the existing typed `loadEnv()` pattern in `server/src/config/env.ts` (required, lowercased, validated like PORT/NODE_ENV are today); documented in `.env.example` at root (functions runtime supplies Admin credentials automatically; local dev uses `GOOGLE_APPLICATION_CREDENTIALS`).

**Rationale**: Expo only inlines `EXPO_PUBLIC_*`; the existing env module gives the same guarantee server-side with testable parsing (mirrors 002's missing-env tests). Defaults live in `.env.example`, never in source.

**Alternatives considered**:
- *app.config.js `extra` via expo-constants*: equivalent but adds indirection not needed while no other runtime config exists. Rejected for now (revisit when config grows).

## D6: Type sharing for the status response

**Decision**: Define `RegistrationStatusResponse` in `server/src/types/http.ts`; mirror a minimal read-only interface in `client/src/features/auth/types.ts`.

**Rationale**: Constitution VI says duplication must not happen "automatically" and to evaluate a shared contract approach first. No shared package/tooling exists yet; introducing one for a 2-field DTO violates XII (unnecessary abstraction). The mirror interface is small, documented here as the deliberate trade-off, and contracts/http-api.md is the single normative reference.

**Alternatives considered**:
- *New shared types package consumed by both apps*: premature infra for this slice. Rejected (revisit when the API surface grows).

## D7: Client→server API access pattern & error surfacing

**Decision**: Feature flow is Component → `useRegistration` hook → feature services (`registrationApi`, `authService`) only; fetch wrapper sets JSON headers, maps non-2xx `{error:{code,message}}` bodies to typed results, and never surfaces raw errors to users. Every user-visible message resolves to a key in `strings.json.register.*` (including mapped Firebase codes such as `auth/network-request-failed`, `auth/too-many-requests`).

**Rationale**: Matches the constitution's preferred data-access chain (IV) and centralized-string rule (VII); typed error unions keep the hook's state machine exhaustive and testable.

**Alternatives considered**:
- *Calling fetch inside the component*: prohibited by IV. Rejected.
- *Global axios/error library*: unnecessary dependency (XII). Rejected.

## D8: Route placement and navigation entry

**Decision**: Register the screen at `/register` via route file `client/app/(auth)/register.tsx` using an Expo Router group `(auth)` reserved for future auth-family routes. Home (`index.tsx`) is unchanged; the quickstart reaches the screen by URL/deep link.

**Rationale**: Group folders organize auth routes without affecting URLs (III). Adding a home-screen button would touch an unrelated delivered feature (002 scope) — prohibited by XII.

**Alternatives considered**:
- *`app/register.tsx` flat route*: works identically but forfeits free grouping for upcoming sign-in/completion routes. Rejected.
