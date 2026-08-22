# Requirements Quality Checklist: Set Up Splash Screen for User and Chef

**Purpose**: Validate the quality of splash screen requirements before planning
**Created**: 2026-08-22
**Feature**: [spec.md](../spec.md)

## Requirement Completeness

- [x] CHK001 - Is the full content of the splash enumerated (logo, wordmark, tagline) with their order? [Completeness, Spec §FR-002]
- [x] CHK002 - Is the post-splash destination route named and its placeholder content defined? [Completeness, Spec §FR-005, FR-007]
- [x] CHK003 - Is retirement of the replaced greeting widget explicitly required (component, styles, tests, strings)? [Completeness, Spec §FR-008, FR-012]

## Requirement Clarity

- [x] CHK004 - Is the display duration a single concrete number rather than "a moment"? [Clarity, Spec §Clarifications Q1, FR-005]
- [x] CHK005 - Is dark-mode behavior stated as a testable rule (per-mode background and ink pairings) instead of "supports themes"? [Clarity, Spec §FR-003, FR-004]
- [x] CHK006 - Is the logo's implementation bounded (one committed asset feeding splash, app icon, and favicon)? [Clarity, Spec §FR-010, Clarifications Q8]

## Requirement Consistency

- [x] CHK007 - Does the splash theme flip stay scoped so the light-dark card's `background` contract is untouched? [Consistency, Spec §Clarifications Q9; 004 spec §Q1]
- [x] CHK008 - Do the no-hardcoding rules cover colors, fonts, sizes, AND user-facing strings equally? [Consistency, Spec §FR-008, FR-009]
- [x] CHK009 - Are the new splash tokens required to exist symmetrically in both palettes per token parity? [Consistency, Spec §FR-003, FR-004]

## Acceptance Criteria Quality

- [x] CHK010 - Can the 2-second handoff be objectively verified (timer start/end observable)? [Measurability, Spec §SC-002]
- [x] CHK011 - Can "no navigation after early unmount" be verified without ambiguity? [Measurability, Spec §SC-003]

## Scenario Coverage

- [x] CHK012 - Are both audiences (User and Chef) covered by one shared launch flow with no side-specific logic? [Coverage, Spec §US1]
- [x] CHK013 - Is back-navigation after handoff specified so the finished splash cannot reappear? [Coverage, Spec §US2-3]

## Edge Case Coverage

- [x] CHK014 - Is unmount-before-timer behavior defined (cancel timer, zero navigations)? [Edge Case, Spec §Edge Cases, FR-006]
- [x] CHK015 - Is rendering-without-provider behavior defined (fail fast via existing contract)? [Edge Case, Spec §Edge Cases]
- [x] CHK016 - Is font-loading-at-launch handled so the splash never shows fallback typefaces? [Edge Case, Spec §Assumptions]

## Dependencies & Assumptions

- [x] CHK017 - Is dependence on the merged scheme-aware theme documented as satisfied (branched from updated dev)? [Dependency, Spec §Clarifications Q7]
- [x] CHK018 - Are branch/commit conventions carried into this card's delivery rules? [Traceability, Spec §FR-012]
