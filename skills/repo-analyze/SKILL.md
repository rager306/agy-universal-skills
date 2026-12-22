---
name: repo-analyze
description: >-
  Full longitudinal repository audit by default (bare /repo-analyze runs all
  slices: Intent vs. Reality, E2E wiring, contract/semantic depth, runtime/FSM/
  live-log-DB-trace forensics (/ce-debug), 7-domain DDIA data-systems,
  hardcode/fixed-cap externalization, and external SOTA benchmarks via
  exa/keenable), with metrics delta (codebase-memory-mcp + repowise), 8-axis
  maturity matrix (0-3), multi-role critique, and Gap-to-Wave roadmap via
  /ce-help, persisted as tracked explainer artifacts (manifest.json +
  review-dd-mm-yyyy.md + .jsonl).
argument-hint: "[default: full audit (all slices); optional: 'quick'|'lite', focus, 'runtime'|'logs'|'ddia'|'hardcode'|'sota', 'no-sota'|'no-hardcode', 'since <ref>', 'against <spec>', 'no-save', 'overwrite']"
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

Run an evidence-backed bird's-eye analysis of the repository, compare it against the previous review (when present), score maturity across orthogonal planes and roles, expose unfinished intentions, broken seams, data-layer risks, hardcodes/fixed caps, logging/tracing blind spots, duplications, or regressions, persist tracked artifacts (`manifest.json` + `review-dd-mm-yyyy.md` + `review-dd-mm-yyyy.jsonl`), and route the Gap-to-Wave roadmap through `/ce-help`.

## Hard Operating Boundaries

1. **Read-only on source code, cache-safe, narrow artifact writes only:** Never edit source files, tests, or configs, run mutating formatters, commit, or enter `plan_mode` (busts cached prefixes). Only write tracked review artifacts under `<explainers-dir>/`. With `no-save`, write zero files and reply in chat only.
2. **1x standard quota, oh-my-pi (`omp`) & standalone IDE fallback:** Never call `define_subagent` or custom `agents/*.md` (4x quota trap).
   - Small repos / narrow scopes: run inline in 1–2 batched read-only turns.
   - Medium / large repos: dispatch **3 parallel read-only scouts** with the **Worker Hygiene Block** below: in Antigravity use `invoke_subagent(TypeName="research", Model="flash")` (never `xhigh`, never `/swarm`); in `omp` use `task` with bundled `scout` / `reviewer` (`smol` tier).
   - **Standalone IDE fallback:** If neither `invoke_subagent` nor `task` is available, run the same scout slices sequentially inline.
3. **Code-graph & repowise first, zero blind-grep bloat:**
   - **`codebase-memory-mcp`:** `get_architecture`, `detect_changes`, `search_graph`, `get_file_outline`, `trace_path` (`data_flow` / `cross_service`), `query_graph` before shell `rg`/`grep`.
   - **`repowise` (if indexed):** `get_overview`, `get_execution_flows`, `get_dead_code`, `get_risk`, `get_health` (fast read-only triage instead of burning `codescene`), `report --format json --since-last`, `doc-drift --check`, `workspace check/metrics/diagnostics`, `evidence status` — never run bare `repowise init --yes`.
   - Read whole key files in parallel; bound shell stdout (`--stat`, `--max-count 80`, `-n 15`, `tail -n 120`).
4. **Evidence grounding floor (`ce-pov` / `ce-explain` / `/ce-debug`):** Every score, workflow claim, log diagnosis, DDIA risk, hardcode finding, and metric must cite live evidence (`file:line`, symbol, log excerpt, test/CLI output, or commit). Separate *verified behavior*, *documented rationale*, *inference*, and *`UNVERIFIED`*. Never mark stubbed/disconnected code "wired".
5. **Auto-discovered specs (100% stack-agnostic):** Extract goals, parity targets, and adjacent-system boundaries from `STRATEGY.md`, `README.md`, `CONCEPTS.md`, `docs/plans/`, `docs/adr/`, `docs/solutions/`, `CHANGELOG.md`, optional `2brain` recall, and user arguments.

## Tracked Artifact Location & Longitudinal Schema

