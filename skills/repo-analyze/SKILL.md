---
name: repo-analyze
description: >-
  Deep read-only repository analysis across Intent vs. Reality, end-to-end
  wiring, measured metrics delta, an evidence-backed 8-axis maturity matrix
  (0-3), multi-role bird's-eye critique, and a prioritized Gap-to-Wave roadmap
  routed via /ce-help.
argument-hint: "[optional: focus, 'since <ref>', 'against <spec/system>', 'deep', or 'artifact']"
disable-model-invocation: true
compatibility: >-
  Works on Ubuntu CLI, Windows Antigravity IDE/App, and WSL; strictly read-only
  and auto-discovers codebase-memory-mcp, 2brain, token-audit, agy-doctor,
  agy-dream, and Compound Engineering skills.
license: MIT
---

# Repo Analyze (`/repo-analyze`) — Holistic Read-Only Audit & Gap-to-Wave Roadmap

Perform a rigorous, evidence-backed bird's-eye analysis of the current repository to assess what was actually built and wired end-to-end, score maturity objectively across orthogonal planes and roles, uncover unfinished intentions, broken seams, duplications, or regressions, and produce a concrete Gap-to-Wave roadmap routed through `/ce-help`.

## Hard Operating Boundaries

1. **Strictly read-only and cache-safe:** Do **not** edit workspace source files, run mutating formatters, create commits, or enter `plan_mode` (mode switches invalidate cached prompt prefixes). Only write a standalone Markdown artifact when the user passes `artifact` (or explicitly asks to save the report).
2. **1x standard quota and standalone IDE fallback:** Never call `define_subagent` or create/use custom `agents/*.md` (4x quota trap).
   - On small repositories or narrow focus scopes, run directly inline in 1–2 batched read-only turns.
   - On medium/large repositories, dispatch **2–3 parallel read-only `invoke_subagent(TypeName="research", Model="flash")`** scouts using the **Worker Hygiene Block** below (never `xhigh`; never spawn `/swarm` for a read-only audit).
   - **Standalone Antigravity IDE fallback:** If `invoke_subagent` is unavailable, run the exact same scout slices sequentially inline.
3. **Code-graph first, zero blind-grep bloat:** When `codebase-memory-mcp` (or another structural graph MCP) is active and indexed, use `get_architecture`, `detect_changes`, `search_graph`, `get_file_outline`, and `trace_path` before shell `rg`/`grep`; read whole key files in parallel rather than repeated narrow slices; bound all shell stdout (`--stat`, `--max-count 80`, `-n 15`).
4. **Evidence grounding floor (`ce-pov` / `ce-explain` discipline):** Never issue an unearned score or claim. Every matrix row, workflow claim, and metric must cite live repository evidence (`file:line`, symbol, passing test/CLI output, or commit). Clearly separate *verified behavior*, *documented rationale*, *inference*, and *`UNVERIFIED`* (anything not checked in this run). Never mark code "wired" if it is stubbed, dead code, or disconnected from live entrypoints.
5. **Auto-discovered specs (100% stack-agnostic):** Never assume external protocols or domain checklists. Extract the repository's own goals, specifications, feature-parity targets, and adjacent-system boundaries from `STRATEGY.md`, `README.md`, `CONCEPTS.md`, `docs/plans/`, `docs/adr/`, `docs/solutions/`, `CHANGELOG.md`, optional `2brain` recall, and the user's arguments (`focus`, `against <spec/system>`, `since <ref>`).

## Execution Flow (`S0 -> S4`)

### `S0_SCOPE_AND_BASELINE` — Single Batched Grounding Turn

