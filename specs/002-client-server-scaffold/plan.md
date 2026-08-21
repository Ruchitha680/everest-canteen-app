# Implementation Plan: Client & Server Project Scaffold

**Branch**: `002-client-server-scaffold` | **Date**: 2026-08-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-client-server-scaffold/spec.md`

## Summary

Establish the canonical repository layout mandated by the constitution: a runnable
React Native + Expo client under `client/` targeting Android and Web only, and a
Firebase Cloud Functions–hosted Express backend under `server/` with the full layered
structure (routes → controllers → services → external systems). Work starts from a new
feature branch off `dev`; one vertical slice per side proves every layer end-to-end
(a themed client shell screen; an `/api/status` endpoint traversing all server layers).
All existing root-level quality gates keep working, including CI's currently-missing
`typecheck:server`.

## Technical Context

**Language/Version**: TypeScript (strict mode) on both sides; Node.js 22 (root `engines.node >= 22`; CI pins 22); Expo SDK 57 / React Native 0.86 / React 19 (already present in root `package.json`)

**Primary Dependencies**: Client — expo, expo-router, react-native-web, expo-status-bar, react-native-safe-area-context (all pre-installed at root). Server — express ^5, firebase-functions ^6 (v2 `onRequest`), firebase-admin ^12 (peer of firebase-functions). Dev/test — jest ~29.7 + jest-expo, supertest + @types/supertest, @types/express, @types/node, typescript-eslint, prettier (existing)

**Storage**: None in this scaffold. `models/` is deliberately deferred until the first real data entity exists (FR-015 forbids empty convention folders)

**Testing**: Jest multi-project config at root — `client` project: jest-expo preset, jsdom environment; `server` project: node environment reusing the same babel transform; supertest for behavior-level HTTP tests. TDD (RED → GREEN → REFACTOR) is mandatory (Principle X)

**Target Platform**: Client — Android (Expo managed workflow, emulator/device) + Web (Metro bundler via react-native-web); iOS excluded. Server — Firebase Cloud Functions runtime `nodejs22` + local Node HTTP startup for development

**Project Type**: Two-app repository scaffold (cross-platform mobile+web client; function-hosted web service)

**Performance Goals**: Status endpoint responds < 1s locally (SC-002); client shell renders without errors on Android and Web (SC-001)

**Constraints**: Single root install/lockfile (CI runs one `npm ci`); zero iOS artifacts; zero committed secrets (env-based config only, FR-014); route files routing-only (FR-004); directories created only with real content (FR-015)

**Scale/Scope**: 2 applications, ~30 new source/config files, 1 HTTP endpoint, 1 screen, README update; no business features

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server separation | ✅ PASS | Disjoint `client/` vs `server/`; no secrets client-side; no UI server-side. Flow: Client → API → Controller → Service → External |
| II. Platform scope Android + Web | ✅ PASS | `app.json` restricts platforms to android+web; web via react-native-web in the single app; no separate web app; zero iOS files |
| III. Expo Router / routing-only `app/` | ✅ PASS | `client/app/` contains `_layout.tsx` + `index.tsx` only; index delegates to `src/components/Greeting` |
| IV. Feature-based architecture | ✅ PASS | No feature folders created yet (nothing to place); global component/theme/constants locations established instead; deferral documented |
| V. Component convention | ✅ PASS | `Greeting.tsx` + `Greeting.styles.ts` + `Greeting.test.tsx` side-by-side; no barrel `index.ts` |
| VI. Strict TypeScript / type centralization | ✅ PASS | Root config stays strict for client; dedicated `server/tsconfig.json` strict for Node; shared server types in `server/src/types/http.ts`; no duplicated types |
| VII. Centralized strings | ✅ PASS | `client/src/constants/strings.json` is the single source consumed by the shell |
| VIII. Theme + responsive web | ✅ PASS | `client/src/theme/{colors,spacing,typography}.ts` single-sourced; shell uses flex layout valid on web + Android |
| IX. Backend layered architecture | ✅ PASS | All listed layers populated with real content except `models/` (deferred with rationale — not an empty folder); `app.ts` assembly separate from `functions.ts`/`local.ts` startups |
| X. TDD non-negotiable | ✅ PASS | Every story phase begins with failing-test tasks (RED) before implementation (GREEN) |
| XI. Testing standards | ✅ PASS | Behavior-focused: supertest HTTP contract tests; render tests; edge cases (unknown route, missing env) included |
| XII. Code quality / simplicity | ✅ PASS | Minimal dependency additions; no new state/UI libraries; no unrelated refactoring |
| XIII. Security | ✅ PASS | Env vars + `.env.example` placeholders only; gitignore extended for `.env`, `dist/`, coverage |

Post-design re-check (after Phase 1 artifacts): **PASS** — design introduces no deviations; deferred directories documented in research.md D9.

## Project Structure

### Documentation (this feature)

```text
specs/002-client-server-scaffold/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── http-api.md
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
client/                          # Expo project root (own minimal package.json; deps hoisted at repo root)
├── package.json                 # private; main=expo-router/entry; start/android/web scripts
├── app.json                     # name/slug; platforms: android, web; web.bundler=metro; android.package
├── metro.config.js              # getDefaultConfig, monorepo-safe
├── app/                         # ROUTING ONLY (Constitution III)
│   ├── _layout.tsx              # Stack + StatusBar
│   └── index.tsx                # home route → <Greeting/>
└── src/
    ├── components/Greeting/
    │   ├── Greeting.tsx
    │   ├── Greeting.styles.ts
    │   └── Greeting.test.tsx
    ├── constants/
    │   └── strings.json         # centralized user-facing strings (VII)
    └── theme/
        ├── colors.ts            # (VIII)
        ├── spacing.ts
        └── typography.ts
# Deferred until real content exists (FR-015): src/features/*, src/hooks/,
# src/services/, src/types/

server/
├── tsconfig.json                # Node CJS strict config (separate from root client config)
└── src/
    ├── app.ts                   # createApp(): registers middleware + routes (IX)
    ├── functions.ts             # Cloud Functions v2 onRequest export ("api")
    ├── local.ts                 # local dev startup (http listen, PORT)
    ├── config/
    │   └── env.ts               # fail-fast environment loader
    ├── controllers/
    │   └── statusController.ts
    ├── routes/
    │   └── index.ts             # mounts GET /api/status
    ├── services/
    │   └── statusService.ts
    ├── middleware/
    │   └── errorHandler.ts      # 404 JSON + centralized error handler
    ├── types/
    │   └── http.ts              # StatusResponse, ApiError
    ├── utils/
    │   └── responses.ts
    └── (*.test.ts beside each unit — TDD)
# Deferred until first entity (FR-015): models/

firebase.json                    # functions.source="server", runtime nodejs22, predeploy build
```

Repository-root changes: `package.json` gains `typecheck:server`/`build:server` scripts + server deps (CI already invokes `typecheck:server`); root `tsconfig.json` narrows to `client/**` (server gets its own config); `jest.config.js` becomes a two-project config; `.gitignore` extended.

**Structure Decision**: Two-application layout exactly matching Constitution Principles I–IX — `client/` is its own Expo project root so Expo CLI resolves `client/app/` naturally while dependencies stay hoisted in the single root lockfile; `server/` keeps Express app assembly independent from both the Cloud Functions entry and the local-dev entry, satisfying Principle IX's startup-separation rule.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

None — no violations detected in initial or post-design checks.
