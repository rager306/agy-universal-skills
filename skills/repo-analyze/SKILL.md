---
name: repo-analyze
description: >-
  Full longitudinal read-only repository audit by default (bare /repo-analyze
  runs all slices: Intent vs. Reality, E2E wiring, 4-plane concurrency/FSM
  graph, live telemetry/log/DB/timeout/disk forensics (/ce-debug), 7-domain
  DDIA, data-driven hardcode/cap externalization, 6-dimension system-design &
  codebase-memory-mcp graph-ratchet audit, simplification/elegance
  (/ce-simplify-code), cost-attributed optimization reserves (/ce-optimize),
  and SOTA benchmarks), with 10-axis maturity matrix (0-3, score_max 30 +
  V0-V4), multi-role critique, and Gap-to-Wave roadmap via /ce-help.
argument-hint: "[default: full audit; optional: 'quick'|'lite', focus, 'runtime'|'logs'|'telemetry'|'ddia'|'hardcode'|'data-driven'|'sysdesign'|'simplify'|'optimize'|'sota', 'no-sota'|'no-ddia'|'no-runtime'|'no-hardcode'|'no-sysdesign'|'no-simplify'|'no-optimize', 'since <ref>', 'against <spec>', 'no-save', 'overwrite']"
disable-model-invocation: true
compatibility: >-
  Works on Antigravity (Ubuntu CLI, Windows IDE/App, WSL) and oh-my-pi (omp);
  read-only on source code and auto-discovers codebase-memory-mcp, repowise,
  2brain, search MCPs (exa, keenable, jina), token-audit, agy-doctor,
  agy-dream, ddia-systems, and Compound Engineering skills (/ce-debug,
  /ce-simplify-code, /ce-optimize, /ce-pov, /ce-help).
license: MIT
---

# Repo Analyze (`/repo-analyze` · OMP `/skill:repo-analyze`) — Holistic Longitudinal Audit & Gap-to-Wave Roadmap

Run an evidence-backed read-only audit across 10 orthogonal axes (`0–3`, `score_max: 30`) and 3 roles, compare against the previous review, persist validated tracked artifacts (`manifest.json` + `review-dd-mm-yyyy.md` + `review-dd-mm-yyyy.jsonl`), and route the CI-ratcheted Gap-to-Wave roadmap through `/ce-help`.

## Hard Operating Boundaries

1. **Read-only & Read-Only Audit Receipt:** Never edit source/test/config files, start/stop timers or services, mutate DBs/caches, call paid external APIs, run mutating formatters, commit, or enter `plan_mode` (busts cached prefixes). Only write tracked artifacts under `<explainers-dir>/` (zero files with `no-save`). Include a concise **Read-Only Audit Receipt** in `S5` naming inspected live sources and confirming zero mutations, untouched timers/services, and zero paid API calls.
2. **1x standard quota, `omp` & standalone IDE fallback:** Never call `define_subagent` or custom `agents/*.md` (`4x` quota / `#2716`); omit `ask_question`/`update_steps` in `1.6.0+` subagent briefs. Small repos: run inline in 1–2 batched turns. Medium/large repos: dispatch **3 parallel read-only scouts** with the **Worker Hygiene Block** (`invoke_subagent(TypeName="research", Model="flash")` in Antigravity, never `xhigh`, never `/swarm`; `task` with `scout`/`reviewer` on `smol` in `omp`; sequential inline fallback in standalone IDE).
3. **Code-graph & `repowise` first:** Use `codebase-memory-mcp` (`get_architecture`, `detect_changes`, `search_graph`, `get_file_outline`, `trace_path`, `query_graph`) before shell `rg`/`grep`; when `repowise` is indexed, use `get_overview`, `get_execution_flows`, `get_dead_code`, `get_risk`, `get_health` (reserve `codescene` for commit/PR boundaries), `report --format json --since-last`, `doc-drift --check`, `workspace check`, `evidence status` (never bare `repowise init --yes`). Batch whole-file reads; bound shell stdout (`--stat`, `--max-count 80`, `-n 15`, `tail -n 120`).
4. **Evidence provenance & blind-spot floor (`ce-pov` / `/ce-debug`):** Never mix exact graph facts with naming heuristics. Tag findings `proven_graph` | `observed_runtime` | `heuristic_needs_check`, cite live evidence (`file:line`, symbol, log/DB query, test/CLI output), never mark stubbed code "wired", and record static limits in `coverage_blind_spots[]` + `UNVERIFIED`.
5. **Auto-discovered specs (stack-agnostic):** Extract goals and boundaries from `STRATEGY.md`, `README.md`, `CONCEPTS.md`, `docs/plans/`, `docs/adr/`, `docs/solutions/`, `CHANGELOG.md`, optional `2brain` recall, and user arguments.

