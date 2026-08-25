# AGENTS.md

Guidance for AI coding agents working in this repository.

<!-- SPECKIT START -->
- Active feature plan: specs/011-order-cleanup/plan.md
- Active feature plan: specs/010-ticket-lifecycle-management/plan.md
<!-- SPECKIT END -->

## Project Conventions

- Engineering principles: `.specify/memory/constitution.md` (supersedes all ad-hoc practices).
- Spec Kit workflow: specify → clarify → plan → tasks → implement; feature docs live under `specs/<NNN-feature>/`.
- Client: `client/` (React Native + Expo + React Native Web + TypeScript; Android + Web only; routing-only `client/app/`, features under `client/src/features/`, shared components under `client/src/components/`, theme under `client/src/theme/`, strings in `client/src/constants/strings.json`).
- Server: `server/` (Node.js + TypeScript + Express on Firebase Functions; layered routes → controllers → services → external integrations).
- Quality gates before done: `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`, lint + format checks for both sides.
