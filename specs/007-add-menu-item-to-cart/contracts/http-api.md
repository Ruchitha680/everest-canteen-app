# HTTP API Contract: Cart Items

**Feature**: 007-add-menu-item-to-cart | **Date**: 2026-08-23

One new endpoint. Existing routes (`/api/status`, `/api/v1/auth/*`, `/api/users/register`) are unchanged. Normative for `server/src/{middleware,services,controllers,routes}` and `client/src/features/cart/services/cartApi.ts`.

## Authentication (applies to this endpoint)

`Authorization: Bearer <Firebase ID token>` is mandatory. The server verifies the
token with the Admin SDK and derives `uid`; carts are always addressed by that uid.
Failures short-circuit before any cart logic:

```json
{ "error": { "code": "UNAUTHORIZED", "message": "Sign in to continue" } }
```

(401 — missing header, non-Bearer scheme, malformed JWT, expired, or revoked.)

## POST /api/v1/cart/items

Adds one unit of an available menu item to the caller's cart. Adding an item already
in the cart increments its quantity; no duplicate entries are ever created.

**Request**

| Field | In | Type | Rules |
|-------|----|------|-------|
| Authorization | header | string | `Bearer <ID token>`, required |
| itemId | body | string | Required after trim, non-empty |

```json
{ "itemId": "breakfast-masala-maggi" }
```

**Responses**

`200 OK` — saved; returns the full updated cart:

```json
{
  "cart": {
    "items": [
      { "itemId": "breakfast-masala-maggi", "name": "Masala Maggi",
        "unitPrice": 45, "qty": 2 }
    ],
    "updatedAt": 1755937200000
  }
}
```

`400 Bad Request` — body validation failed before auth-independent work:
`{ "error": { "code": "VALIDATION", "message": "itemId is required" } }`
(Note: auth runs first; a valid route hit without a body yields 401 before 400.)

`401 Unauthorized` — see Authentication above.

`404 Not Found` — itemId has no document under `menuItems`:

```json
{ "error": { "code": "NOT_FOUND", "message": "<human-readable>" } }
```

`409 Conflict` — item exists but `available: false`:

```json
{ "error": { "code": "CONFLICT", "message": "<human-readable>" } }
```

`500 Internal Server Error` — Firestore/unknown failure; cart untouched:

```json
{ "error": { "code": "INTERNAL", "message": "Internal server error" } }
```

**Error-code union addition**: `'UNAUTHORIZED'` joins the existing union on both
server (`types/http.ts`) and client (`apiClient.ts`). No other codes change.

## Client handling map (strings.json → user copy)

| ApiError.code | strings.json key | Copy intent |
|---------------|------------------|-------------|
| `CONFLICT` | `cart.errors.unavailable` | item just sold out |
| `NOT_FOUND` | `cart.errors.notFound` | item no longer on the menu |
| `UNAUTHORIZED` | `cart.errors.auth` | session ended, sign in again |
| `NETWORK` | `cart.errors.network` | connection trouble, try again |
| anything else / 500 | `cart.errors.network` | generic retry line |

All failures also roll back the optimistic stepper bump (spec FR-5).