## Tracked Artifact Location & Longitudinal Schema

- **Root:** Resolve `<explainers-dir>` from `<repo-root>/.compound-engineering/config.yaml` (`docs_root:` -> `<docs_root>/explainers`, never `config.local.yaml`, inside `<repo-root>` and outside `.git/`), else `.compound-engineering/artifacts/explainers`. Check `git check-ignore -q <explainers-dir>` before writing (warn if ignored; never `git add -f`).
- **Artifacts:** `manifest.json` (`repo-analyze.manifest/v1`, O(1) index with `score_max: 30`, `verification_tier`), `review-dd-mm-yyyy.jsonl` (`repo-analyze.record/v1`, 6 core kinds + 10 extended kinds: `process_flow`, `boundary_contract`, `trace_gap`, `bottleneck`, `ddia_risk`, `hardcode_cap`, `system_design_risk`, `simplification_target`, `optimization_reserve`, `sota_option`), and pure-Markdown `review-dd-mm-yyyy.md` (`repo-analyze.review/v1`, zero raw HTML).
- **Collision & validation:** Append `-2`, `-3` without `overwrite`; on `overwrite`, diff against that entry's `prev_review_id`. See [references/longitudinal-schema.md](references/longitudinal-schema.md) and run `node <skill-dir>/scripts/validate-review.mjs <explainers-dir> [review-id]` after writing in `S4`.

## Execution Flow (`S0 -> S5`)

### `S0_SCOPE_AND_BASELINE` — Single Batched Grounding Turn

Run applicable read-only probes in parallel:
1. **Previous Review Baseline:** Read `<explainers-dir>/manifest.json` (if present) and only the single comparison `.jsonl` file.
2. **Intent & Governance Docs:** Read `[Workspace Snapshot]`, `STRATEGY.md`, `README.md`, `AGENTS.md`, `CODING_STANDARDS.md`, `CONCEPTS.md`, `CHANGELOG.md`; list `docs/plans/`, `docs/adr/`, `docs/solutions/`.
3. **Git & Window Delta:** `git status --short && git log --oneline -n 15`; if `since <ref>` or `prev_sha` exists, guard with `git cat-file -e <ref>^{commit} 2>/dev/null && git diff --stat <ref>..HEAD`.
4. **Code Graph, Repo Intelligence & Recall:** `codebase-memory-mcp` (`get_architecture` + `detect_changes`/`index_status`), `repowise` (`get_overview` / `report --format json --since-last`), and optional read-only `2brain` `tb_query(action: "search")` (never `tb_mutate`).
5. **Activate Slices & Mode (Default = Full Audit):**
   - **Bare `/repo-analyze` or `deep`/`full`:** Run **ALL slices (`A + B + C + D + F + G + H + I + J`, then `E` on proven gaps)** (`focus: "full"`). On medium/large repos dispatch **3 parallel `research(flash)` scouts** (`Scout 1: A+C+G+I`, `Scout 2: B+F+H[ontology/trust/governance]`, `Scout 3: D+J+H[durability/economics/evolution]`), then `Slice E` (`self(flash)`) on proven gaps; small repos or standalone IDE run inline.
   - **Modifiers:** `quick` / `lite` runs `A + B` only; `no-<slice>` (`no-sota`, `no-ddia`, `no-runtime`, `no-hardcode`, `no-sysdesign`, `no-simplify`, `no-optimize`) skips that slice; explicit slice keywords or subsystem `focus` run `A + B` plus requested slice(s).

### `S1_EVIDENCE_HARVEST` — Parallel Read-Only Slices