- **Root:** Check `<repo-root>/.compound-engineering/config.yaml` for live `docs_root:` (never `config.local.yaml`; must stay inside `<repo-root>` and outside `.git/`). Use `<docs_root>/explainers` when set, else `.compound-engineering/artifacts/explainers`. Check `git check-ignore -q <explainers-dir>` before writing (warn if ignored; never `git add -f`).
- **1. `manifest.json` (`schema: "repo-analyze.manifest/v1"`):** O(1) index read in `S0`: `{ schema, latest_review_id, latest_date, latest_sha, latest_md, latest_jsonl, reviews: [{ review_id, date, dd_mm_yyyy, head_sha, branch, focus, score_total, score_max, p0_open, p1_open, md_path, jsonl_path, prev_review_id }] }` (ISO `YYYY-MM-DD`, `review-dd-mm-yyyy`, `score_max: 24`).
- **2. `review-dd-mm-yyyy.jsonl` (`schema: "repo-analyze.record/v1"`):** One JSON object per line. Record `kind` values:
  - `meta`: `{ schema, review_id, kind: "meta", ts, head_sha, branch, prev_review_id, prev_sha, focus, score_total, score_max, spec_targets[], unverified_count }`
  - `axis`: `{ schema, review_id, kind: "axis", axis_id: 1..8, name, score, prev_score, delta, evidence[], gap }`
  - `workflow`: `{ schema, review_id, kind: "workflow", status: "unlocked"|"broken_seam"|"regression", name, entrypoint, evidence, gap }`
  - `metric`: `{ schema, review_id, kind: "metric", name, prev, current, delta, verified: true|false, source }`
  - `gap`: `{ schema, review_id, kind: "gap", gap_id, priority: "P0"|"P1"|"P2"|"cut", status: "new"|"recurring"|"closed"|"regressed", first_seen, title, evidence, next_cmd, repowise_id? }`
  - `role_note`: `{ schema, review_id, kind: "role_note", role: "architect"|"agent"|"operator", points[] }`
  - Extended kinds (`Slice D`, `Slice F`, `Slice G`, `Slice E`):
    - `process_flow`: `{ schema, review_id, kind: "process_flow", name, process_type, mode: "sync"|"async"|"hybrid", spawn, transitions[], terminals[], contracts_ok: true|false, evidence, gap }`
    - `trace_gap`: `{ schema, review_id, kind: "trace_gap", boundary, root_cause: "context_drop"|"missing_lifecycle_pair"|"db_blind_spot"|"missing_decision_context"|"level_or_format_noise", observed_in_logs: true|false, missing_fields[], severity: "P0"|"P1"|"P2", evidence, remediation }`
    - `bottleneck`: `{ schema, review_id, kind: "bottleneck", stage, mechanism, measured: true|false, metric, evidence, fix_hint }`
    - `ddia_risk`: `{ schema, review_id, kind: "ddia_risk", domain: "data_model"|"storage"|"replication"|"partitioning"|"transactions"|"stream_derived"|"fault_tolerance", failure_mode, current_guarantee, severity: "P0"|"P1"|"P2", evidence, remediation }`
    - `hardcode_cap`: `{ schema, review_id, kind: "hardcode_cap", category: "silent_cap"|"ops_magic_number"|"env_coupling"|"imperative_rule"|"scattered_config", target_layer: "runtime_config"|"reference_catalog"|"declarative_policy"|"adaptive_or_paginated", value, locations[], silent_truncation: true|false, reload_class: "boot_time"|"hot_reload", severity: "P0"|"P1"|"P2", remediation }`
    - `sota_option`: `{ schema, review_id, kind: "sota_option", target_gap, option, verdict: "adopt"|"pilot"|"reject", source_url, rationale }`
- **3. `review-dd-mm-yyyy.md`:** Pure Markdown explainer (YAML frontmatter: `schema: "repo-analyze.review/v1"`, `title`, `date`, `dd_mm_yyyy`, `review_id`, `input_shape: "recap"`, `subject`, `head_sha`, `branch`, `prev_review_id`, `score_total`, `score_max`, `focus`, `unverified: true|false`, `unverified_count`; repo-relative links; no HTML tags).
- **4. Collision & `overwrite`:** Compute `dd-mm-yyyy` from local date. Without `overwrite`, allocate `-2`, `-3`, etc. On `overwrite` of an existing entry (including `latest_review_id`), compare against its `prev_review_id` (or `null` if first).

