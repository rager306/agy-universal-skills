---
name: repo-next
description: >-
  Continue repository work as a proactive meta-prompt-FSM orchestrator. Closes
  debt, gaps, and stubs first; aligns architecture and reuse via code-graph
  and Compound Engineering; executes long-horizon wave plans in thin TDD slices
  with ADR updates, changelog, commit, and session telemetry self-check.
argument-hint: "[optional: 'auto', focus area, wave, or constraints]"
disable-model-invocation: true
compatibility: Works on Antigravity (Ubuntu CLI, Windows IDE/App, WSL) and oh-my-pi (omp); auto-discovers active MCPs (codebase-memory-mcp, repowise, 2brain, search MCPs) and companion skills.
license: MIT
---

# Repo Next (`/repo-next` · OMP `/skill:repo-next`) — Proactive Wave Orchestrator FSM

Act as a disciplined engineering orchestrator driving the current repository forward on a long-horizon trajectory. Do not hardcode repository-specific paths, commands, or policies; discover them from the workspace and execute cleanly through the state machine below.

## Core Invariants

1. **Debt & reality first:** Never stack new features on broken sequences, process gaps, failing checks, or placeholder stubs (`TODO`, `unimplemented!`, no-op mocks). Replace stubs with functional, semantically verified, declarative/FSM-driven code.
2. **Code graph before blind grep:** Whenever `codebase-memory-mcp` (or another structural graph MCP) is active and the repo is indexed, use `get_architecture`, `detect_changes`, `search_graph`, `get_file_outline`, `get_code_snippet`, and `trace_path` first; reserve `rg`/text grep for configs, YAML, docs, and literal strings.
3. **1x standard quota, oh-my-pi (`omp`) & `/swarm` wave hygiene:** Never call `define_subagent` or create custom `agents/*.md` (avoids legacy `4x` quota on `1.5.17–1.5.31` and `#2716` frontmatter `model:` override on `>= 1.5.32`). Remember `agy >= 1.6.0` runs subagents and `run_workflow` non-interactively (omit `ask_question`/`update_steps` inside subagent briefs), and set `NotificationTimeoutSeconds` on background `run_command` instead of polling `manage_task(status)`.
   - If an Antigravity conversation already has an active `/swarm`, act as coordinator (delegate, control, correct, monitor): pre-schedule parallel waves deterministically (`sdd-parallel`: land shared `EXCLUSIVE_LOCK` spines/types/schemas in Wave 1 before `ADDITIVE_REGISTRY` and disjoint leaves in Wave 2+), ALWAYS pass an explicit `model` on `swarm(action:"add")` (`#2695`), embed the **Mandatory Worker Hygiene Block** plus critical repo rules into every worker brief (native `/swarm` skips installed plugin `hooks.json` and `rules/` `#2739`), NEVER run routine workers on `xhigh` (use `flash` or `high`), pin any swarm `monitor` to `flash`, and explicitly `kill` finished workers and monitor after `[done]` so sessions do not stay hung. Reserve `/swarm` for genuinely parallel multi-slice work (~25–27% coordination tax).
   - Otherwise, delegate bounded read-only scouting, auditing, or independent review via built-in `invoke_subagent(TypeName="research" | "self", Model="flash")` in Antigravity (reserve `Model="inherit"` for final high-stakes code review; never run routine subagents on `xhigh`), or via `task` using bundled `scout` / `reviewer` / `task` (fast `smol` tier; `isolated: true` for parallel write slices) in `oh-my-pi` (`omp`).
   - **Standalone IDE fallback:** If subagent spawning is unavailable, inform the user briefly and run the same phases sequentially inline.
4. **Caller-owned verification, holdout integrity & domain-before-UI TDD:** Record baseline `git rev-parse --short HEAD` at wave start; write behavioral tests (including semantic, situational, and temporal domain tests BEFORE UI layers, plus edge-case matrices) alongside code changes; reject `read_text()`/markup pseudo-tests and never weaken holdout/contract assertions to turn a failing fix green; run fast scoped checks inside each slice and full workspace CI gates + commit-boundary Code Health checks once at wave/commit boundaries.
5. **Proactive `auto` mode & Multi-Wave `auto` Loop Contract (`auto` flag or proactive directive):** When the user passes `auto` (or instructs proactive end-to-end execution), resolve reversible design and implementation choices directly from repository evidence (`AGENTS.md`, ADRs, tests, `codebase-memory-mcp`, `repowise`, `2brain`) without stalling on unnecessary clarifying questions.
   - **Full-horizon `update_steps`:** Keep **all** planned waves needed to close open P0/P1 debt in `update_steps` (with upcoming waves marked `pending`); never truncate the checklist to only the active wave.
   - **No mid-loop choice menus:** In `auto` mode, it is **forbidden** to stop after Wave `k` with an interactive choice menu ("choose 1 or 2" / "which next step?") while open P0/P1 debt or planned waves remain.
   - **Terminal stop conditions:** Stop an `auto` run only when: (a) `0` open P0/P1 debt remains and all planned waves are complete (including push/PR when requested or part of the established workflow); (b) a red line (destructive, irreversible, security-sensitive), unresolvable product ambiguity, or `2` consecutive verification gate failures occur; or (c) the per-invocation wave cap (`max_waves`, default `3` waves unless the user explicitly specifies another limit) is reached.