Execute all applicable read-only probes in parallel:
1. **Intent & Governance Docs:** Read `[Workspace Snapshot]` (if injected) plus `STRATEGY.md`, `README.md`, `AGENTS.md`, `CODING_STANDARDS.md`, `CONCEPTS.md`, `CHANGELOG.md`, and list `docs/plans/`, `docs/adr/`, `docs/solutions/` (skip missing files cleanly).
2. **Git & Window Delta:** Run one chained read-only command: `git status --short && git log --oneline -n 15` (plus `git diff --stat <ref>..HEAD` when `since <ref>` is specified).
3. **Code Graph (`codebase-memory-mcp`, if active):** Run `get_architecture` and `detect_changes` (or `index_status`).
4. **Prior Decisions (`2brain`, if active):** Run one read-only `tb_query(action: "search")` scoped to the repository name or user focus to surface prior design intent, constraints, or rejected paths (never call `tb_mutate`).
5. **Extract Spec Targets & Choose Execution Mode:** List the concrete goals/specs/boundaries discovered from the repo and user arguments, then choose inline execution (small repo/narrow scope) or 2–3 parallel `research(flash)` scouts (medium/large repo).

### `S1_EVIDENCE_HARVEST` — Parallel Read-Only Slices

Cover these orthogonal slices (either via parallel `research(flash)` scouts or batched inline reads):

- **Slice A — Architecture, End-to-End Wiring & Spec Parity:**
  - Trace real entrypoints (CLI commands, HTTP/RPC/MCP handlers, hooks, jobs) through their call chains (`trace_path` / `search_graph`) to verify what is genuinely wired end-to-end.
  - Identify unglued seams, placeholder stubs (`TODO`/`FIXME`/`unimplemented!`), orphaned modules, ADR drift, and functional duplication with adjacent systems.
  - Check planned deliverables from `docs/plans/` / `STRATEGY.md` / `against <spec/system>` against live code.
