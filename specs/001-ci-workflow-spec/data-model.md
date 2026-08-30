# Phase 1 Data Model: CI Workflow (Client Validation)

Feature: `001-ci-workflow-spec` · Date: 2026-08-21
Entities extracted from the spec's Key Entities section, with fields, validation rules (mapped to functional requirements), and state transitions.

---

## Entity: Workflow Run

One execution of the CI pipeline for a specific commit and trigger source.

| Field | Type | Notes / Validation |
|-------|------|--------------------|
| run id | platform identifier | assigned by the runner platform; unique per execution |
| commit SHA | git SHA | the exact code state validated; immutable after start |
| trigger source | enum: `pull_request` \| `push` \| `manual` | determines change-detection mode (FR-015): PR ⇒ path-filtered; push/manual ⇒ full set |
| branch / PR ref | string | PRs use the merge ref (`refs/pull/<n>/merge`); pushes use `refs/heads/<branch>` restricted to `dev`, `main` (FR-002) |
| concurrency group | string | `ci-<ref>`; membership is exclusive per group (FR-004) |
| overall status | derived | aggregation of all Check results via ci-summary (FR-018) |

**State transitions**

```text
(queued) ──runner available──▶ (in_progress) ──all checks concluded──▶ success
                                     │                                  ▲
                                     │ newer run starts in same         │ every required check
                                     │ concurrency group                │ passed or skipped-by-design
                                     ▼                                  │
                               (cancelled) ─────────────────────────────┘? No:
                               cancelled runs never become success;
                               a NEW run performs the validation.
(in_progress) ──any required check fails──▶ failure   (terminal)
```

Validation rules: at most one active run per concurrency group (SC-005); a run MUST NOT deploy/publish anything while transitioning to any state (FR-014).

---

## Entity: Check (Validation)

A single gated verification inside a run. One Check ≡ one pipeline job ≡ one contracted npm script.

| Field | Type | Notes / Validation |
|-------|------|--------------------|
| name | enum (canonical, = job id) | `typecheck` \| `lint` \| `format` \| `test` \| `audit` \| `web-build` \| `android-config` \| `ci-summary` |
| workflow run | reference → Workflow Run | parent run |
| relevance | derived from Change Set + trigger | `required` \| `skipped-by-design` (FR-015/016/017); push/manual always `required` |
| result | enum: `pending` → `pass` \| `fail` \| `skipped-by-design` \| `cancelled` | exactly one terminal value |
| evidence | log output | names the failing rule/test/file; never echoes secrets (FR-020) |

**State transitions**

```text
(pending) ──job started──────────────▶ (running) ──script exit 0──▶ pass
                                             └──script exit ≠ 0──▶ fail
(pending) ──relevance = skipped-by-design─▶ skipped-by-design      (never fails run, FR-017)
(running) ──parent run cancelled──────────▶ cancelled             (treated as failure by ci-summary)
```

Validation rules: each Check maps 1:1 to a named npm script (FR-021); `format` must not modify files — check-only mode only (FR-009); `test` enforces coverage thresholds solely when the project declares them (FR-011); `audit` blocks only on high/critical production findings (FR-019); `android-config` excludes native compile/signing/EAS (FR-013).

---

## Entity: Change Set

The set of file paths modified relative to the comparison base; input to relevance evaluation.

| Field | Type | Notes / Validation |
|-------|------|--------------------|
| base | git ref | PR events: merge base with target branch; push/manual: N/A (full set forced) |
| paths | list of file paths | computed by the detect mechanism (R1) |
| filter matches | map: `client`→bool, `shared`→bool | `client`: `client/**`; `shared`: root manifests, lockfiles, `.github/workflows/**`, root tool configs, Expo config (R10, FR-016) |

**Derivation rule (relevance evaluation)**

```text
trigger ∈ {push(dev|main), manual}          ⇒ every Check required
trigger = pull_request:
    shared matches                          ⇒ every Check required        (FR-016)
    client matches, shared not              ⇒ every Check required        (client-only scope)
    neither matches (docs-only, empty diff) ⇒ every gate skipped-by-design (FR-017, SC-006)
```

Edge handling: zero-file diffs evaluate as "no relevant changes" without failing (spec Edge Cases); force-pushes recompute against the new merge base.

---

## Entity: Protected Branch

A shared branch whose merge restrictions consume Check results.

| Field | Type | Notes / Validation |
|-------|------|--------------------|
| name | enum: `dev` \| `main` | the only protected branches in scope |
| requires pull request | boolean = true | no direct pushes permitted, including maintainers/administrators (clarified decision) |
| required checks | list of check names | minimally `ci-summary`; optionally each gate name |
| up-to-date requirement | boolean | recommended true for `main`, optional for `dev` |

**Lifecycle**: configured manually by maintainers (out of implementation scope — spec Assumptions); this entity documents what the pipeline must expose so protection can bind to it.

---

## Entity: Required Check

The binding between a Protected Branch and a Check name that must be green before merge.

| Field | Type | Notes / Validation |
|-------|------|--------------------|
| check name | string (= Check.name) | stable across runs; renaming breaks protection bindings — treat as API |
| satisfied by | Check result | `pass` satisfies; `fail`/`cancelled` blocks merge; `skipped-by-design` does not block (FR-017) |

**Rule**: the set of required checks maps 1:1 to the pipeline's gates (spec Key Entities); `ci-summary` exists so branch protection can track ONE aggregate instead of seven volatile names.

---

## Relationship Overview

```text
Protected Branch 1──* Required Check *──1 Check (by name)
Workflow Run 1──* Check
Change Set *──1 Workflow Run (input to relevance evaluation)
Workflow Run *──1 Concurrency Group (exclusive membership)
```
