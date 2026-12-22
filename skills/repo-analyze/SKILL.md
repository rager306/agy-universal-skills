---
name: repo-analyze
description: >-
  Full longitudinal repository audit by default (bare /repo-analyze runs all
  slices: Intent vs. Reality, E2E wiring, contract/semantic depth, runtime/FSM/
  live-log-DB-trace forensics (/ce-debug), 7-domain DDIA data-systems, and
  external SOTA benchmarks via exa/keenable), with metrics delta
  (codebase-memory-mcp + repowise), 8-axis maturity matrix (0-3), multi-role
  critique, and Gap-to-Wave roadmap via /ce-help, persisted as tracked
  explainer artifacts (manifest.json + review-dd-mm-yyyy.md + .jsonl).
argument-hint: "[default: full audit (all slices); optional: 'quick'|'lite', focus, 'runtime'|'logs'|'ddia'|'sota', 'no-sota', 'since <ref>', 'against <spec>', 'no-save', 'overwrite']"
disable-model-invocation: true
compatibility: >-
  Works on Antigravity (Ubuntu CLI, Windows IDE/App, WSL) and oh-my-pi (omp);
  read-only on source code and auto-discovers codebase-memory-mcp, repowise,
  2brain, search MCPs (exa, keenable, jina), token-audit, agy-doctor,
  agy-dream, ddia-systems, and Compound Engineering skills (/ce-debug, /ce-pov,
  /ce-help).
license: MIT
---

# Repo Analyze (`/repo-analyze`) — Holistic Longitudinal Audit & Gap-to-Wave Roadmap

Run an evidence-backed bird's-eye analysis of the repository, compare it against the previous review (when present), score maturity across orthogonal planes and roles, expose unfinished intentions, broken seams, data-layer risks, logging/tracing blind spots, duplications, or regressions, persist tracked artifacts (`manifest.json` + `review-dd-mm-yyyy.md` + `review-dd-mm-yyyy.jsonl`), and route the Gap-to-Wave roadmap through `/ce-help`.

## Hard Operating Boundaries

1. **Read-only on source code, cache-safe, narrow artifact writes only:** Never edit source files, tests, or configs, run mutating formatters, commit, or enter `plan_mode` (busts cached prefixes). Only write tracked review artifacts under `<explainers-dir>/`. With `no-save`, write zero files and reply in chat only.
2. **1x standard quota, oh-my-pi (`omp`) & standalone IDE fallback:** Never call `define_subagent` or create/use custom `agents/*.md` (4x quota trap).
   - Small repos / narrow scopes: run inline in 1–2 batched read-only turns.
   - Medium / large repos: dispatch **2–3 parallel read-only scouts** with the **Worker Hygiene Block** below: in Antigravity use `invoke_subagent(TypeName="research", Model="flash")` (never `xhigh`, never `/swarm`); in `omp` use `task` with bundled `scout` / `reviewer` (`smol` tier).
   - **Standalone IDE fallback:** If neither `invoke_subagent` nor `task` is available, run the same scout slices sequentially inline.
3. **Code-graph & repowise first, zero blind-grep bloat:**
   - **`codebase-memory-mcp` (AST/call/dataflow graph):** use `get_architecture`, `detect_changes`, `search_graph`, `get_file_outline`, `trace_path` (`data_flow` / `cross_service`), and `query_graph` before shell `rg`/`grep`.
   - **`repowise` (git risk, hygiene, workspace contracts & runtime evidence, if indexed):** use `get_overview`, `get_execution_flows`, `get_dead_code`, `get_risk`, `get_health` (fast read-only triage instead of burning `codescene` calls), `repowise report --format json --since-last`, `doc-drift --check`, `workspace check/metrics/diagnostics`, and `evidence status` — never run bare `repowise init --yes`.
   - Read whole key files in parallel; bound shell stdout (`--stat`, `--max-count 80`, `-n 15`, `tail -n 120`).