- **Slice B — Metrics Delta, Reliability & Agent-Harness Readiness:**
  - Inspect recent test/lint/CI state (read existing configs/workflows, inspect live CI results for `HEAD` if available, or run the repo's fast read-only test/lint checks when verifying whether an axis earns score `3`; never mutate files).
  - Gather concrete before/after metrics (test counts, pass rates, latency/size/coverage if tracked, plus `token-audit` / `agy-doctor` telemetry when relevant).
  - Spot silent degradations, regressions, or unchecked failure paths.
  - Audit the **5 Agent-Harness Readiness pillars**: (1) agent context layer (`AGENTS.md`, ADRs, explicit anti-patterns), (2) fast-fail mechanical gates (single-command lint/typecheck/validate), (3) deterministic fast tests & contracts, (4) git/PR/secret discipline, (5) safety boundaries & 1x quota hygiene.
- **Slice C *(optional — run when `deep` or `against <spec/system>` is passed)* — Contract, Semantic & Cognitive Depth:**
  - Deep-check protocol/schema compliance, state-machine invariants, domain semantics, graph/memory/reasoning fidelity, and boundary error handling against the named specification.

### `S2_MATURITY_MATRIX` — Evidence-Anchored 8-Axis Scorecard (`0–3`)

Score each dimension on a strict `0–3` scale (use `N/A` only when genuinely inapplicable, e.g. axis 4 on a pure config repo):
- **`0` (Absent):** Not implemented or missing.
- **`1` (Stub / Partial):** Exists in isolation, partially implemented, or unverified.
- **`2` (Wired E2E):** Connected across real entrypoints and usable end-to-end, with remaining edge-case, test, or polish gaps.
- **`3` (Verified & Hardened):** Wired end-to-end **and** backed by passing automated verification/CI evidence in this run (never award `3` from static reading alone).

| # | Axis | What It Evaluates |
| --- | --- | --- |
| 1 | **Functional Completeness & Spec Parity** | Delivery against stated plans, protocols, and feature-parity targets |
| 2 | **End-to-End Wiring & Cascade** | Whether modules chain cleanly into real workflows without manual glue or broken contracts |
| 3 | **Architectural Integrity & Boundaries** | Single source of truth, clean seams vs. ADRs and adjacent systems, zero duplication |
| 4 | **Semantic & Cognitive Depth** | Domain model accuracy, state/graph/memory/reasoning richness (or `N/A`) |
| 5 | **Agent Friendliness & Harness Readiness** | `AGENTS.md`, fast-fail single-command checks, deterministic tests, compact CLI output, 1x quota |
| 6 | **Verification, Reliability & Regression Safety** | Test matrix coverage, edge cases, CI health, absence of silent degradations |
| 7 | **Observability & Metrics Delta** | Measured before/after improvements vs. unmeasured blind spots |
| 8 | **Operational, Security & Doc Hygiene** | Sync across `README`/`CHANGELOG`/`ADR`, onboarding clarity, secret/safety gates |

Every row in the output table **must** include: `Axis | Score (0–3) | Evidence (file/symbol/test/metric) | Concrete Gap / Risk`.

### `S3_WORKFLOWS_AND_MULTI_ROLE` — Bird's-Eye Synthesis

1. **Intent -> Wiring -> Reality Delta:**
   - **Unlocked E2E workflows (3–5):** Concrete sequences/tasks solvable end-to-end today, citing exact entrypoints or commands.
   - **Broken seams, regressions & duplication (2–4):** Sequences that almost work or break at a specific boundary, regressions introduced during recent waves, and overlaps with adjacent systems to cut.
   - **Measured metrics delta:** Concrete before/after numbers; mark any unmeasured target explicitly as `UNVERIFIED`.
2. **Three Orthogonal Roles (strictly 2–4 crisp bullets each):**
   - **Architect / Systems Engineer:** Top structural fragility, invariant/contract risk, and highest-value simplification.
   - **AI Agent / Harness Consumer:** Where autonomous coding agents lose tokens, hit friction, or misread conventions today.
   - **End User / Operator:** Most visible "last-mile" UX, default-behavior, or diagnostic gap.

### `S4_GAP_TO_WAVE_ROADMAP` — Deliverable (`ce-noslop`) & `/ce-help` Handoff

Present the report in plain, high-signal language (applying `ce-noslop`: decision first, exact facts/numbers, clickable file links, zero filler):
1. **Executive Verdict (2–3 sentences):** Overall maturity score (e.g. `X / 24` or `X / 21` excluding `N/A`), single biggest real outcome achieved, and single highest-leverage bottleneck.
2. **8-Axis Maturity Matrix** (from `S2`).
3. **Intent -> Wiring -> Reality + Metrics Delta** and **3-Role Bird's-Eye Critique** (from `S3`).
4. **Prioritized Gap-Closure Backlog ("Finish What Was Intended"):**
   - **`P0` (Fix Now):** Broken E2E seams, regressions, contract/security defects.
   - **`P1` (Complete Core Intent):** Unfinished planned features or parity gaps from repo specs.
   - **`P2` (Strategic Next Leap):** Semantic/cognitive depth, harness upgrades, missing observability.
   - **`Cut / Defer`:** Explicit scope discipline — what to prune, retire, or keep outside this repository's boundaries.
5. **Recommended Next Waves (`/ce-help` Routing):** 1–3 ordered thin waves mapped to exact commands (e.g. `/ce-debug <bug>`, `/ce-pov <boundary-question>`, `/ce-plan <wave>`, `/ce-brainstorm <feature>`, `/ce-ideate <area>`, or `/repo-next <wave>`). Stop read-only and let the user choose which wave to execute.
6. **Delivery Mode:** Output concisely in chat by default; when `artifact` is passed (or requested), save the full report to the session artifact directory (or user-specified path) and return a short executive summary with a clickable link in chat.

## Mandatory Worker Hygiene Block (Paste into `research` Scout Briefs)

```text
Execution hygiene:
1. Code graph first (if active/indexed): use codebase-memory-mcp (project: <project>) before shell rg/grep; omit if no code graph is active. Read whole key files in parallel rather than repeated narrow slices.
2. Zero single-tool exploratory turns: batch-read target files in turn 1 and chain read-only shell probes with bounded stdout (--stat, --max-count 80, head -n 80).
3. Strictly read-only: never edit files, run mutating formatters, or commit.
4. Evidence only: cite exact file:line, symbol, or command output for every finding; mark anything unchecked as UNVERIFIED.
5. Compact return: respond with bulleted Findings, Verified Evidence, Gaps/Regressions, and Unverified Items only.
```