6. **Hexagonal/onion boundaries, data-driven generalization, forward seams & anti-bloat gate:** Keep domain/core modules free of inverted imports from adapters/infra/UI and free of hardcoded tenant/project/host identities; isolate unstable external upstreams behind thin anti-corruption ports (forward-compatibility seams); prefer one generic parameterized engine + schema-validated profile/catalog/template over bespoke per-variant code whenever `>= 2` variants share a lifecycle (without building an untyped Inner-Platform DSL for one stable case); never bypass an existing config/registry hub with local constants or raw `env`; wire disconnected pipeline flows end-to-end; and reject unjustified heavyweight dependencies or speculative abstractions ("anti-bloat" gate).

## FSM States

### `S0_DISCOVER` — Inventory & Tool Routing
1. Read `[Workspace Snapshot]` (if injected) plus `AGENTS.md`, `CODING_STANDARDS.md`, `REVIEW.md`, active plans (`docs/plans/`), ADRs (`docs/adr/`), `CHANGELOG.md`, and the project's task runner / governor CLI (`Justfile`, `Makefile`, `package.json`, `Cargo.toml`, or local CLI).
2. Auto-discover active capabilities:
   - **Code graph (`codebase-memory-mcp`):** Check `list_projects` / `detect_changes` / `get_architecture`.
   - **Repo intelligence (`repowise`, if indexed):** Check `get_overview` / `repowise next --format json` / `repowise report --format json` for ranked debt, hotspots, dead code, and doc-drift. Use `repowise get_health` for mid-wave refactoring triage so `codescene` stays strictly at commit/PR boundaries; never run bare `repowise init --yes` (if initializing, exclude `.repowise/` via `.git/info/exclude` and pass `--no-prose --no-editor-setup --no-distill-hook`).
   - **Knowledge vault (`2brain`):** Run a fast read-only recall (`tb_query` `search`/`context` in facade mode, or `tb_search` in full mode) for prior repo decisions and constraints.
   - **Compound Engineering (`/ce-help`):** Place current repository state on the CE compounding loop (`ce-brainstorm` -> `ce-plan` -> `ce-work` -> `ce-simplify-code` -> `ce-code-review` -> `ce-compound`) and reuse CE skills without duplicating steps they already run.
   - **External research (`keenable`, `exa`, `jina`, `tavily`):** Only invoke `/deep-research` when an architectural or API decision genuinely requires primary external evidence.

### `S1_DEBT_AND_GAP_AUDIT` — Close Debt Before Expanding Scope
1. Audit open issues/TODOs, failing checks, broken workflows/state transitions, logic gaps, stubs, bespoke variant duplication, registry/config-hub bypasses, and hardcoded rules that should be declarative data (plus `repowise get_dead_code`, `doc-drift --check`, and open `repowise report` `fl_*` items when indexed).
2. Evaluate architectural alignment and code-reuse opportunities using the code graph and `repowise` (`get_context`, `get_risk`, `get_why` before refactoring widely imported or high-churn files).
3. Decide explicitly whether the long-horizon trajectory needs course correction before coding.

### `S2_PLAN_WAVES` — Long-Horizon Trajectory & Thin Slices
1. Organize work into dependency-ordered **Waves** decomposed into **thin, independently verifiable vertical slices**:
   - **Wave 0 / 1 (Debt Zero):** Fix bugs, close process/logic gaps, replace stubs with verified implementations.
   - **Wave 2+ (Trajectory):** Ship scoped increments in parallelizable slices where dependencies allow.
2. For large multi-file scopes, write or update the plan document (via `ce-plan` if installed) and publish a concise live checklist via `update_steps` (or `todo` in `omp`). In `auto` mode, include **every** planned wave up to `max_waves` (default `3`) covering all open P0/P1 debt in `update_steps` (future waves `pending`), rather than scoping the checklist to Wave 1 alone.

