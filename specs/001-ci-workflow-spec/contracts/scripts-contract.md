# Contract: npm Script Interface

Feature: `001-ci-workflow-spec` · Status: binding for `/speckit.tasks` and implementation

> **⚠️ SUPERSEDED IN PART — 2026-08-21 (stakeholder scope revision)**: The implemented script set is `typecheck`, `lint:client`, `format:check:client`, `test:client`, `lint:server`, `format:check:server`, `test:server` (scoped to `client/` and `server/`). The root-wide `lint`, `format:check`, `test`/`test:coverage` scripts and the build/audit scripts (`build:web`, `validate:android`) were **removed**. The no-ad-hoc-commands rule (FR-021) and local/CI parity (SC-007) remain binding.

The seven named scripts the CI pipeline invokes (FR-021). These live in the root `package.json` and are the ONLY sanctioned way the workflow executes project checks — no ad-hoc commands in YAML. Every script must behave identically locally and in CI (SC-007).

## Script Definitions

| Script | Command | Gate | Exit-code semantics |
|--------|---------|------|---------------------|
| `typecheck` | `tsc --noEmit` | `typecheck` | 0 = no type errors; ≠ 0 fails run (FR-007) |
| `lint` | `eslint .` (project's existing ESLint flat config) | `lint` | 0 = clean; ≠ 0 on any error-level finding (FR-008) |
| `format:check` | `prettier --check .` | `format` | 0 = all formatted; ≠ 0 lists violations, modifies nothing (FR-009) |
| `test` | `jest` | — (local convenience) | 0 = all tests pass (FR-010) |
| `test:coverage` | `jest --coverage` | `test` | 0 = tests pass AND declared thresholds met; ≠ 0 otherwise. Thresholds come solely from jest config `coverageThreshold`; absent config ⇒ coverage reported, non-blocking (FR-011) |
| `build:web` | `expo export --platform web` | `web-build` | 0 = production web bundle produced into `dist/` (discarded); ≠ 0 on any bundling/import/config failure (FR-012) |
| `validate:android` | `expo-doctor && expo config --type public && expo export --platform android --output-dir .ci-android-bundle` | `android-config` | 0 = config sane + Android-target JS bundle produced (discarded); ≠ 0 on doctor/config/bundle failure (FR-013) |

## Rules

1. **Single source of truth**: pipeline jobs call exactly `npm ci` then one contracted script. Tool flags live in the script, not the YAML.
2. **No new lint/format rules** may be introduced by this contract — scripts consume the project's existing configurations (FR-008).
3. **Read-only guarantee**: none of these scripts may write outside throwaway build output (`dist/`, `.ci-android-bundle/`, jest cache); `format:check` and `typecheck` write nothing.
4. **Zero secrets**: no script may require environment credentials (FR-020).
5. **Engine expectation**: Node.js 22 LTS; scripts may assume it but should not hard-fail on patch differences.

## Greenfield Note

The repository has no `package.json` yet. The implementing change set MUST create these scripts alongside (or before) the client scaffold so the workflow is never red due to a missing script. Until `client/` exists with real code, scripts operate on an empty-but-valid project and pass trivially — path filters (`client/**`, shared files) keep gates from running on docs-only changes meanwhile.

## Future Extensions (non-binding)

Server-side equivalents (`server:*` scripts) belong to a future server-CI workflow per FR-022; they MUST NOT be added to this contract or invoked by `ci.yml`.