4. **Evidence grounding floor (`ce-pov` / `ce-explain` / `/ce-debug`):** Every score, workflow claim, log diagnosis, data-layer risk, and metric must cite live evidence (`file:line`, symbol, log excerpt, test/CLI output, or commit). Separate *verified behavior*, *documented rationale*, *inference*, and *`UNVERIFIED`*. Never mark stubbed or disconnected code "wired".
5. **Auto-discovered specs (100% stack-agnostic):** Extract goals, parity targets, and adjacent-system boundaries from `STRATEGY.md`, `README.md`, `CONCEPTS.md`, `docs/plans/`, `docs/adr/`, `docs/solutions/`, `CHANGELOG.md`, optional `2brain` recall, and user arguments (`focus`, `against <spec/system>`, `since <ref>`).

## Tracked Artifact Location & Longitudinal Schema

### Artifact Root Resolution
- Check `<repo-root>/.compound-engineering/config.yaml` for a live `docs_root:` key (never read from `config.local.yaml`; must resolve inside `<repo-root>` and outside `.git/`).
- Set `<explainers-dir>` to `<docs_root>/explainers` when set; otherwise `.compound-engineering/artifacts/explainers`.
- Run `git check-ignore -q <explainers-dir>` before writing; if ignored, warn explicitly (never `git add -f`).

### Three-File Longitudinal Contract (`<explainers-dir>/`)

1. **`manifest.json` (`schema: "repo-analyze.manifest/v1"`):** O(1) index read in `S0`:
   `{ schema, latest_review_id, latest_date, latest_sha, latest_md, latest_jsonl, reviews: [{ review_id, date, dd_mm_yyyy, head_sha, branch, focus, score_total, score_max, p0_open, p1_open, md_path, jsonl_path, prev_review_id }] }` (ISO `YYYY-MM-DD`, `review_id: "review-dd-mm-yyyy"`, `score_max: 24`).
2. **`review-dd-mm-yyyy.jsonl` (`schema: "repo-analyze.record/v1"`):** One JSON object per line. Record `kind` values:
   - `meta`: `{ schema, review_id, kind: "meta", ts, head_sha, branch, prev_review_id, prev_sha, focus, score_total, score_max, spec_targets[], unverified_count }`
   - `axis`: `{ schema, review_id, kind: "axis", axis_id: 1..8, name, score, prev_score, delta, evidence[], gap }`
   - `workflow`: `{ schema, review_id, kind: "workflow", status: "unlocked"|"broken_seam"|"regression", name, entrypoint, evidence, gap }`
   - `metric`: `{ schema, review_id, kind: "metric", name, prev, current, delta, verified: true|false, source }`
   - `gap`: `{ schema, review_id, kind: "gap", gap_id, priority: "P0"|"P1"|"P2"|"cut", status: "new"|"recurring"|"closed"|"regressed", first_seen, title, evidence, next_cmd, repowise_id? }`
   - `role_note`: `{ schema, review_id, kind: "role_note", role: "architect"|"agent"|"operator", points[] }`
   - Extended record kinds for `Slice D` (`runtime`/`fsm`/`logs`), `Slice E` (`sota`/`benchmark`), and `Slice F` (`ddia`/`data`):
     - `process_flow`: `{ schema, review_id, kind: "process_flow", name, process_type, mode: "sync"|"async"|"hybrid", spawn, transitions[], terminals[], contracts_ok: true|false, evidence, gap }`
     - `trace_gap`: `{ schema, review_id, kind: "trace_gap", boundary, root_cause: "context_drop"|"missing_lifecycle_pair"|"db_blind_spot"|"missing_decision_context"|"level_or_format_noise", observed_in_logs: true|false, missing_fields[], severity: "P0"|"P1"|"P2", evidence, remediation }`
     - `bottleneck`: `{ schema, review_id, kind: "bottleneck", stage, mechanism, measured: true|false, metric, evidence, fix_hint }`
     - `ddia_risk`: `{ schema, review_id, kind: "ddia_risk", domain: "data_model"|"storage"|"replication"|"partitioning"|"transactions"|"stream_derived"|"fault_tolerance", failure_mode, current_guarantee, severity: "P0"|"P1"|"P2", evidence, remediation }`
     - `sota_option`: `{ schema, review_id, kind: "sota_option", target_gap, option, verdict: "adopt"|"pilot"|"reject", source_url, rationale }`