## Execution Flow (`S0 -> S5`)

### `S0_SCOPE_AND_BASELINE` — Single Batched Grounding Turn

Run applicable read-only probes in parallel:
1. **Previous Review Baseline:** Read `<explainers-dir>/manifest.json` (if present) and only the single comparison `.jsonl` file (never bulk-read old `.md` files).
2. **Intent & Governance Docs:** Read `[Workspace Snapshot]` plus `STRATEGY.md`, `README.md`, `AGENTS.md`, `CODING_STANDARDS.md`, `CONCEPTS.md`, `CHANGELOG.md`; list `docs/plans/`, `docs/adr/`, `docs/solutions/`.
3. **Git & Window Delta:** `git status --short && git log --oneline -n 15`; if `since <ref>` or `prev_sha` exists, guard with `git cat-file -e <ref>^{commit} 2>/dev/null && git diff --stat <ref>..HEAD`.
4. **Code Graph & Repo Intelligence:** `codebase-memory-mcp` (`get_architecture` + `detect_changes`/`index_status`); when `repowise` is indexed, `get_overview` (or `report --format json --since-last` + `events --since 7d`).
5. **Prior Decisions (`2brain`, if active):** One read-only `tb_query(action: "search")` scoped to repo name or focus (never `tb_mutate`).
6. **Activate Slices & Execution Mode (Default = Full Audit):**
   - **No arguments (bare `/repo-analyze`) or `deep` / `full`:** Run **ALL slices (`A + B + C + D + F + G`, then `E` on proven gaps)** (`focus: "full"`). On medium/large repos dispatch **3 parallel `research(flash)` scouts** (`Scout 1: A+C+G`, `Scout 2: B+F`, `Scout 3: D`), then `Slice E` (`self(flash)`) on top proven gaps; on small repos or standalone IDE run inline.
   - **Narrowing modifiers:** `quick` / `lite` runs `A + B` only; `no-sota` / `no-ddia` / `no-runtime` / `no-hardcode` skips that slice; explicit slice filters (`runtime`/`fsm`/`logs`, `ddia`/`data`, `hardcode`/`caps`, `sota`/`benchmark`) or subsystem `focus` runs `A + B` plus the requested slice(s).

### `S1_EVIDENCE_HARVEST` — Parallel Read-Only Slices

- **Slice A — Architecture, E2E Wiring & Spec Parity:**
  - Trace real entrypoints (CLI, HTTP/RPC/MCP, hooks, jobs) via `trace_path` / `search_graph` + `repowise` (`get_execution_flows`, `get_dead_code`, `workspace check/metrics/diagnostics`).
  - Flag broken seams, stubs (`TODO`/`FIXME`/`unimplemented!`), orphaned modules, cycles, cross-repo contract gaps, ADR drift, and overlap with adjacent systems; classify prior `gap_id`s + `repowise` `fl_*` (`closed`, `recurring`, `regressed`).
- **Slice B — Metrics Delta, Reliability & Agent-Harness Readiness:**
  - Inspect test/lint/CI configs and live CI for `HEAD` (or run fast read-only checks to verify score `3`; never mutate files).
  - Gather before/after metrics (vs. previous `metric` records + `repowise doc-drift --check`, `get_risk`, `get_health`, `coverage status`, `evidence status`, `token-audit`/`agy-doctor`). Reserve `codescene` for commit/PR boundaries.
  - Audit the **5 Agent-Harness pillars**: context layer (`AGENTS.md`, ADRs), fast-fail gates, deterministic tests, git/PR/secret discipline, safety boundaries & 1x quota hygiene.
- **Slice C *(default in bare/full; skip on `quick`/`lite`)* — Contract, Semantic & Cognitive Depth:**
  - Deep-check protocol/schema compliance, state-machine invariants, domain semantics, graph/memory/reasoning fidelity, and boundary error handling against discovered specs.
