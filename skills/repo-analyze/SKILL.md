---
name: repo-analyze
description: >-
  Full longitudinal repository audit by default (bare /repo-analyze runs all
  slices: Intent vs. Reality, E2E wiring, 4-plane concurrency/FSM/ordering/
  overload audit graph, live-log-DB-trace forensics (/ce-debug), 7-domain DDIA
  data-systems, hardcode/fixed-cap externalization, and external SOTA
  benchmarks via exa/keenable), with metrics delta (codebase-memory-mcp +
  repowise), 10-axis maturity matrix (0-3, score_max 30 + V0-V4 verification
  ladder), multi-role critique, and CI fitness-ratchet Gap-to-Wave roadmap via
  /ce-help, persisted as tracked artifacts (manifest.json +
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

Run an evidence-backed bird's-eye analysis of the repository, compare against the previous review, score maturity across 10 orthogonal axes (`0–3`, `score_max: 30`) and 3 roles, audit the **4-plane typed concurrency/FSM/ordering/overload graph**, expose unfinished intent, data-layer risks, hardcodes/fixed caps, and logging/tracing blind spots, persist tracked artifacts (`manifest.json` + `review-dd-mm-yyyy.md` + `review-dd-mm-yyyy.jsonl`), and route the Gap-to-Wave roadmap (with CI fitness-function ratchets) through `/ce-help`.

## Hard Operating Boundaries

1. **Read-only on source code, cache-safe, narrow artifact writes only:** Never edit source files, tests, or configs, run mutating formatters, commit, or enter `plan_mode` (busts cached prefixes). Only write tracked review artifacts under `<explainers-dir>/`. With `no-save`, write zero files and reply in chat only.
2. **1x standard quota, oh-my-pi (`omp`) & standalone IDE fallback:** Never call `define_subagent` or custom `agents/*.md` (`1.5.17–1.5.31` 4x quota / `#2716` model override); omit `ask_question`/`update_steps` inside `1.6.0+` non-interactive subagent briefs. Small repos: run inline in 1–2 batched turns. Medium/large repos: dispatch **3 parallel read-only scouts** with the **Worker Hygiene Block** (`invoke_subagent(TypeName="research", Model="flash")` in Antigravity, never `xhigh`, never `/swarm`; `task` with `scout`/`reviewer` on `smol` in `omp`; sequential inline fallback in standalone IDE).
3. **Code-graph & repowise first, zero blind-grep bloat:** Use `codebase-memory-mcp` (`get_architecture`, `detect_changes`, `search_graph`, `get_file_outline`, `trace_path`, `query_graph`) before shell `rg`/`grep`; when `repowise` is indexed, use `get_overview`, `get_execution_flows`, `get_dead_code`, `get_risk`, `get_health` (keep `codescene` for commit/PR boundaries), `report --format json --since-last`, `doc-drift --check`, `workspace check/metrics/diagnostics`, `evidence status` (never bare `repowise init --yes`). Read whole key files in parallel; bound shell stdout (`--stat`, `--max-count 80`, `-n 15`, `tail -n 120`).
4. **Evidence provenance & blind-spot floor (`ce-pov` / `/ce-debug`):** Never mix exact graph facts with fragile naming heuristics. Tag findings with `confidence`: `proven_graph` | `observed_runtime` | `heuristic_needs_check`, cite live evidence (`file:line`, symbol, log line, test/CLI output), never mark stubbed/disconnected code "wired", and record static limits honestly in `coverage_blind_spots[]` + `UNVERIFIED`.
5. **Auto-discovered specs (100% stack-agnostic):** Extract goals, parity targets, and boundaries from `STRATEGY.md`, `README.md`, `CONCEPTS.md`, `docs/plans/`, `docs/adr/`, `docs/solutions/`, `CHANGELOG.md`, optional `2brain` recall, and user arguments.

## Tracked Artifact Location & Longitudinal Schema

- **Root:** Check `<repo-root>/.compound-engineering/config.yaml` for live `docs_root:` (never `config.local.yaml`; must resolve inside `<repo-root>` and outside `.git/`). Use `<docs_root>/explainers`, else `.compound-engineering/artifacts/explainers`. Check `git check-ignore -q <explainers-dir>` before writing (warn if ignored; never `git add -f`).
- **1. `manifest.json` (`schema: "repo-analyze.manifest/v1"`):** O(1) index read in `S0`: `{ schema, latest_review_id, latest_date, latest_sha, latest_md, latest_jsonl, reviews: [{ review_id, date, dd_mm_yyyy, head_sha, branch, focus, score_total, score_max, score_pct, verification_tier, p0_open, p1_open, md_path, jsonl_path, prev_review_id }] }` (ISO `YYYY-MM-DD`, `review-dd-mm-yyyy`, `score_max: 30` across active non-`N/A` axes; use `score_pct` + matching `axis_id`s `1..8` when comparing against legacy 8-axis reviews).
- **2. `review-dd-mm-yyyy.jsonl` (`schema: "repo-analyze.record/v1"`):** One JSON object per line. Record `kind` values:
  - `meta`: `{ schema, review_id, kind: "meta", ts, head_sha, branch, prev_review_id, prev_sha, focus, score_total, score_max, score_pct, verification_tier: "V0"|"V1"|"V2"|"V3"|"V4", spec_targets[], coverage_blind_spots[], unverified_count }`
  - `axis`: `{ schema, review_id, kind: "axis", axis_id: 1..10, name, score, prev_score, delta, evidence[], gap }`
  - `workflow`: `{ schema, review_id, kind: "workflow", status: "unlocked"|"broken_seam"|"regression", name, entrypoint, evidence, gap }`
  - `metric`: `{ schema, review_id, kind: "metric", name, prev, current, delta, verified: true|false, source }`
  - `gap`: `{ schema, review_id, kind: "gap", gap_id, priority: "P0"|"P1"|"P2"|"cut", status: "new"|"recurring"|"closed"|"regressed", first_seen, title, evidence, next_cmd, fitness_check?, repowise_id? }`
  - `role_note`: `{ schema, review_id, kind: "role_note", role: "architect"|"agent"|"operator", points[] }`
  - Extended kinds (`Slice D`, `Slice F`, `Slice G`, `Slice E`):
    - `process_flow`: `{ schema, review_id, kind: "process_flow", name, process_type, mode: "sync"|"async"|"hybrid", spawn, transitions[], terminals[], contracts_ok: true|false, evidence, gap }`
    - `boundary_contract`: `{ schema, review_id, kind: "boundary_contract", plane: "ownership_lifetime"|"state_protocol"|"ordering_authority"|"flow_overload", invariant, confidence: "proven_graph"|"observed_runtime"|"heuristic_needs_check", status: "ok"|"violated"|"unverified", evidence, severity: "P0"|"P1"|"P2", fitness_check }`
    - `trace_gap`: `{ schema, review_id, kind: "trace_gap", boundary, root_cause: "context_drop"|"missing_lifecycle_pair"|"db_blind_spot"|"missing_decision_context"|"level_or_format_noise", observed_in_logs: true|false, missing_fields[], severity: "P0"|"P1"|"P2", evidence, remediation }`
    - `bottleneck`: `{ schema, review_id, kind: "bottleneck", stage, mechanism, measured: true|false, metric, evidence, fix_hint }`
    - `ddia_risk`: `{ schema, review_id, kind: "ddia_risk", domain: "data_model"|"storage"|"replication"|"partitioning"|"transactions"|"stream_derived"|"fault_tolerance", failure_mode, current_guarantee, severity: "P0"|"P1"|"P2", evidence, remediation }`
    - `hardcode_cap`: `{ schema, review_id, kind: "hardcode_cap", category: "silent_cap"|"ops_magic_number"|"env_coupling"|"imperative_rule"|"scattered_config", target_layer: "runtime_config"|"reference_catalog"|"declarative_policy"|"adaptive_or_paginated", value, locations[], silent_truncation: true|false, reload_class: "boot_time"|"hot_reload", severity: "P0"|"P1"|"P2", remediation }`
    - `sota_option`: `{ schema, review_id, kind: "sota_option", target_gap, option, verdict: "adopt"|"pilot"|"reject", source_url, rationale }`
- **3. `review-dd-mm-yyyy.md`:** Pure Markdown explainer (YAML frontmatter: `schema: "repo-analyze.review/v1"`, `title`, `date`, `dd_mm_yyyy`, `review_id`, `input_shape: "recap"`, `subject`, `head_sha`, `branch`, `prev_review_id`, `score_total`, `score_max`, `score_pct`, `verification_tier`, `focus`, `unverified: true|false`, `unverified_count`; repo-relative links; no HTML tags).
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

- **Slice A — Architecture, Hexagonal Seams, E2E Wiring & Spec Parity:**
  - Trace real entrypoints via `trace_path` / `search_graph` + `repowise` (`get_execution_flows`, `get_dead_code`, `workspace check/metrics/diagnostics`). Flag inverted hexagonal/onion edges (domain importing adapters/infra), bypassed ports, missing anti-corruption forward seams for unstable upstreams, Intent-vs-Evidence boundary drift (`ARCHITECTURE.md`/`deny.toml` vs AST), broken seams, stubs (`TODO`/`FIXME`/`unimplemented!`), orphaned modules, cycles, and ADR drift; classify prior `gap_id`s + `repowise` `fl_*` (`closed`, `recurring`, `regressed`). See [references/boundaries-verification-integrity.md](references/boundaries-verification-integrity.md).
- **Slice B — Metrics Delta, Verification Integrity, Anti-Bloat & Agent-Harness Readiness:**
  - Inspect test/lint/CI configs and live CI for `HEAD` (or run fast read-only checks to verify score `3`; never mutate files); determine **`verification_tier` (`V0–V4`)** (`V0` none -> `V1` unit -> `V2` negative-space/paired + CI fitness ratchets -> `V3` cancel/fault/concurrency -> `V4` DST + same-seed `TRACE` meta-test or CI TLA+/model checking). Audit **verification integrity**: flag `read_text()`/markup pseudo-tests, weakened/co-edited holdout assertions, missing **semantic/situational/temporal domain tests** before UI, and heavyweight dependency bloat (`Cut / Defer`).
  - Gather before/after metrics (vs. previous `metric` records + `repowise` `0–10` `get_risk`, `doc-drift --check`, `get_health`, `coverage status`, `evidence status`, `token-audit`/`agy-doctor`) and audit the **5 Agent-Harness pillars** (`AGENTS.md`/ADRs, fast-fail gates, deterministic tests, git/secret discipline, safety & 1x quota).
- **Slice C *(default in bare/full; skip on `quick`/`lite`)* — Contract, Semantic, Data/KG Link Health & Cognitive Depth:**
  - Deep-check protocol/schema compliance, parse-don't-validate boundary types (flag `validate*` returning `bool`/`void` before partial mutation or `>= 3` coupled optional fields vs tagged union), read completeness envelopes (`Complete|Partial|Stale`), paired positive+negative-space assertions, and (on document/entity/graph repos) **Data/KG structural link health** (broken edges, orphan nodes, temporal validity windows, stale projections).
- **Slice D *(default in bare/full; filter: `runtime`/`fsm`/`pipeline`/`tracing`/`logs`/`observability`/`bottleneck`; skip: `quick`/`lite`/`no-runtime`)* — 4-Plane Concurrency/FSM/Ordering Graph, Live Log & DB Forensics (`/ce-debug`) & Bottlenecks:**
  - **4-Plane Typed Audit Graph (emit `process_flow` + `boundary_contract` records):**
    1. `ownership_lifetime`: structured concurrency (flag orphan `spawn`/`go`/`create_task` with dropped handle), cancel-safety inside `select!`/`timeout` loops (flag `Sender::send`, `write_all`, `read_exact`, `Mutex::lock` vs `reserve()`/`write_all_buf()`/`&mut pinned`), sync/async isolation (blocking I/O or sync `MutexGuard` across `.await`, infinite loop in `spawn_blocking`, side-effecting mutation awaited inline on client-cancelable socket).
    2. `state_protocol`: single transition authority (flag write fan-in `> 1` to `.state`/`.status` outside one `transition`/`step` module, non-exhaustive `match`/`_`), linear/one-shot `ack`/`reply`/`permit` CFG completeness on early returns, Sans-I/O determinism seam (no direct I/O, wall-clock, unseeded RNG, or unordered `HashMap`/`HashSet` iteration in FSM core).
    3. `ordering_authority`: single-writer-per-key serialization vs races or global-mutex bottlenecks, monotonic fencing tokens checked at storage (vs lease-only locks), deterministic idempotency keys + unique constraints for at-least-once delivery, atomic transactional outbox / single-journal commits (no dual-write DB+broker split-brain).
    4. `flow_overload`: bounded queues/semaphores (Little's Law $L = \lambda W$), fast load shedding (503/CoDel/LIFO), calibrated connect+request timeouts, single-layer retries with jittered backoff + local retry token buckets (no $k^N$ multi-layer retry storms), fast sync path isolated from slow async consolidation.
    See [references/concurrency-fsm-graph-audit.md](references/concurrency-fsm-graph-audit.md).
  - **Live Log, DB & Trace Forensics (`/ce-debug` discipline):** Sample bounded real runtime/worker/DB/test logs (`tail -n 120`, `jq`, `rg --max-count 80`) and `repowise evidence status` alongside code; reconstruct 1–3 runs from logs alone and classify deficits (`trace_gap.root_cause`): `context_drop`, `missing_lifecycle_pair`, `db_blind_spot` (pool wait, `BEGIN -> COMMIT/ROLLBACK`, duration, lock/deadlock/serialization retries `40001`/`40P01`, `sqlcommenter`/DB tags), `missing_decision_context` (`state_from -> state_to`, guard, retry/backoff, `error_class`), `level_or_format_noise` (unstructured text, swallowed errors, missing canonical wide-event summary). See [references/log-and-db-trace-forensics.md](references/log-and-db-trace-forensics.md).
  - **Bottleneck attribution:** Critical-path serialization, N+1 calls, lock contention, unbounded queues, redundant I/O, missing batching (`repowise perf` + code evidence; unmeasured = `UNVERIFIED`).
- **Slice F *(default in bare/full; filter: `ddia`/`data`/`storage`/`db`/`consistency`; skip: `quick`/`lite`/`no-ddia`)* — Data-Intensive Architecture (`ddia-systems` Lens):**
  - Audit all **7 `ddia-systems` domains** (mark genuinely inapplicable distributed domains `N/A`): `data_model`, `storage`, `replication`, `partitioning`, `transactions` (actual vs assumed isolation, write skew, lost updates, sagas vs 2PC), `stream_derived` (system of record vs derived stores, outbox/CDC/event sourcing, idempotent replay), `fault_tolerance` (fault classes, timeouts, backoff+jitter, safety vs liveness, crash recovery). Unlogged DDIA hazards emit both `ddia_risk` and `trace_gap` (`db_blind_spot`). See [references/ddia-audit-checklist.md](references/ddia-audit-checklist.md) and [`ddia-systems`](../ddia-systems/SKILL.md).
- **Slice G *(default in bare/full; filter: `hardcode`/`caps`/`limits`/`config`; skip: `quick`/`lite`/`no-hardcode`)* — Hardcode, Fixed Caps & Config/Catalog Externalization:**
  - Hunt **5 anti-patterns**: `silent_cap` (`LIMIT N`, `slice(0, K)`, `top_k`, fixed buffer/pool/page caps silently truncating data), `ops_magic_number` (buried timeouts/retries/batch sizes/TTLs/thresholds), `env_coupling` (machine-local paths, URLs/ports, pinned models, table/bucket names), `imperative_rule` (growing `match`/`switch` domain catalogs, allow/denylists, routing/regex maps), `scattered_config` (raw `env` reads with divergent defaults). Group split-brain duplicates into `locations[]`; map each to `target_layer` (`runtime_config`, `reference_catalog`, `declarative_policy`, `adaptive_or_paginated`) and `reload_class` (`boot_time`|`hot_reload`). Respect `keep_in_code` safe-list (loud DoS caps, protocol/crypto constants, compiler invariants, test fixtures); escalate `silent_truncation: true` to `P0`/`P1`. See [references/hardcode-and-caps-audit.md](references/hardcode-and-caps-audit.md).
- **Slice E *(default in bare/full when `S1` proves concrete gaps; filter: `sota`/`benchmark`/`research`; skip: `quick`/`lite`/`no-sota`)* — External Best-Practices & Ecosystem Benchmark:**
  - Auto-detect stack from manifests and run `deep-research` (parallel `self(flash)` scouts across `exa`, `keenable`, `jina`, `2brain`, or `search_web` fallback) scoped strictly to proven gaps (concurrency/cancel-safety/DST, canonical wide-event/OTel/`sqlcommenter` logging, DDIA, config/policy externalization, mature libraries). Judge each with `ce-pov` (`adopt` | `pilot` | `reject`, primary URL, rationale).

### `S2_MATURITY_MATRIX` — Evidence-Anchored 10-Axis Scorecard (`0–3`, `score_max: 30`)

Score `0–3` (`N/A` if inapplicable; compute `score_pct` over applicable axes): **`0`** Absent · **`1`** Stub/Partial · **`2`** Wired E2E · **`3`** Verified & Hardened (wired E2E + passing automated verification/CI in this run; never `3` from static reading alone).

| # | Axis | What It Evaluates |
| --- | --- | --- |
| 1 | **Functional Completeness & Spec Parity** | Delivery against stated plans, protocols, and feature-parity targets |
| 2 | **End-to-End Wiring & Cascade** | Clean chaining across real workflows without manual glue or broken contracts |
| 3 | **Architectural Integrity & Boundaries** | Single source of truth, ADR/layer seams, DDIA invariants, zero duplication or hardcode/config drift |
| 4 | **Semantic & Cognitive Depth** | Domain model accuracy, parse-don't-validate types, graph/memory/reasoning richness (or `N/A`) |
| 5 | **Agent Friendliness & Harness Readiness** | `AGENTS.md`, fast-fail checks, deterministic tests, compact CLI output, 1x quota |
| 6 | **Verification, Reliability & Regression Safety** | Test matrix + **`V0–V4` Verification Depth Tier**, CI fitness ratchets, no silent degradations |
| 7 | **Observability & Metrics Delta** | Correlated process/DB/trace transparency, canonical log quality, measured metrics delta |
| 8 | **Operational, Security & Doc Hygiene** | Sync across `README`/`CHANGELOG`/`ADR`, onboarding clarity, secret/safety gates |
| 9 | **Concurrency, Sync/Async & Overload Control** | Structured concurrency, cancel-safety, executor/lock isolation, bounded queues, retry token buckets & load shedding (or `N/A`) |
| 10 | **FSM Semantics, Ordering & Consistency** | Single transition authority, Sans-I/O seam, single-writer-per-key, fencing/idempotency, atomic outbox, paired assertions (or `N/A`) |

Columns: `Axis | Score (0–3) | Prev / Delta | Evidence (file/symbol/test/metric) | Concrete Gap / Risk` (`—` on baseline; note `N/A` axes explicitly).

### `S3_WORKFLOWS_AND_MULTI_ROLE` — Bird's-Eye Synthesis & Previous-Review Delta

1. **Delta vs. Previous Review *(when `latest_jsonl` existed)*:** Score movement (`prev_pct -> score_pct` + per-axis delta on shared `axis_id`s), `verification_tier` movement, gap lifecycle (**Closed**, **Recurring** `>= 2` reviews, **Regressed**, **New**), metrics delta.
2. **Intent -> Wiring -> Reality:** **Unlocked E2E workflows (3–5)**; **Broken seams, regressions & duplication (2–4)**; **Measured metrics** + explicit **`coverage_blind_spots[]`** (`UNVERIFIED`).
3. **Three Orthogonal Roles (2–4 bullets each):** **Architect / Systems Engineer** (concurrency/FSM/DDIA/hardcode fragility & simplification); **AI Agent / Harness Consumer** (token waste, friction, convention gaps); **End User / Operator** (UX, log/trace transparency, tunability, diagnostics).

### `S4_PERSIST_ARTIFACTS` — Save Tracked Review & Update Manifest

Skip when `no-save` is passed. Ensure `<explainers-dir>/` exists, warn if gitignored (never `git add -f`), write `<review-id>.md` + `<review-id>.jsonl` (`meta`, 10× `axis`, `workflow`s, `metric`s, `gap`s, 3× `role_note`, plus `process_flow`, `boundary_contract`, `trace_gap`, `bottleneck`, `ddia_risk`, `hardcode_cap`, `sota_option`), and update `manifest.json`.

### `S5_GAP_TO_WAVE_ROADMAP` — Chat Delivery (`ce-noslop`) & `/ce-help` Handoff

Deliver a crisp executive summary (`ce-noslop`: decision first, exact numbers, clickable artifact links unless `no-save`, zero filler):
1. **Executive Verdict (2–3 sentences):** Maturity score (`X/30`, `%`, delta) + `V0–V4` tier, biggest outcome, single highest-leverage bottleneck.
2. **10-Axis Maturity Matrix** (`S2`) + **Previous-Review Delta** + **Coverage Blind Spots**.
3. **Extended Lens Tables *(for slices that ran)*:** `Slice D` (4-plane `boundary_contract` with `confidence` & `fitness_check`, `process_flow`, live-log/DB `trace_gap` with `root_cause` & `observed_in_logs`, bottlenecks), `Slice F` (`ddia_risk`), `Slice G` (`hardcode_cap` with `target_layer` & `silent_truncation`), `Slice E` (`sota_option`).
4. **Prioritized Gap-Closure Backlog + ADR-Linked CI Fitness Ratchets:** `P0` (broken seams, hexagonal/port violations, cancel-safety/orphan/lock hazards, isolation/dual-write/fencing bugs, `silent_truncation` caps, critical log blind spots, weakened holdout tests), `P1` (planned intent, bottlenecks, config/catalog externalization, canonical logging, domain semantic/temporal tests), `P2`, `Cut / Defer` (including anti-bloat cuts) — map every `P0`/`P1` boundary defect to its governing ADR ID + concrete `fitness_check` ratchet.
5. **Recommended Next Waves (`/ce-help`):** 1–3 ordered thin waves mapped to exact commands (`/ce-debug`, `/ce-pov`, `/ce-plan`, `/ce-brainstorm`, `/repo-next auto <wave>`). Stop without editing source files and let the user choose.

## Mandatory Worker Hygiene Block (Paste into `research` Scout Briefs)

```text
Execution hygiene:
1. Code graph first (if active/indexed): use codebase-memory-mcp (project: <project>) before shell rg/grep; omit if no code graph is active. Read whole key files in parallel rather than repeated narrow slices.
2. Zero single-tool exploratory turns: batch-read target files in turn 1 and chain read-only shell probes with bounded stdout (--stat, --max-count 80, head -n 80, tail -n 120).
3. Strictly read-only: never edit files, run mutating formatters, or commit.
4. Evidence & provenance only: tag each finding proven_graph | observed_runtime | heuristic_needs_check with exact file:line, symbol, log line, or command output; list static blind spots explicitly as UNVERIFIED.
5. Compact return: respond with bulleted Findings, Verified Evidence, Gaps/Regressions (noting prior gap_ids + proposed fitness_check), and Coverage Blind Spots only.
```