3. **`review-dd-mm-yyyy.md`:** Pure Markdown explainer (YAML frontmatter: `schema: "repo-analyze.review/v1"`, `title`, `date`, `dd_mm_yyyy`, `review_id`, `input_shape: "recap"`, `subject`, `head_sha`, `branch`, `prev_review_id`, `score_total`, `score_max`, `focus`, `unverified: true|false`, `unverified_count`; repo-relative links; no HTML tags).
4. **Collision & `overwrite` rule:** Compute `dd-mm-yyyy` from local date. Without `overwrite`, allocate `review-dd-mm-yyyy-2`, `-3`, etc. On `overwrite` of an existing entry (including `latest_review_id`), compare against its `prev_review_id` (or `null` if first).

## Execution Flow (`S0 -> S5`)

### `S0_SCOPE_AND_BASELINE` — Single Batched Grounding Turn

Run all applicable read-only probes in parallel:
1. **Previous Review Baseline:** Read `<explainers-dir>/manifest.json` (if present) and only the single comparison `.jsonl` file (never bulk-read old `.md` files) to load prior scores, metrics, `prev_sha`, and open `gap_id`s.
2. **Intent & Governance Docs:** Read `[Workspace Snapshot]` plus `STRATEGY.md`, `README.md`, `AGENTS.md`, `CODING_STANDARDS.md`, `CONCEPTS.md`, `CHANGELOG.md`, and list `docs/plans/`, `docs/adr/`, `docs/solutions/`.
3. **Git & Window Delta:** Run `git status --short && git log --oneline -n 15`; if `since <ref>` or `prev_sha` exists, guard with `git cat-file -e <ref>^{commit} 2>/dev/null && git diff --stat <ref>..HEAD`.
4. **Code Graph & Repo Intelligence (`codebase-memory-mcp` + `repowise`):** Run `get_architecture` + `detect_changes`/`index_status`; when `repowise` is indexed, pull `get_overview` (or `report --format json --since-last` + `events --since 7d`).
5. **Prior Decisions (`2brain`, if active):** One read-only `tb_query(action: "search")` scoped to repo name or focus (never `tb_mutate`).
6. **Activate Slices & Execution Mode (Default = Full Audit):** Extract spec targets and resolve active slices:
   - **No arguments (bare `/repo-analyze`) or `deep` / `full`:** Run **ALL slices (`A + B + C + D + F`, then `E` on proven gaps)** (`focus: "full"`). On medium/large repos dispatch **3 parallel `research(flash)` scouts** (`Scout 1: A+C`, `Scout 2: B+F`, `Scout 3: D`) followed by `Slice E` (`self(flash)`) on top proven gaps; on small repos or standalone IDE run inline.
   - **Narrowing modifiers:** `quick` / `lite` runs core `A + B` only; `no-sota` / `no-ddia` / `no-runtime` omits that slice from a full run; explicit slice filter(s) (`runtime`/`fsm`/`logs`, `ddia`/`data`, `sota`/`benchmark`) or a subsystem `focus` runs `A + B` plus the requested slice(s)/scope.

### `S1_EVIDENCE_HARVEST` — Parallel Read-Only Slices

- **Slice A — Architecture, End-to-End Wiring & Spec Parity:**
  - Trace real entrypoints (CLI, HTTP/RPC/MCP, hooks, jobs) via `trace_path` / `search_graph` + `repowise` (`get_execution_flows`, `get_dead_code`, `workspace check/metrics/diagnostics`) to prove E2E wiring.
  - Flag unglued seams, stubs (`TODO`/`FIXME`/`unimplemented!`), orphaned modules, cycles, cross-repo contract gaps, ADR drift, and overlap with adjacent systems.
  - Check planned deliverables (`docs/plans/`, `STRATEGY.md`, `against <spec/system>`) and classify prior `gap_id`s + `repowise` `fl_*` items (`closed`, `recurring`, `regressed`).
- **Slice B — Metrics Delta, Reliability & Agent-Harness Readiness:**
  - Inspect test/lint/CI configs and live CI for `HEAD` (or run fast read-only checks to verify score `3`; never mutate files).
  - Gather before/after metrics (vs. previous `metric` records + `repowise doc-drift --check`, `get_risk`, `get_health`, `coverage status`, `evidence status`, and `token-audit` / `agy-doctor` telemetry). Keep `codescene` for commit/PR boundaries.
  - Audit the **5 Agent-Harness Readiness pillars**: (1) agent context layer (`AGENTS.md`, ADRs, anti-patterns), (2) fast-fail mechanical gates, (3) deterministic fast tests, (4) git/PR/secret discipline, (5) safety boundaries & 1x quota hygiene.