- **Slice A — Architecture, Hexagonal Seams, E2E Wiring & Spec Parity:** Trace entrypoints via `trace_path`/`search_graph` + `repowise` (`get_execution_flows`, `get_dead_code`, `workspace check`). Flag inverted hexagonal/onion edges, bypassed ports, missing forward seams, Intent-vs-Evidence drift, broken seams, stubs (`TODO`/`FIXME`/`unimplemented!`), orphans, cycles, and ADR drift; classify prior `gap_id`s + `fl_*` (`closed`, `recurring`, `regressed`). See [references/boundaries-verification-integrity.md](references/boundaries-verification-integrity.md).
- **Slice B — Metrics Delta, Verification Integrity, Anti-Bloat & Agent-Harness Readiness:** Inspect test/lint/CI configs and live CI for `HEAD` (or run fast read-only checks to verify score `3`); grade **`verification_tier` (`V0–V4`)**. Flag `read_text()`/markup pseudo-tests, weakened holdout assertions, missing domain-before-UI tests, and dependency bloat (`Cut / Defer`). Pull `repowise` (`get_risk`, `doc-drift --check`, `get_health`, `evidence status`, `token-audit`/`agy-doctor`) and audit the 5 Agent-Harness pillars.
- **Slice C *(bare/full)* — Contract, Semantic & Data/KG Link Health:** Audit protocol/schema compliance, parse-don't-validate boundary types, read completeness envelopes (`Complete|Partial|Stale`), paired positive+negative-space assertions, and (on doc/entity/graph repos) **Data/KG structural link health** (broken edges, orphans, temporal validity, stale projections).
- **Slice D *(bare/full; skip: `quick`/`no-runtime`)* — 4-Plane Concurrency/FSM Graph, Live Telemetry/Timeout/Disk Forensics (`/ce-debug`) & Bottlenecks:**
  - **4-Plane Audit Graph (`process_flow` + `boundary_contract` + `fitness_check`):** `ownership_lifetime` (structured concurrency, cancel-safety, lock/executor isolation), `state_protocol` (single transition authority, linear `ack`/`reply`/`permit`, Sans-I/O seam), `ordering_authority` (single-writer-per-key, monotonic fencing, idempotency, atomic outbox), `flow_overload` (bounded queues, load shedding, calibrated timeouts, retry token buckets). See [references/concurrency-fsm-graph-audit.md](references/concurrency-fsm-graph-audit.md).
  - **Live Telemetry, Timeout & Disk Forensics (`/ce-debug`):** Run `node <skill-dir>/scripts/telemetry-probes.mjs <repo-root> [--log-jsonl <path>] [--events-db <sqlite>] --json` directly for deterministic cross-language blind spots (`stderr_bypass`, `swallowed_error`, `payload_truncation`, Blood `effect_stdio_leak` in `core/`/`domain/`, plus read-only JSONL/SQLite noise & `NULL`-duration stats, with `[TOL]`/`[NEW]` ratchet — works even on languages without tree-sitter graph support such as `.blood`). Query local event DBs (`?mode=ro`), `journald`, and logs for `before/after` stage `p50`/`p95`/noise ratios; reconstruct 1–3 runs from logs alone and emit `trace_gap` (`observed_in_logs`, `db_blind_spot`, `stderr_bypass`, `context_drift`, `payload_truncation`, `timing_overlap`, `indistinguishable_outcome`, etc.). Cross-check supervisor timeouts (`TimeoutStartSec`/`TimeoutStopSec` vs `max_wall_secs` & `SIGTERM` cleanup retries), inspect live cache/checkpoint/WAL dirs (`O(N^2)` rewrites, FIFO-vs-LRU, `try:`-only prune, orphans), and emit `bottleneck`. See [references/log-and-db-trace-forensics.md](references/log-and-db-trace-forensics.md).
