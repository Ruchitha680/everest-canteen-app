# Research: Client & Server Project Scaffold

Feature: specs/002-client-server-scaffold | Date: 2026-08-21

Resolves all technical unknowns from plan.md Technical Context. No NEEDS CLARIFICATION items remain.

## D1 — Dependency management strategy

**Decision**: Keep a single root `package.json` + lockfile holding ALL dependencies (existing Expo/React Native devDeps stay; add express/firebase-functions/firebase-admin + types there).
**Rationale**: Existing CI (`ci.yml`) performs exactly one `npm ci` at repo root and then runs both client and server jobs against that tree; root scripts (`lint:client`, `test:server`, …) already assume root-managed tooling. Zero CI changes needed beyond adding the missing `typecheck:server` script.
**Alternatives considered**: npm workspaces with per-folder manifests — rejected for this scaffold (requires CI rewrite, duplicate installs, more moving parts); revisit only if a future tool genuinely requires isolation.

## D2 — Making `client/` the Expo project root

**Decision**: Add a minimal `client/package.json` (private, `"main": "expo-router/entry"`, convenience scripts, **no dependencies**) plus `client/app.json` and `client/metro.config.js` inside `client/`.
**Rationale**: Expo CLI resolves the project root by walking up from cwd until it finds a directory containing both `package.json` and an Expo config. With those files in `client/`, running `npx expo start` from `client/` makes `client/app/` the natural router directory. Node module resolution walks up to the root `node_modules`, so hoisted dependencies work unchanged — this is Expo's documented monorepo pattern.
**Alternatives considered**: keeping repo root as Expo project root with `EXPO_ROUTER_APP_ROOT=./client/app` env var — rejected (fragile, must be threaded through every script/CI step, breaks editor tooling); placing `app/` at repo root — rejected (violates Constitution III/IV).

## D3 — Web delivery

**Decision**: Metro bundler (`"web": {"bundler": "metro"}` in `client/app.json`) with react-native-web (already installed).
**Rationale**: Metro is the current default and best-supported web path for Expo SDK 57; satisfies Constitution II (single app delivers Web).
**Alternatives considered**: Webpack — deprecated path in modern Expo; separate SPA — prohibited by Constitution II.

## D4 — Server entry points (Cloud Functions + local dev)

**Decision**: Three small entry modules: `src/app.ts` (pure Express assembly via `createApp()`), `src/functions.ts` (exports `api = onRequest(...)` wrapping the app for Firebase Cloud Functions v2), `src/local.ts` (plain `http`/`listen` startup reading PORT for local development).
**Rationale**: Constitution IX requires application assembly separate from startup. The v2 `onRequest` wrapper needs no `body-parser` compatibility shims and supports `nodejs22`. Local dev works without emulator overhead.
**Alternatives considered**: single-file entry with conditional listen — rejected (mixes deploy/runtime concerns); Functions v1 `onRequest` legacy import — rejected (legacy API).

## D5 — Firebase deployment wiring

**Decision**: Add root `firebase.json` with `"functions": {"source": "server", "runtime": "nodejs22", "predeploy": "npm run build:server"}`. Defer `.firebaserc` until a real Firebase project id exists (documented placeholder in quickstart).
**Rationale**: Proves FR-011 deployability wiring cheaply; runtime matches `engines.node >= 22` and CI's Node 22. Deploy itself is explicitly out of scope (spec Assumptions).
**Alternatives considered**: putting firebase.json inside `server/` — rejected (root-level is the conventional deploy root and leaves room for future hosting config without moves — Constitution discourages unnecessary file moves later).

## D6 — Test runner configuration for two environments

**Decision**: Convert root `jest.config.js` into `projects`: `client` project keeps `preset: 'jest-expo'` + jsdom; `server` project uses node `testEnvironment` but reuses the same babel transform (babel-preset-expo strips TS types fine for plain server code). Existing scripts (`test:client` / `test:server` with path filters) continue to work unchanged.
**Rationale**: One test runner, no new transform dependencies; path-filtered scripts select the right project automatically.
**Alternatives considered**: ts-jest or vitest for server — rejected (extra dependencies for zero gain at this scale; violates Principle XII minimalism).

## D7 — HTTP behavior testing

**Decision**: Use supertest against `createApp()` for endpoint contract tests (status 200 shape, unknown-route 404 JSON, content-type), plus focused unit tests for service/env/error-handler units.
**Rationale**: Tests the full layered wiring (route → controller → service) exactly as Constitution XI demands behavior-focused coverage; supertest is the standard minimal tool.
**Alternatives considered**: raw node http injection helpers — rejected (hand-rolled boilerplate); starting real listeners in tests — rejected (slow, port conflicts).

## D8 — TypeScript configuration split

**Decision**: Narrow root `tsconfig.json` to `include: ["client/**/*"]` (keeps ESNext/bundler/DOM settings for RN+web); create `server/tsconfig.json` (CommonJS modules, ES2022 target, Node types, `outDir: dist`, strict). Add root scripts `typecheck:server` (= `tsc --noEmit -p server/tsconfig.json`) and `build:server` (same minus noEmit).
**Rationale**: One compiler can't serve bundler-resolution DOM client code and CommonJS Node code cleanly. CI already calls `npm run typecheck:server` (currently missing — FR-012 fixes that exact gap).
**Alternatives considered**: single config with composite projects — rejected (over-engineering for two apps; harder for contributors).

## D9 — Deferred-directory policy (compliance note)

**Decision**: Do NOT create `client/src/features|hooks|services|types` or `server/src/models` in this scaffold. They appear in later features when they receive real content.
**Rationale**: FR-015 + Constitution IV/XII prohibit empty convention-only folders. The constitution defines the target layout; population follows demand.
**Alternatives considered**: scaffolding all folders with `.gitkeep` — rejected (direct violation).

## D10 — Version alignment

**Decision**: express ^5.x, firebase-functions ^6.x (v2 API), firebase-admin ^12.x, functions runtime `nodejs22`; exact versions resolved by npm install during implementation.
**Rationale**: Aligns with Node ≥22 engines and current stable majors.
**Alternatives considered**: pinning older majors (express 4) — rejected (new code should start on current stable; no legacy constraints exist).

## D11 — Branch strategy

**Decision**: Implementation begins with `git checkout -b feature/client-server-scaffold` from up-to-date `dev`; commits follow the constitution format (e.g., `Implemented client-server folder scaffold`).
**Rationale**: Matches repo history convention (`feature/workflow`) and FR-013; spec dir numbering (002-) is independent of branch name per Spec Kit rules.
**Alternatives considered**: committing directly to `dev` — rejected (violates FR-013).

## D12 — Library boundaries

**Decision**: No new state-management or UI libraries (constitution Scope Boundaries). Shell uses core React Native primitives only; navigation stays expo-router (pre-approved).
**Rationale**: Explicitly out-of-scope list in the constitution; scaffold must not smuggle architecture decisions.
**Alternatives considered**: none viable within governance.
