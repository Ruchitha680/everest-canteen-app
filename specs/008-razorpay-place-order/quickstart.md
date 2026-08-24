# Quickstart: Razorpay Checkout & Place Order

**Feature**: 008-razorpay-place-order | **Date**: 2026-08-24

End-to-end validation guide. Implementation details live in
[plan.md](./plan.md) and [tasks.md](./tasks.md); API shapes in
[contracts/http-api.md](./contracts/http-api.md).

## Prerequisites

1. Node 22, npm workspaces at repo root.
2. Razorpay **test-mode** keys available in the dev environment (Infisical):
   - `RAZORPAY_KEY_ID` (`rzp_test_…`)
   - `RAZORPAY_KEY_SECRET`
3. Firebase emulators/credentials already working (auth + Firestore), as for existing features.
4. Menu items seeded (`npm run seed:menu`).
5. A signed-up user on the allowed email domain.

## Run

```bash
npm install                      # picks up new dep react-native-razorpay
npm run build:server             # compile server
npm run typecheck && npm run typecheck:server
npm run test:client && npm run test:server

# Terminal A — API + web client:
npm run dev:server
npm run dev:client               # Expo; press w for web

# Terminal B — Android payment testing (dev build; NOT Expo Go):
cd client && npm run android     # expo run:android (prebuilds native module)
```

> ⚠️ Payment flows require a **development build** on Android. In Expo Go or on
> web-only runs, use Web checkout (browser) for happy-path QA.

## Scenarios

### S1 — Totals & button (US1)

1. Sign in → add 1× item to cart from Menu.
2. Cart shows `Total · 1 item` (singular) and `₹<price>.00`; button reads `Place Order · ₹<price>.00`.
3. Increment one item to qty 2 → label flips to `Total · 2 items`; both amounts update identically.
4. Empty the cart (remove all) → Place Order becomes disabled with existing disabled styling.
5. Toggle OS dark mode → total band uses soft dark accent, amounts/button unchanged colors-wise.

### S2 — Happy path: pay & see Active order (US2)

1. Populate cart → tap `Place Order · ₹X.XX`.
2. Razorpay sheet opens showing exactly ₹X.XX (INR).
   - Web: complete via test card `4111 1111 1111 1111`, any future expiry/CVV, mock-bank **Success**.
   - Android: UPI VPA `success@razorpay`.
3. Sheet closes → app clears cart, switches to the **Active** tab.
4. Active list top card shows: `ORD-####`, `Today · <local time>`, `Confirmed` badge, lines like `2× Egg & Veggie Plate` with amounts, and `Total ₹X.XX` matching what was paid.
5. Fully quit and reopen the app → same order still listed (persistence).

### S3 — Cancelled payment (US3a)

Tap Place Order → close/dismiss the sheet mid-flow.
Expect: message "Payment cancelled" (strings-driven), **no** Active-order entry, cart contents and quantities unchanged, retry works normally.

### S4 — Failed payment (US3b)

Retry with UPI VPA `failure@razorpay` (or mock-bank **Failure**).
Expect: "Payment failed" message, no order created, cart intact.

### S5 — Invalid/tampered result (US4)

```bash
TOKEN=<valid firebase id token>
curl -s -X POST http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"razorpayOrderId":"order_FAKE","razorpayPaymentId":"pay_FAKE","razorpaySignature":"deadbeef"}'
# → {"error":{"code":"VALIDATION","message":"Invalid payment signature"}}
```

Then `GET /api/v1/orders` with the same token → order count unchanged.

### S6 — Stale/unavailable item guard (edge case)

While a valid cart exists, hide/delete its menu item server-side, then tap Place Order.
Expect: clean error (404/409 mapped to a friendly message), no sheet, no charge, cart intact.

## Definition of validated

All six scenarios pass on **Web and Android**, plus full gate suite green:
`npm run test:client`, `npm run test:server`, `npm run typecheck`,
`npm run typecheck:server`, lint/format checks for both sides. Existing cart,
Menu, and Tickets tests remain untouched and passing (spec SC-007).