- **Slice D *(default in bare/full; filter: `runtime`/`fsm`/`pipeline`/`tracing`/`logs`/`observability`/`bottleneck`; skip: `quick`/`lite`/`no-runtime`)* — Process/FSM Lifecycle, Live Log & DB Trace Forensics (`/ce-debug`), Sync/Async Contracts & Bottlenecks:**
  - **Process & FSM inventory:** Enumerate processes, workers, jobs, actors, and FSMs via `codebase-memory-mcp` (`search_graph`, `trace_path(mode="data_flow"|"cross_service")`, `query_graph`) + `repowise get_execution_flows`. Map `spawn -> transitions -> completion/cancel/timeout/error`.
  - **Sync vs. Async contracts:** Audit queues, channels, blocking I/O or locks inside async executors, IPC/RPC/DB handoffs, backpressure, cancellation, and idempotent retries.
  - **Live Log, DB & Trace Forensics (`/ce-debug` discipline):** Sample bounded real runtime/worker/DB/test logs (`tail -n 120`, `jq`, `rg --max-count 80`) and `repowise evidence status` (OTel `traces.json`, DB/error plugins) alongside code; attempt to reconstruct 1–3 runs from logs alone and classify every deficit by `root_cause`:
    - `context_drop`: `run_id`/`trace_id`/`span_id`/`parent_span_id`/`job_id`/`tx_id` lost across spawns, pools, queues, retries, or RPC/DB hops;
    - `missing_lifecycle_pair`: start without terminal `completed|failed|cancelled|timed_out` event (or vice versa);
    - `db_blind_spot`: opaque DB calls lacking pool wait, `BEGIN -> COMMIT/ROLLBACK` span, duration, rows affected, lock/deadlock/serialization retries (`40001`/`40P01`), or `sqlcommenter`/DB trace tags;
    - `missing_decision_context`: generic `"failed"`/`"done"` logs missing `state_from -> state_to`, trigger/guard, cardinality, retry `attempt`/`backoff_ms`, queue wait, or `error_class` (`retryable|fatal`);
    - `level_or_format_noise`: unstructured text, swallowed errors (`catch {}`/`let _ = ...`), critical transitions at `DEBUG`/`TRACE`, or noisy micro-logs without a canonical wide-event summary.
    See [references/log-and-db-trace-forensics.md](references/log-and-db-trace-forensics.md).
  - **Bottleneck attribution:** Critical-path serialization points, N+1 calls, lock contention, unbounded queues, redundant I/O, missing batching (`repowise perf` + code evidence; mark unmeasured items `UNVERIFIED`).
- **Slice F *(default in bare/full; filter: `ddia`/`data`/`storage`/`db`/`consistency`; skip: `quick`/`lite`/`no-ddia`)* — Data-Intensive Architecture (`ddia-systems` Lens):**
  - Audit all **7 `ddia-systems` domains** (mark genuinely inapplicable distributed domains `N/A`):
    1. `data_model`: relational/document/graph fit, schema-on-write vs. schema-on-read, impedance mismatch, schema evolution.
    2. `storage`: B-tree/LSM/columnar/in-memory fit, read/write amplification, compaction/VACUUM, index selectivity, sequential/N+1 scans.
    3. `replication`: sync vs. async durability, replication lag anomalies (read-your-writes, monotonic reads, causality), conflict resolution/CRDTs (`N/A` if single-node).
    4. `partitioning`: key-range vs. hash, hot-key/celebrity skew, local vs. global secondary indexes, rebalancing (`N/A` if unsharded).
    5. `transactions`: actual vs. assumed isolation (Read Committed/Snapshot/SSI/2PL), write skew, lost updates, phantom reads, `SELECT FOR UPDATE`/optimistic checks, long locks across I/O, sagas vs. 2PC.
    6. `stream_derived`: system of record vs. derived stores (caches, indexes, views), dual-write races vs. outbox/CDC/event sourcing, idempotent consumers, checkpoint/offset order, replayability.
    7. `fault_tolerance`: fault classification (transient vs. corruption vs. poison pill), tuned timeouts (>p99, <cascade), exponential backoff + jitter, circuit breakers, backpressure, safety vs. liveness, tested failover/recovery.
  - Pair with `Slice D`: unlogged DDIA hazards (deadlock retries, outbox lag, breaker trips) are both `ddia_risk` and `trace_gap` (`db_blind_spot`). See [references/ddia-audit-checklist.md](references/ddia-audit-checklist.md) and [`ddia-systems`](../ddia-systems/SKILL.md).