- **Slice F *(bare/full; skip: `quick`/`no-ddia`)* — Data-Intensive Architecture (`ddia-systems`):** Audit all 7 domains (`data_model`, `storage`, `replication`, `partitioning`, `transactions`, `stream_derived`, `fault_tolerance`; `N/A` if inapplicable); unlogged hazards emit both `ddia_risk` and `trace_gap` (`db_blind_spot`). See [references/ddia-audit-checklist.md](references/ddia-audit-checklist.md).
- **Slice G *(bare/full; skip: `quick`/`no-hardcode`)* — Data-Driven Parameterization & Hardcode/Cap Externalization:** Hunt 9 categories (`silent_cap`, `ops_magic_number`, `env_coupling`, `imperative_rule`, `scattered_config`, `bespoke_variant`, `registry_bypass`, `domain_core_leak`, `unsafe_externalization`), map to `target_layer` (`runtime_config`, `reference_catalog`, `declarative_policy`, `adaptive_or_paginated`, `generic_engine_profile`) + `reload_class`, apply Rule-of-3 / Anti-Inner-Platform / safe-externalization guardrails, and escalate `silent_truncation: true` to `P0`/`P1` (`hardcode_cap`). See [references/hardcode-and-caps-audit.md](references/hardcode-and-caps-audit.md).
- **Slice H *(bare/full; skip: `quick`/`no-sysdesign`)* — System Design & Hybrid Graph-Ratchet Audit:** Run `node <skill-dir>/scripts/graph-probes.mjs <repo-root> --json` directly for `proven_graph` facts (inversions, cycles, scattered env, spawns/HTTP, hot loops, clones, co-changes, `[TOL]`/`[NEW]` ratchet). Audit 6 dimensions (`ontology_perspectives`, `trust_authority`, `durability_lifecycle`, `resource_economics`, `contract_evolution`, `governance_mechanism`) with `Buy / Cost / Evidence` + `[check]`/`[review]` (`system_design_risk`). See [references/system-design-audit.md](references/system-design-audit.md).
- **Slice I *(bare/full; skip: `quick`/`no-simplify`)* — Simplification, Elegance & Dead-Weight Audit (`/ce-simplify-code` + `repowise`):** Quantify health-deficit concentration (`repowise get_health` + `get_dead_code` + `graph-probes.mjs`), hunt 8 categories (`legacy_anchor`, `duplicate_logic`, `hollow_abstraction`, `private_leakage`, `deep_config_rehydration`, `import_shim`, `dead_or_dormant`, `oversized_module`), classify modules (`live_prod` | `legacy_removable` | `dormant_pinned` | `dev_only`), preserve all safety/pinned checks, and emit `simplification_target`. See [references/simplification-elegance-audit.md](references/simplification-elegance-audit.md).
- **Slice J *(bare/full; skip: `quick`/`no-optimize`)* — Measured Optimization & Cost-Attribution Reserves (`/ce-optimize`):** Attribute real workload cost across 8 drivers (`io_amplification`, `connection_churn`, `sync_blocking`, `serial_critical_path`, `redundant_work`, `cache_inefficiency`, `memory_or_disk_growth`, `external_spend`), require `baseline_metric` (or `measured: false` + `locating_measurement` before coding), `expected_gain`, and `/ce-help` `route` (`ce-optimize` | `ce-work` | `ce-debug`); emit `optimization_reserve`. See [references/optimization-reserves-audit.md](references/optimization-reserves-audit.md).
- **Slice E *(bare/full on proven gaps; skip: `quick`/`no-sota`)* — External SOTA Benchmark:** Run `deep-research` (`self(flash)` scouts across `exa`/`keenable`/`jina`/`2brain`/`search_web`) strictly on proven gaps; judge with `ce-pov` (`adopt` | `pilot` | `reject`, primary URL -> `sota_option`).

### `S2_MATURITY_MATRIX` — Evidence-Anchored 10-Axis Scorecard (`0–3`, `score_max: 30`)

Score `0–3` (`N/A` if inapplicable; `score_pct` over active axes): **`0`** Absent · **`1`** Stub/Partial · **`2`** Wired E2E · **`3`** Verified & Hardened (passing automated verification/CI in this run; never `3` from static reading alone).

| # | Axis | What It Evaluates |
| --- | --- | --- |
| 1 | **Functional Completeness & Spec Parity** | Delivery against stated plans, protocols, and feature-parity targets |
| 2 | **End-to-End Wiring & Cascade** | Clean chaining across real workflows without manual glue or broken seams |
| 3 | **Architectural Integrity & Boundaries** | Single source of truth, data-driven generalization vs. bespoke/legacy/hollow-abstraction drag, ADR seams, DDIA invariants |
| 4 | **Semantic & Cognitive Depth** | Domain model accuracy, parse-don't-validate types, graph/memory/reasoning richness (or `N/A`) |
| 5 | **Agent Friendliness & Harness Readiness** | `AGENTS.md`, fast-fail checks, deterministic tests, compact CLI output, 1x quota |
| 6 | **Verification, Reliability & Regression Safety** | Test matrix + **`V0–V4` Verification Depth Tier**, CI fitness ratchets, no silent degradations |
| 7 | **Observability & Metrics Delta** | Live telemetry transparency, zero `stderr`/truncation/context-drift blind spots, measured `p50`/`p95` delta |
| 8 | **Operational, Security & Doc Hygiene** | Sync across docs/ADRs, supervisor timeout alignment, cache/disk hygiene, secret/safety gates |
| 9 | **Concurrency, Sync/Async & Overload Control** | Structured concurrency, cancel-safety, lock isolation, bounded queues, retry budgets & load shedding (or `N/A`) |
| 10 | **FSM Semantics, Ordering & Consistency** | Single transition authority, Sans-I/O seam, single-writer-per-key, fencing/idempotency, atomic outbox (or `N/A`) |