- **Slice C *(included by default in bare/full runs; also `deep` or `against <spec/system>`; skip on `quick`/`lite`)* — Contract, Semantic & Cognitive Depth:**
  - Deep-check protocol/schema compliance, state-machine invariants, domain semantics, graph/memory/reasoning fidelity, and boundary error handling against discovered specs.
- **Slice D *(included by default in bare/full runs; filterable via `runtime`/`fsm`/`pipeline`/`tracing`/`logs`/`observability`/`bottleneck`; skip on `quick`/`lite` or `no-runtime`)* — Process/FSM Lifecycle, Live Log & DB Trace Forensics (`/ce-debug`), Sync/Async Contracts & Bottlenecks:**
  - **Process & FSM inventory:** Enumerate processes, workers, jobs, actors, and state machines via `codebase-memory-mcp` (`search_graph`, `trace_path(mode="data_flow"|"cross_service")`, `query_graph`) + `repowise get_execution_flows`. Map `spawn -> transitions -> completion / cancel / timeout / error`; flag untracked spawns, missing terminals, or implicit state mutations.
  - **Sync vs. Async boundaries & contracts:** Audit bridges (queues, channels, blocking I/O or locks inside async executors, IPC/RPC/DB handoffs, backpressure, cancellation, idempotent retries) for races, missing contracts, or head-of-line blocking.
  - **Live Log, DB & Trace Forensics (`/ce-debug` discipline):** Never judge logging from static code alone. Sample bounded real runtime/worker/DB/test logs (`tail -n 120`, `jq`, `rg --max-count 80`) and `repowise evidence status` (OTel `traces.json`, error/DB plugins) alongside code call chains; try to reconstruct 1–3 concrete runs from logs alone and classify every break or information deficit by `root_cause`:
    - `context_drop`: `run_id`/`trace_id`/`span_id`/`parent_span_id`/`job_id`/`tx_id` dropped across spawns, pools, queues, retries, or RPC/DB hops;
    - `missing_lifecycle_pair`: start logged without terminal `completed|failed|cancelled|timed_out` event (or vice versa);
    - `db_blind_spot`: opaque DB calls lacking pool wait, `BEGIN -> COMMIT/ROLLBACK` span, duration, rows affected, lock/deadlock/serialization retries (`40001`/`40P01`), or `sqlcommenter`/DB trace tags;
    - `missing_decision_context`: generic `"failed"`/`"done"` logs missing `state_from -> state_to`, trigger/guard, cardinality, retry `attempt`/`backoff_ms`, queue wait, or `error_class` (`retryable|fatal`);
    - `level_or_format_noise`: unstructured free text, swallowed errors (`catch {}`/`let _ = ...`), critical transitions hidden at `DEBUG`/`TRACE`, or noisy micro-logs without a canonical wide-event summary per unit of work.
    See [references/log-and-db-trace-forensics.md](references/log-and-db-trace-forensics.md) for the forensics rubric and target canonical wide-event schema.
  - **Pipeline bottleneck attribution:** Trace critical path end-to-end for serialization points, N+1 calls, lock contention, unbounded queues, redundant I/O, or missing batching (`repowise perf` + code evidence; mark unmeasured items `UNVERIFIED`).