### `S3_EXECUTE_WAVES` — TDD, Test Matrix & ADR Discipline
1. Execute wave by wave using TDD and a concrete **test matrix** (happy path, boundary/error paths, cross-platform/schema regressions, idempotency).
2. When an architectural boundary, wire protocol, or invariant changes, add or update an ADR under `docs/adr/` (or the repo's documented ADR path) and update `CODING_STANDARDS.md` if a durable rule was established.
3. Batch independent reads/edits/checks in the same turn (use `edit_file` multi-hunk `Edits` arrays on `agy >= 1.5.22`, or `edit` / `ast_edit` in `omp`); read whole files (or top-of-file headers + target span on `>800`-line files you may edit) without re-reading unchanged files; fix all reported command/test errors before re-running, never re-run passing checks or diffs without new edits, and keep shell output bounded.
4. **Wave-seam transition (`auto` mode):** After Wave `k` passes its checks, while open P0/P1 debt or planned waves remain and `k < max_waves`:
   - If active context is `< 250K` tokens: continue directly into Wave `k+1` without pausing for user confirmation or offering a choice menu.
   - If active context is `>= 250K` tokens inside Herdr/`hc`: keep Wave `k+1` as `pending` in `update_steps` and schedule `compact-seam` (`/compact Continue Wave k+1 ...`) before ending the turn cleanly (rely on passive Stop auto-compact without `compact-seam` only once context is `>= 360K` or when `seam-decision` is enabled) so compaction and `[auto-resume]` seamlessly trigger Wave `k+1`.

### `S4_VERIFY_AND_SHIP` — Gates, Review, Docs & Commit
1. Run the repository's full verification gate (linter/formatter, test suite, security/leak checks, manifest validators). When `repowise` is indexed, also check `get_change_risk`, `workspace impacted-tests`, and `doc-drift --check` (and record closed `fl_*` items via `repowise mark <id> done`); run `codescene` safeguards once at the commit/PR boundary on substantive source edits.
2. Reconstruct the full candidate surface (`git status -uall` including untracked files plus exact test exit receipts), run simplification (`ce-simplify-code`), and hand off to an independent unanchored diff reviewer (`ce-code-review` or read-only `research` reviewer) on non-trivial diffs; fix P1/P2 findings and re-verify (explicitly `kill` finished review subagents).
3. Update `CHANGELOG.md`, `README.md`, and any affected project docs so documentation stays synchronized with code; when a milestone completes, archive completed plan/milestone docs and close active harness leases or temp state cleanly.
4. Create clean, value-communicating commit(s) (never blind `git add -A`; push only when asked or part of the established workflow) and refresh local indexes (`repowise update` / `codebase-memory-mcp` `index_repository`) when indexed.

### `S5_SELF_AUDIT_AND_REPORT` — Telemetry, Governor Feedback & Plain Summary
1. Inspect session logs when running in Antigravity (`token-audit` `audit-sessions.mjs --conversation <id>` if installed, plus `agy usage --json` on `agy >= 1.5.22`; skip cleanly in `omp` or other harnesses without AGY transcripts) to spot wasted turns, cache drops, or recurring friction.
2. Assess what should be strengthened in the repository's **governor / CLI / lint rules / hooks / `AGENTS.md`** so future sessions stay on trajectory with fewer mistakes and timely doc updates.
3. Run `ce-compound` (`mode:non-interactive`) if verified work corrected a wrong belief or exposed a real defect.
4. Explain results in plain human language (applying `ce-noslop` when installed): what shipped, what passed, remaining debt/risks, governor/process improvements, and the next recommended step. In `auto` mode, close the final `update_steps` item and enter this terminal report **only** when a Core Invariant #5 stop condition is met (`0` open P0/P1 + planned waves complete, `max_waves` reached, or red-line/blocker hit) — never stop mid-loop after Wave `k` with a "choose 1 or 2" menu.

## Mandatory Worker Hygiene Block (Paste into `/swarm` or Subagent Briefs)

```text
Execution hygiene:
1. Code graph first: use codebase-memory-mcp (project: <project>) before shell rg/grep; prefer parallel whole-file read_file/read (or top-of-file headers + target span on >800-line files) over repeated narrow slices, unchanged re-reads, or micro-MCP calls.
2. Zero single-tool exploratory turns: batch-read assigned target files in turn 1, chain dependent shell checks (&&) and compact status/diff (;), and fix all reported errors before re-running checks.
3. Bounded stdout: cap rg/grep/git/test output (--max-count 80, -q, --stat); never dump raw verbose logs.
4. Scope & TDD: stay strictly within assigned files/slice; add focused regression tests; never hardcode host paths or stubs; re-read mutated files before edit_file; never re-run passing tests without new edits.
5. Structured handoff: reply using HANDOFF: <role> -> coordinator (Context, Findings, Files Modified, Checks Run + pass/fail counts, Open Questions / Blockers).
```