Columns: `Axis | Score (0–3) | Prev / Delta | Evidence | Concrete Gap / Risk` (`—` on baseline; note `N/A` axes).

### `S3_WORKFLOWS_AND_MULTI_ROLE` — Bird's-Eye Synthesis & Previous-Review Delta

1. **Delta vs. Previous Review *(if `latest_jsonl` existed)*:** Score movement (`prev_pct -> score_pct` + per-axis delta), `verification_tier` delta, gap lifecycle (**Closed**, **Recurring** `>= 2`, **Regressed**, **New**), metrics delta.
2. **Intent -> Wiring -> Reality:** **Unlocked workflows (3–5)**; **Broken seams & regressions (2–4)**; **Measured metrics** + explicit **`coverage_blind_spots[]`** (`UNVERIFIED`).
3. **Three Orthogonal Roles (2–4 bullets each):** **Architect** (concurrency/FSM/DDIA/hardcode fragility, simplification & elegance); **AI Agent** (token waste, friction, dead/legacy surface); **Operator / User** (UX, telemetry transparency, timeout/disk hygiene, optimization reserves).

### `S4_PERSIST_ARTIFACTS` — Save Tracked Review, Update Manifest & Validate

Skip on `no-save`. Ensure `<explainers-dir>/` exists (warn if gitignored; never `git add -f`), write `<review-id>.md` + `<review-id>.jsonl` (`meta`, 10× `axis`, `workflow`, `metric`, `gap`, 3× `role_note`, extended records), update `manifest.json`, and run `node <skill-dir>/scripts/validate-review.mjs <explainers-dir> <review-id>` directly (never read script source), fixing every error before replying.

### `S5_GAP_TO_WAVE_ROADMAP` — Chat Delivery (`ce-noslop`) & `/ce-help` Handoff

Deliver a crisp summary (`ce-noslop`: decision first, exact numbers, clickable artifact links unless `no-save`, zero filler):
1. **Read-Only Audit Receipt & Executive Verdict:** Live sources inspected + zero-mutation confirmation; score (`X/30`, `%`, delta) + `V0–V4`; single highest-leverage reliability, performance, or elegance bottleneck.
2. **10-Axis Maturity Matrix** (`S2`) + **Previous-Review Delta** + **Coverage Blind Spots**.
3. **Extended Lens Tables *(slices that ran)*:** `Slice D` (live `before/after` telemetry, `boundary_contract`, `process_flow`, `trace_gap`, timeout/disk hazards), `Slice F` (`ddia_risk`), `Slice G` (`hardcode_cap`), `Slice H` (`system_design_risk`), `Slice I` (`simplification_target` + health-deficit concentration), `Slice J` (`optimization_reserve` with `baseline_metric`/`locating_measurement`/`route`), `Slice E` (`sota_option`).
4. **Prioritized Backlog + CI Fitness Ratchets:** `P0`/`P1`/`P2`/`Cut / Defer` — deduplicate overlapping `file:line` hits across slices, link `P0`/`P1` defects to ADR ID, `[check]`/`[review]` ratchet, and `Buy / Cost / Evidence`; require a rule-with-proof for `recurring >= 2` gaps.
5. **Recommended Next Waves (`/ce-help` Phase 2 Gate):** Propose 1–3 independent thin waves separating **Runtime / Telemetry / Performance** PRs from **Simplification & Elegance** PRs, mapped to exact commands (`/ce-debug`, `/ce-optimize`, `/ce-simplify-code`, `/ce-pov`, `/ce-plan`, `/ce-brainstorm`, `/repo-next auto <wave>`). Stop without editing source files and let the user choose.

## Mandatory Worker Hygiene Block (Paste into `research` Scout Briefs)

```text
Execution hygiene:
1. Code graph first (if active/indexed): use codebase-memory-mcp (project: <project>) before shell rg/grep; read whole key files in parallel.
2. Zero single-tool exploratory turns: batch-read target files in turn 1 and chain read-only shell probes with bounded stdout (--stat, --max-count 80, head -n 80, tail -n 120).
3. Strictly read-only: never edit files, touch timers/services, call paid APIs, print secrets, run mutating formatters, or commit.
4. Evidence & provenance only: tag findings proven_graph | observed_runtime | heuristic_needs_check with exact file:line, symbol, log/DB query, or command output; list blind spots as UNVERIFIED.
5. Compact return: bulleted Findings, Verified Evidence, Gaps/Regressions (with prior gap_ids + fitness_check), and Coverage Blind Spots only.
```