- **Slice F *(included by default in bare/full runs; filterable via `ddia`/`data`/`storage`/`db`/`consistency`; skip on `quick`/`lite` or `no-ddia`)* — Data-Intensive Architecture (`ddia-systems` Lens):**
  - Audit the data layer across the **7 `ddia-systems` domains** (mark genuinely inapplicable distributed domains `N/A`; never fabricate distributed requirements on local single-process tools):
    1. **`data_model`:** Relational vs. document vs. graph fit, schema-on-write vs. schema-on-read, impedance mismatch, schema evolution.
    2. **`storage`:** B-tree vs. LSM vs. columnar vs. in-memory fit, read/write amplification, compaction/VACUUM, index selectivity, sequential/N+1 scans.
    3. **`replication`:** Leader/replica durability (sync vs. async), replication lag anomalies (read-your-writes, monotonic reads, causality), conflict resolution/CRDTs (`N/A` if single-node).
    4. **`partitioning`:** Key-range vs. hash partitioning, hot-key/celebrity skew, local vs. global secondary indexes, rebalancing (`N/A` if unsharded).
    5. **`transactions`:** Actual vs. assumed isolation level (Read Committed / Snapshot Isolation / SSI / 2PL), write skew, lost updates, phantom reads, explicit locking (`SELECT FOR UPDATE` / optimistic checks), long locks across network I/O, sagas vs. fragile 2PC.
    6. **`stream_derived`:** System of record vs. derived stores (caches, search indexes, materialized views), dual-write races vs. transactional outbox / CDC / event sourcing, idempotent consumers, checkpoint/offset commit order, replayability.
    7. **`fault_tolerance`:** Fault classification (transient vs. corruption vs. poison pill), tuned timeouts (>p99, <cascade), exponential backoff + jitter, circuit breakers, backpressure, safety vs. liveness, tested crash/failover recovery.
  - Pair with `Slice D` when both run: unlogged DDIA hazards (deadlock retries, outbox lag, breaker trips) are both `ddia_risk` and `trace_gap` (`db_blind_spot`). See [references/ddia-audit-checklist.md](references/ddia-audit-checklist.md) and [`ddia-systems`](../ddia-systems/SKILL.md).
- **Slice E *(included by default in bare/full runs when `S1` proves concrete gaps; filterable via `sota`/`benchmark`/`research`; skip on `quick`/`lite` or `no-sota`)* — External Best-Practices & Ecosystem Benchmark:**
  - Run **after** `S1` proves concrete gaps (architecture, FSM, live-log/DB tracing, bottlenecks, or DDIA risks). Auto-detect stack from manifests (`Cargo.toml`, `package.json`, `go.mod`, `pyproject.toml`, etc.).
  - Invoke `deep-research` (parallel read-only `self(flash)` scouts across `exa`, `keenable`, `jina`, `2brain`, or `search_web` fallback) scoped strictly to proven gaps: canonical wide-event / OTel / `sqlcommenter` / structured FSM logging patterns, DDIA data-architecture patterns, and standard crates/libraries for the detected stack.
  - Judge every candidate with `ce-pov` (`adopt` | `pilot` | `reject`, primary-source URL, rationale, integration cost) and fold winners into `S5`.

### `S2_MATURITY_MATRIX` — Evidence-Anchored 8-Axis Scorecard (`0–3`)

Score `0–3` (`N/A` only when inapplicable): **`0`** Absent · **`1`** Stub/Partial · **`2`** Wired E2E (edge-case/test gaps remain) · **`3`** Verified & Hardened (wired E2E + passing automated verification/CI evidence in this run; never award `3` from static reading alone).

| # | Axis | What It Evaluates |
| --- | --- | --- |
| 1 | **Functional Completeness & Spec Parity** | Delivery against stated plans, protocols, and feature-parity targets |
| 2 | **End-to-End Wiring & Cascade** | Clean chaining across real workflows without manual glue or broken contracts |
| 3 | **Architectural Integrity & Boundaries** | Single source of truth, ADR seams, data-layer invariants (`ddia-systems`), zero duplication |
| 4 | **Semantic & Cognitive Depth** | Domain model accuracy, state/graph/memory/reasoning richness (or `N/A`) |
| 5 | **Agent Friendliness & Harness Readiness** | `AGENTS.md`, fast-fail checks, deterministic tests, compact CLI output, 1x quota |
| 6 | **Verification, Reliability & Regression Safety** | Test matrix coverage, isolation/fault-tolerance safety, CI health, no silent degradations |
| 7 | **Observability & Metrics Delta** | Correlated process/DB/trace transparency, canonical log quality, measured metrics delta |
| 8 | **Operational, Security & Doc Hygiene** | Sync across `README`/`CHANGELOG`/`ADR`, onboarding clarity, secret/safety gates |

Output columns: `Axis | Score (0–3) | Prev / Delta | Evidence (file/symbol/test/metric) | Concrete Gap / Risk` (`—` on baseline review).

### `S3_WORKFLOWS_AND_MULTI_ROLE` — Bird's-Eye Synthesis & Previous-Review Delta

