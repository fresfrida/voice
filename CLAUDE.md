# Voice (page reader), hackathon project

Collaboration: solo

- Spec: `docs/BUILD-PROMPT.md` (the Owner's build prompt, verbatim). Plan: `plan/hackathon.md`.
- Architecture: `docs/ARCHITECTURE.md`. Design: `docs/DESIGN.md`. Decisions: `docs/DECISIONS.md`.
  Status: `docs/KANBAN.md`, `docs/HANDOFF.md`.
- Branching: light. Work on `event/voice`; main changes only through the Owner's merge approval.
- The repo is private. Making it public needs the Owner's explicit yes.
- Secrets: `.env.local` only. Never commit it or `dist/` (the bundle contains the key).
