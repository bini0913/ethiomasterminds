

## Administration command center — responsive visual foundation
- [ ] **Shared admin command-center shell** — Extreme Admin and the active Network Super Admin route use a consistent deep-navy authority rail, contextual top bar, current-location state, responsive mobile drawer, touch-safe controls, keyboard-visible focus, and no horizontal overflow; navigation changes only the existing local tab state.
- [ ] **Preserve admin authority and truthful data** — Existing ProtectedRoute role gates, UserContext identity, Supabase RPC/function names and payloads, server/database authorization, sensitive-action confirmations, audit behavior, loading/error/empty/denied semantics, and real finance/analytics/security values remain unchanged; no fabricated service health or operational records are added.
- [ ] **Reviewable validation and delivery** — Run typecheck, lint, production build, route checks, and `git diff --check`; inspect the changed source for preserved RPC and permission contracts; push a dedicated branch and open a PR against `main` without merging it.
- [ ] **Extreme Admin world-class overview** — Land a sketch-driven, responsive overview with real platform metrics, attention queues, control assurance, and quick navigation while preserving all existing backend/security behavior.


## Active TODO — Extreme Admin structure and navigation slice

- [ ] **Standalone control-plane chrome** — The Extreme Admin route owns its complete shell; the generic app header/back button and duplicate navigation do not wrap it; logout remains available from the portal shell and returns to the public entry route after sign-out.
- [ ] **Grouped navigation hierarchy** — Desktop rail and mobile drawer expose one grouped model: Command center, People & access, Trust & privacy, Platform, and Control plane; active destination uses accessible state and no primary action requires horizontal tab scrolling.
- [ ] **Responsive interaction quality** — Mobile navigation opens from the shell, closes on destination selection, preserves `⌘K`/`Ctrl+K`, keeps refresh/logout pending states truthful, and maintains touch-safe controls without horizontal overflow.
- [ ] **Backend and security preservation** — Existing Extreme Admin role gate, Supabase RPCs, confirmations, live data, audit behavior, and all current operational sections remain unchanged; this slice adds no migration or direct database write.
- [ ] **Validation evidence** — Run `npm run typecheck`, `npm run lint`, `npm run build`, `npm run check:routes`, and `git diff --check`; authenticated portal behavior remains unverified unless a valid Extreme Admin session is available.

## Multiplayer Arena and live-room redesign

- [ ] **Redesign the full in-game multiplayer experience** — Change the colors, structure, and functionality across the Multiplayer Arena, room discovery/matchmaking, ready-check/countdown, live match, and results into one coherent, responsive experience; retain truthful loading, connection, empty, error, and disabled states.
- [ ] **Host-controlled ready check** — The room initiator/host starts the match only after the host and all joined players are ready; show each participant’s readiness, keep the host-only start action disabled until at least two players are present and every player is ready, and use the existing server-validated countdown/start flow rather than auto-starting.
- [ ] **Reliable room discovery and replay actions** — Public/private visibility, player capacity, host, settings, and waiting/starting state are represented accurately; joining by an 8-character room code with a passcode works through an authenticated server-side contract without exposing private-room rows; replay does not route back into an already-finished room.
- [ ] **Preserve multiplayer security and gameplay contracts** — Retain the current room membership/host authorization, server readiness checks, realtime subscriptions, privacy controls, gameplay RPC names/payloads, question/answer handling, score ownership, and result records; no client-side direct writes to protected multiplayer state.
- [ ] **Reviewable delivery** — Run `npm run typecheck`, `npm run lint`, `npm run build`, `npm run check:routes`, and `git diff --check`; review the source and migration/test diff, push the dedicated feature branch, and open a PR against `main` without merging it.