1. **Delta vs. Previous Review *(when `latest_jsonl` existed)*:** Score movement (`prev_total -> score_total`), gap lifecycle (**Closed**, **Recurring** across `>= 2` reviews, **Regressed**, **New**), and metrics delta (`prev -> current`).
2. **Intent -> Wiring -> Reality:** **Unlocked E2E workflows (3–5)** with exact entrypoints; **Broken seams, regressions & duplication (2–4)**; **Measured metrics** (unmeasured targets marked `UNVERIFIED`).
3. **Three Orthogonal Roles (2–4 crisp bullets each):**
   - **Architect / Systems Engineer:** Top structural, data-layer (DDIA), or contract fragility and highest-value simplification.
   - **AI Agent / Harness Consumer:** Where autonomous agents lose tokens, hit friction, or misread conventions.
   - **End User / Operator:** Most visible UX, log/trace transparency, default-behavior, or diagnostic gap.

### `S4_PERSIST_ARTIFACTS` — Save Tracked Review & Update Manifest

Skip when `no-save` is passed.
1. Ensure `<explainers-dir>/` exists and check `git check-ignore -q <explainers-dir>` (warn if ignored; never force-add).
2. Write `<explainers-dir>/<review-id>.md` (pure Markdown, YAML frontmatter, repo-relative links).
3. Write `<explainers-dir>/<review-id>.jsonl` (single-line JSON records: `meta`, 8× `axis`, `workflow`s, `metric`s, `gap`s with stable kebab-case `gap_id`s, 3× `role_note`, plus optional `process_flow`, `trace_gap`, `bottleneck`, `ddia_risk`, `sota_option`).
4. Update `<explainers-dir>/manifest.json` cleanly (preserve `reviews[]`, append or replace on `overwrite`, update `latest_*`).

### `S5_GAP_TO_WAVE_ROADMAP` — Chat Delivery (`ce-noslop`) & `/ce-help` Handoff

Deliver a crisp executive summary in chat (`ce-noslop`: decision first, exact numbers, clickable artifact links unless `no-save`, zero filler):
1. **Executive Verdict (2–3 sentences):** Maturity score (with delta), biggest real outcome, and highest-leverage bottleneck.
2. **8-Axis Maturity Matrix** (`S2`) + **Previous-Review Delta** (if prior review existed).
3. **Extended Lens Tables *(only for slices that ran)*:**
   - `Slice D`: Process/FSM gaps, Live-Log & DB `trace_gap`s (`root_cause`, `observed_in_logs`), bottlenecks (`measured` vs `UNVERIFIED`).
   - `Slice F`: DDIA `ddia_risk` table (`domain`, `failure_mode`, `current_guarantee`, `severity`, `evidence`, `remediation`; inapplicable domains as `N/A`).
   - `Slice E`: External SOTA/logging/DDIA options (`adopt`/`pilot`/`reject`) with primary-source citations.
4. **Prioritized Gap-Closure Backlog:** `P0` (broken seams, regressions, isolation/data hazards, critical log/trace blind spots), `P1` (planned intent, bottlenecks, canonical logging upgrades), `P2` (strategic next leap), `Cut / Defer`.
5. **Recommended Next Waves (`/ce-help` Routing):** 1–3 ordered thin waves mapped to exact commands (`/ce-debug <log-or-bug>`, `/ce-pov <ddia-or-boundary>`, `/ce-plan <wave>`, `/ce-brainstorm <feature>`, `/repo-next auto <wave>`). Stop without editing source files and let the user choose.

## Mandatory Worker Hygiene Block (Paste into `research` Scout Briefs)

```text
Execution hygiene:
1. Code graph first (if active/indexed): use codebase-memory-mcp (project: <project>) before shell rg/grep; omit if no code graph is active. Read whole key files in parallel rather than repeated narrow slices.
2. Zero single-tool exploratory turns: batch-read target files in turn 1 and chain read-only shell probes with bounded stdout (--stat, --max-count 80, head -n 80, tail -n 120).
3. Strictly read-only: never edit files, run mutating formatters, or commit.
4. Evidence only: cite exact file:line, symbol, log line, or command output for every finding; mark anything unchecked as UNVERIFIED.
5. Compact return: respond with bulleted Findings, Verified Evidence, Gaps/Regressions (noting status of prior gap_ids if provided), and Unverified Items only.
```