- **Slice G *(default in bare/full; filter: `hardcode`/`caps`/`limits`/`config`; skip: `quick`/`lite`/`no-hardcode`)* — Hardcode, Fixed Caps & Config/Catalog Externalization:**
  - Separate fast-changing data/knobs from slow-changing code: hunt **5 anti-patterns** — `silent_cap` (`LIMIT N`, `slice(0, K)`, `top_k`, fixed buffer/pool/page caps silently truncating data or capping throughput), `ops_magic_number` (buried timeouts, retries, batch sizes, TTLs, thresholds/weights), `env_coupling` (machine-local paths, URLs/ports, pinned model IDs, table/bucket names), `imperative_rule` (growing `match`/`switch` domain lists, allow/denylists, routing/regex maps), and `scattered_config` (raw `env` reads with divergent defaults / no startup validation). Group duplicate/conflicting values into `locations[]` (split-brain detection).
  - Map each finding to its **`target_layer`** (`runtime_config` with startup schema + safe defaults, `reference_catalog` versioned JSON/YAML/DB dictionary, `declarative_policy` rule/FSM manifest, or `adaptive_or_paginated` cursor/hardware-derived limit) and **`reload_class`** (`boot_time` vs `hot_reload`).
  - **Safe-list (`keep_in_code`):** Never flag documented DoS/safety caps that fail loudly, protocol/crypto constants, compiler-checked invariants, or test fixtures. Escalate `silent_truncation: true` to `P0`/`P1` and check cap-hit logging (`Slice D`). See [references/hardcode-and-caps-audit.md](references/hardcode-and-caps-audit.md).
- **Slice E *(default in bare/full when `S1` proves concrete gaps; filter: `sota`/`benchmark`/`research`; skip: `quick`/`lite`/`no-sota`)* — External Best-Practices & Ecosystem Benchmark:**
  - Auto-detect stack from manifests (`Cargo.toml`, `package.json`, `go.mod`, `pyproject.toml`, etc.) and run `deep-research` (parallel `self(flash)` scouts across `exa`, `keenable`, `jina`, `2brain`, or `search_web` fallback) scoped strictly to proven gaps: canonical wide-event/OTel/`sqlcommenter`/FSM logging, DDIA patterns, config/policy externalization, and mature standard libraries. Judge each candidate with `ce-pov` (`adopt` | `pilot` | `reject`, primary URL, rationale).

### `S2_MATURITY_MATRIX` — Evidence-Anchored 8-Axis Scorecard (`0–3`)

Score `0–3` (`N/A` if inapplicable): **`0`** Absent · **`1`** Stub/Partial · **`2`** Wired E2E · **`3`** Verified & Hardened (wired E2E + passing automated verification/CI evidence in this run; never `3` from static reading alone).

| # | Axis | What It Evaluates |
| --- | --- | --- |
| 1 | **Functional Completeness & Spec Parity** | Delivery against stated plans, protocols, and feature-parity targets |
| 2 | **End-to-End Wiring & Cascade** | Clean chaining across real workflows without manual glue or broken contracts |
| 3 | **Architectural Integrity & Boundaries** | Single source of truth, ADR seams, DDIA data invariants, zero duplication or config/hardcode drift |
| 4 | **Semantic & Cognitive Depth** | Domain model accuracy, state/graph/memory/reasoning richness (or `N/A`) |
| 5 | **Agent Friendliness & Harness Readiness** | `AGENTS.md`, fast-fail checks, deterministic tests, compact CLI output, 1x quota |
| 6 | **Verification, Reliability & Regression Safety** | Test matrix coverage, isolation/fault-tolerance safety, CI health, no silent degradations |
| 7 | **Observability & Metrics Delta** | Correlated process/DB/trace transparency, canonical log quality, measured metrics delta |
| 8 | **Operational, Security & Doc Hygiene** | Sync across `README`/`CHANGELOG`/`ADR`, onboarding clarity, secret/safety gates |

