# Clavis Design System & UX Implementation Pack

**Place this entire folder at the root of the Clavis Desktop repository.**
The folder name may remain `Clavis-Design-System-Implementation-Pack`.

This pack coordinates two repositories:
- Desktop: https://github.com/assadigit/Clavis
- Mobile: https://github.com/assadigit/Clavis-mobile

## Mandatory execution order

1. Complete Desktop Sessions D0–D5 end-to-end.
2. Obtain owner review/acceptance of desktop screenshots and verification report.
3. Only then begin Mobile Sessions M0–M4.
4. Finish with cross-platform parity and handoff.

Do not work on Desktop and Mobile simultaneously. Mobile work is a separate programme and must adapt the shared visual language to native mobile interaction patterns.

## Start here

1. Read `GENERAL_RULES/AGENT_OPERATING_RULES.md`.
2. Read `SPECS/00_MASTER_PLAN.md`.
3. Read the relevant repository's own `AGENTS.md`, README, spec, decisions, handoff, build log and testing docs.
4. Start with `SPECS/sessions/D0_DESKTOP_AUDIT.md`.
5. Never start a later session until the current session's checkpoints and exit criteria are satisfied.

## Package contents

- `SPECS/`: master plan and focused session agendas/checkpoints.
- `VISUAL_CONCEPTS/`: visual reference images. These are direction-setting references, not pixel-perfect or implementation-authoritative specifications.
- `TESTS/`: automated, manual, accessibility, VLM and regression verification protocols.
- `GENERAL_RULES/`: global engineering, security, design and agent instructions.

## Credentials

The owner will provide credentials separately for the relevant session. Never request, print, commit, persist in logs, screenshots or documentation, or place credentials in this pack. Use only the minimum permissions required. Never place tokens in command-line arguments if a safer environment/secret mechanism is available.

## Important repository facts verified during pack preparation

Desktop currently uses Go + Wails v3 and React + TypeScript + Vite. Its current design-token source is `frontend/src/design-tokens.css`. Its development guide documents token lint, contrast checks, axe tests, frontend tests and Go tests.

Mobile currently uses Expo + React Native + TypeScript + NativeWind. It has a dedicated `packages/tokens` package and existing token/contrast tooling. Its specification declares strict desktop-compatible data serialization, AES-256-GCM at rest, manual import/export as the only sync, and a redaction boundary as fixed invariants.

The repositories evolve. These facts are an orientation only. Re-read the live repository files at the start of each programme and treat the repository's current instructions as authoritative.
