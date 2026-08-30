# Research: Razorpay Checkout & Place Order

**Feature**: 008-razorpay-place-order | **Date**: 2026-08-24
All Technical Context items were known from the repo; research resolved the
integration decisions below. No `NEEDS CLARIFICATION` markers remain.

## R1. Android native package

- **Decision**: use `react-native-razorpay@^3.0.0` (Razorpay's official wrapper).
- **Rationale**: v3.0.0 (Apr 2026) ships TurboModule codegen + old-arch fallback and is the only official native option; peer deps accept RN ≥0.66 / React ≥16.8 so it installs under RN 0.86 / React 19. Autolinking handles Gradle — no manifest edits, no Expo config plugin needed.
- **Alternatives considered**:
  - `razorpay-react-native` — **does not exist** on npm (404); name ruled out.
  - WebView-hosted checkout.js on Android — rejected: worse UX (no native sheet), and Constitution II restricts WebView to cases that genuinely require it; a first-class native module exists.
  - Web-only payments — rejected by stakeholder; Android is a primary platform.

## R2. Expo integration mode

- **Decision**: development build (`npx expo prebuild` implicit via `npm run android` → `expo run:android`); Expo Go unsupported for payment flows.
- **Rationale**: any native module requires compiled native code; the repo already uses CNG-friendly scripts (`android: expo run:android`). Document in quickstart so QA doesn't attempt Expo Go.
- **Risk note**: Razorpay's own test matrix tops out at RN 0.83/Expo 54; RN 0.86 works per its runtime architecture detection but budget time for a first-build smoke test during implementation.

## R3. Web checkout delivery

- **Decision**: inject `https://checkout.razorpay.com/v1/checkout.js` once via a cached, promise-based loader (guard on existing script tag), then `new window.Razorpay(options).open()` with a server-created `order_id`; use `handler` for success and `modal.ondismiss` for cancel.
- **Rationale**: official standard integration for SPAs; `.open()` runs inside the Place Order press handler (user gesture) as required; no npm web-checkout package exists.
- **Alternatives considered**: redirect/callback_url flow — rejected: full-page navigation loses SPA state and bypasses `handler`.

## R4. Platform split seam

- **Decision**: one internal interface `openCheckout(options): Promise<CheckoutResult>` in `features/payments/services/razorpayCheckout.ts`; Android branch dynamically imports `react-native-razorpay` (`Promise` API), web branch loads checkout.js. Result union: `{ kind: 'success', ... } | { kind: 'cancelled' } | { kind: 'failed', message }`.
- **Rationale**: callers (OrdersScreen handler) stay platform-agnostic; dynamic import keeps the TurboModule out of the web bundle where it cannot load.
- **Alternatives considered**: `.native.tsx`/`.web.tsx` platform files — rejected: unnecessary; a plain `Platform.OS` branch inside one service file is smaller and fully testable.

## R5. Server-side amount authority & currency math

- **Decision**: checkout-session endpoint receives item ids + quantities only; service re-reads current prices from Firestore `menuItems/{id}`, rejects missing/unavailable/stale items, converts rupee integers ×100 to integer paise, and creates the provider order with that amount. Client totals are display-only.
- **Rationale**: closes price-tampering and stale-cart holes (spec FR-011, FR-023); integer-paise math avoids floating-point drift (edge case requirement).
- **Alternatives considered**: trusting client-computed total — prohibited by spec FR-011.

## R6. Payment verification

- **Decision**: after checkout success the client posts `{razorpayOrderId, razorpayPaymentId, razorpaySignature}` to the server, which recomputes `HMAC_SHA256(key_secret, order_id + "|" + payment_id)` (lowercase hex) and compares with `crypto.timingSafeEqual`. Only a match persists an Order.
- **Rationale**: this is Razorpay's canonical verification for the standard checkout; because our server created the order with the authoritative amount, signature validity transitively binds the paid amount to the cart-derived amount. Timing-safe compare prevents oracle attacks.
- **Alternatives considered**: additionally calling `GET /v1/orders/:id` to cross-check status/currency — deferred as hardening; adds latency without closing a real gap while the secret is server-only.

## R7. Server ↔ Razorpay transport

- **Decision**: direct REST `POST https://api.razorpay.com/v1/orders` with HTTP Basic auth (`key_id`:`key_secret`) using global `fetch`; NO `razorpay` npm SDK on the server.
- **Rationale**: single endpoint used; Constitution XII prefers no unnecessary dependencies; fetch is already the established outbound pattern.
- **Alternatives considered**: official Node SDK — rejected for one call site; adds dep weight with no benefit.

## R8. Order persistence model

- **Decision**: top-level Firestore collection `orders`, auto-id documents carrying owning `uid`; listing queries `where('uid','==',uid)` then sorts by `createdAt` descending **in memory**.
- **Rationale**: matches the flat `carts/{uid}` precedent; canteen-scale histories make in-memory sorting fine and avoid provisioning a composite `(uid, createdAt desc)` index; snapshots decouple past orders from live menu edits (spec Key Entities).
- **Alternatives considered**: per-user subcollection `users/{uid}/orders/*` — viable, but diverges from the carts precedent without measurable benefit at this scale.

## R9. ORD-#### reference minting

- **Decision**: random uniform integer 1000–9999 generated in the service; on write-collision (unique constraint check within the same transaction/retry loop) regenerate, max bounded retries before failing cleanly.
- **Rationale**: satisfies the ORD-2633-style format with zero coordination; collision odds are negligible at canteen volume and retries bound worst-case latency.
- **Alternatives considered**: sequential counter document — rejected: write contention hot-spot for zero user-visible gain.

## R10. Auth token plumbing

- **Decision**: extend `SessionContext` with `uid` + `getIdToken()` (Firebase JS SDK `currentUser.getIdToken()`), and extend `apiClient.request` to attach an optional Bearer token; feature services pass it per call. Stakeholder-approved.
- **Rationale**: all three endpoints reuse the existing `requireAuth` middleware; keeps API-call construction out of components (Constitution IV) and aligns with spec 006's anticipated direction.
- **Alternatives considered**: reading Firebase directly from each feature service — rejected: duplicates infra access (Constitution IV prohibits).

## R11. Public key distribution

- **Decision**: server returns `keyId` inside the checkout-session response; client holds no Razorpay env var.
- **Rationale**: single source of truth; rotating keys needs no client release; client stays free of payment config entirely.
- **Alternatives considered**: `EXPO_PUBLIC_RAZORPAY_KEY_ID` env var — rejected: redundant second source.

## R12. Test-mode QA data (for quickstart)

- Cards: `4111 1111 1111 1111` (Visa success path), mock bank page Success/Failure buttons, OTP ≥4 digits passes.
- UPI VPAs: `success@razorpay` → success; `failure@razorpay` → failure.
- Cancel path: close the sheet/modal mid-flow.
- Tamper path: replay confirm endpoint with an altered signature → expect 400 and zero new orders.

## Sources

- npm/GitHub: react-native-razorpay v3.0.0 (TurboModule support, Promise API, Expo notes)
- razorpay.com/docs/api/orders/create (endpoint, Basic auth, paise amounts, response shape)
- razorpay.com/docs standard web integration (checkout.js options, handler, modal.ondismiss)
- razorpay.com/docs React Native Android integration (options shape, order_id flow)
- razorpay.com/docs test card / test UPI details