Columns: `Axis | Score (0–3) | Prev / Delta | Evidence (file/symbol/test/metric) | Concrete Gap / Risk` (`—` on baseline).

### `S3_WORKFLOWS_AND_MULTI_ROLE` — Bird's-Eye Synthesis & Previous-Review Delta

1. **Delta vs. Previous Review *(when `latest_jsonl` existed)*:** Score movement (`prev_total -> score_total`), gap lifecycle (**Closed**, **Recurring** `>= 2` reviews, **Regressed**, **New**), metrics delta.
2. **Intent -> Wiring -> Reality:** **Unlocked E2E workflows (3–5)**; **Broken seams, regressions & duplication (2–4)**; **Measured metrics** (unmeasured = `UNVERIFIED`).
3. **Three Orthogonal Roles (2–4 bullets each):** **Architect / Systems Engineer** (structural, DDIA, hardcode/config fragility & simplification); **AI Agent / Harness Consumer** (token waste, friction, convention gaps); **End User / Operator** (UX, log/trace transparency, tunability, diagnostics).

### `S4_PERSIST_ARTIFACTS` — Save Tracked Review & Update Manifest

Skip when `no-save` is passed. Ensure `<explainers-dir>/` exists, warn if gitignored (never `git add -f`), write `<review-id>.md` + `<review-id>.jsonl` (`meta`, 8× `axis`, `workflow`s, `metric`s, `gap`s, 3× `role_note`, plus `process_flow`, `trace_gap`, `bottleneck`, `ddia_risk`, `hardcode_cap`, `sota_option`), and update `manifest.json`.

### `S5_GAP_TO_WAVE_ROADMAP` — Chat Delivery (`ce-noslop`) & `/ce-help` Handoff

Deliver a crisp executive summary (`ce-noslop`: decision first, exact numbers, clickable artifact links unless `no-save`, zero filler):
1. **Executive Verdict (2–3 sentences):** Score + delta, biggest outcome, single highest-leverage bottleneck.
2. **8-Axis Maturity Matrix** (`S2`) + **Previous-Review Delta**.
3. **Extended Lens Tables *(for slices that ran)*:** `Slice D` (process/FSM, live-log/DB `trace_gap` with `root_cause` & `observed_in_logs`, bottlenecks), `Slice F` (`ddia_risk` table, `N/A` domains noted), `Slice G` (`hardcode_cap` table with `target_layer`, `locations`, `silent_truncation`, `reload_class`), `Slice E` (`sota_option` with `adopt`/`pilot`/`reject` & URLs).
4. **Prioritized Gap-Closure Backlog:** `P0` (broken seams, regressions, isolation/data hazards, `silent_truncation` caps, critical log blind spots), `P1` (planned intent, bottlenecks, config/catalog externalization, canonical logging), `P2` (strategic leap), `Cut / Defer`.
5. **Recommended Next Waves (`/ce-help`):** 1–3 ordered thin waves mapped to exact commands (`/ce-debug`, `/ce-pov`, `/ce-plan`, `/ce-brainstorm`, `/repo-next auto <wave>`). Stop without editing source files and let the user choose.

## Mandatory Worker Hygiene Block (Paste into `research` Scout Briefs)

```text
Execution hygiene:
1. Code graph first (if active/indexed): use codebase-memory-mcp (project: <project>) before shell rg/grep; omit if no code graph is active. Read whole key files in parallel rather than repeated narrow slices.
2. Zero single-tool exploratory turns: batch-read target files in turn 1 and chain read-only shell probes with bounded stdout (--stat, --max-count 80, head -n 80, tail -n 120).
3. Strictly read-only: never edit files, run mutating formatters, or commit.
4. Evidence only: cite exact file:line, symbol, log line, or command output for every finding; mark anything unchecked as UNVERIFIED.
5. Compact return: respond with bulleted Findings, Verified Evidence, Gaps/Regressions (noting status of prior gap_ids if provided), and Unverified Items only.
```
