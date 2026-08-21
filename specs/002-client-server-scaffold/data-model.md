# Data Model: Client & Server Project Scaffold

Feature: specs/002-client-server-scaffold | Date: 2026-08-21

The scaffold introduces no persistent storage (Constitution IX `models/` deferred per FR-015 until a real entity exists). These are the in-memory/config/data shapes owned by the vertical slices.

## StatusResponse *(server, produced by statusService)*

| Field          | Type   | Rules |
|----------------|--------|-------|
| `status`       | string | Literal `"ok"` for this scaffold |
| `service`      | string | Constant `"e-canteen-api"` |
| `timestamp`    | string | ISO 8601 UTC instant of response construction (`new Date().toISOString()`) |
| `uptimeSeconds`| number | Process uptime ≥ 0, seconds with fraction |

Used by: US3 → serialized by `GET /api/status` (see contracts/http-api.md). Type lives in `server/src/types/http.ts`.

## ApiError *(server, error envelope)*

| Field            | Type   | Rules |
|------------------|--------|-------|
| `error.code`     | string | Closed set for this scaffold: `"NOT_FOUND"`, `"INTERNAL"` |
| `error.message`  | string | Human-readable, non-sensitive; never includes stack traces |

Produced by `server/src/middleware/errorHandler.ts`; consumed by every error response. Type lives in `server/src/types/http.ts`.

## EnvironmentConfig *(server, loaded at startup)*

| Key        | Type    | Rules |
|------------|---------|-------|
| `port`     | number  | From `PORT`; default `3000`; must be a valid port number if provided |
| `nodeEnv`  | string  | From `NODE_ENV`; default `"development"`. Fail-fast rule: an explicitly provided but invalid required value MUST abort startup naming the variable |

Loaded once by `server/src/config/env.ts`; placeholders documented in `server/.env.example`. Never contains real secrets.

## StringsCatalog *(client, static JSON)*

| Path            | Value (initial)                  | Rules |
|-----------------|----------------------------------|-------|
| `app.title`     | `"Everest Canteen"`              | Single-sourced user-facing strings only — no dynamic values/secrets (Constitution VII) |
| `home.greeting` | `"Welcome to Everest Canteen"`   | Rendered by the shell screen |
| `home.subtitle` | `"Fresh food from your campus canteen"` | Rendered under the greeting |

Lives at `client/src/constants/strings.json`; components import values from here, never inline duplicates.

## ThemeTokens *(client, design tokens)*

| Token group | Contents (initial baseline) |
|-------------|------------------------------|
| `colors`    | brand primary/secondary, background, text primary/secondary |
| `spacing`   | xs/s/m/l scale |
| `typography`| base font sizes/weights |

Single source under `client/src/theme/*.ts`; component styles consume tokens and MUST NOT hardcode duplicates (Constitution VIII). Exact hex/values chosen during implementation; changing branding is out of scope later (constitution Scope Boundaries).

## Relationships

- `statusController` composes one `StatusResponse` via `statusService`.
- `errorHandler` emits `ApiError` envelopes for any unmatched route/unhandled fault.
- Client shell consumes `StringsCatalog` + `ThemeTokens` only — no client/server shared types exist in this scaffold (contract duplication avoided per Constitution VI).

## State transitions

None — all slices are stateless.
