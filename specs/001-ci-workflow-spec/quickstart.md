# Quickstart: Validating the CI Pipeline End-to-End

Feature: `001-ci-workflow-spec` · Date: 2026-08-21
Runnable scenarios that prove the pipeline behaves per spec. Each scenario seeds one condition and asserts the exact verdict. References: [workflow-contract](./contracts/workflow-contract.md) · [scripts-contract](./contracts/scripts-contract.md) · [data-model](./data-model.md)

## Prerequisites

- Repository pushed to GitHub with Actions enabled
- Branches `dev` and `main` exist; `.github/workflows/ci.yml` merged to both via PR
- Node.js 22 LTS installed locally (for parity commands)
- Client scaffold present (`client/` + contracted npm scripts) — see scripts-contract Greenfield Note

## Scenario A — Clean run is green (baseline)

1. Create branch `ci/baseline` from `dev`; add a trivial change under `client/`.
2. Push, open a Pull Request into `dev`.
3. **Expected**: all seven gates (`typecheck`, `lint`, `format`, `test`, `audit`, `web-build`, `android-config`) run in parallel and pass; `ci-summary` passes; PR shows green / mergeable.

## Scenario B — Type error blocks the gate (FR-007, US-1)

1. On a fresh branch, add `const x: number = "not-a-number";` inside any `client/` TypeScript file.
2. Open/update the PR.
3. **Expected**: `typecheck` fails naming the file/error; `ci-summary` fails; PR blocked. Other gates unaffected by this defect still pass.
4. Remove the line, push → same PR turns fully green.

## Scenario C — Formatting violation fails without modifying files (FR-009)

1. Commit a file with deliberately broken formatting (e.g., collapsed indentation) under `client/`.
2. Open the PR.
3. **Expected**: `format` fails listing the file; **no commit appears on the branch** (nothing was rewritten); `ci-summary` fails.

## Scenario D — Broken Web build blocks merge (FR-012, US-2)

1. In a `client/` module, add `import { nothing } from "./does-not-exist";` in a file reachable from the app entry.
2. Open the PR.
3. **Expected**: `web-build` fails on unresolved import; quality gates may stay green; `ci-summary` fails.

## Scenario E — Invalid Expo config caught cheaply (FR-013, US-3)

1. Set an invalid value in `client/app.json` (e.g., malformed plugin entry or wrong-type field).
2. Open the PR.
3. **Expected**: `android-config` fails at config evaluation; no Gradle/emulator/EAS activity anywhere in logs; zero secrets referenced.

## Scenario F — Docs-only PR skips everything gracefully (FR-015..017, SC-006)

1. Open a PR changing only `README.md`.
2. **Expected**: all seven gates report *skipped*; `ci-summary` passes; overall verdict green.

## Scenario G — Shared-file change forces full validation (FR-016)

1. Open a PR touching only `package-lock.json` (e.g., `npm install --package-lock-only`).
2. **Expected**: every gate runs despite no `client/` change.

## Scenario H — Superseded runs cancel (FR-004, SC-005)

1. While Scenario A's run is in progress, push another commit to the same PR.
2. **Expected**: the older run shows *Cancelled* within seconds of the newer run starting; exactly one active run remains for the PR.

## Scenario I — Audit blocks only on high/critical prod vulns (FR-019)

1. Pin a production dependency with a known high-severity advisory to a vulnerable version.
2. Open the PR.
3. **Expected**: `audit` fails citing the advisory. Repeat with a dev-only or low-severity advisory → `audit` logs the finding but passes.

## Local Parity Check (SC-007)

For any commit, each CI verdict must be reproducible locally:

```bash
npm ci                 # identical install basis as every CI job
npm run typecheck      # = typecheck job
npm run lint           # = lint job
npm run format:check   # = format job
npm run test:coverage  # = test job
npm audit --omit=dev --audit-level=high   # = audit job
npm run build:web      # = web-build job
npm run validate:android  # = android-config job
```

All eight local results must match the corresponding CI check results for the same commit.

## Success Wrap-up

- Scenarios A–I pass ⇒ Stories 1–4 acceptance criteria demonstrated end-to-end.
- Confirm during any scenario: no artifact leaves the runner (no releases, uploads, deployments) — FR-014/SC-004.
