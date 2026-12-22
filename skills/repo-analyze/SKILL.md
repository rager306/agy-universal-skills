---
name: repo-analyze
description: >-
  Deep repository analysis with longitudinal comparison against the previous
  review: audits Intent vs. Reality, end-to-end wiring, optional runtime/FSM/
  tracing/bottleneck and external SOTA benchmark lenses, measured metrics delta
  (codebase-memory-mcp + repowise), an evidence-backed 8-axis maturity matrix
  (0-3), multi-role bird's-eye critique, and a Gap-to-Wave roadmap routed via
  /ce-help, persisted as tracked explainer artifacts (manifest.json +
  review-dd-mm-yyyy.md + .jsonl).
argument-hint: "[optional: focus, 'runtime'|'fsm', 'sota'|'benchmark', 'since <ref>', 'against <spec/system>', 'deep', 'no-save', or 'overwrite']"
disable-model-invocation: true
compatibility: >-
  Works on Antigravity (Ubuntu CLI, Windows IDE/App, WSL) and oh-my-pi (omp);
  read-only on source code and auto-discovers codebase-memory-mcp, repowise,
  2brain, search MCPs (exa, keenable, jina), token-audit, agy-doctor,
  agy-dream, and Compound Engineering skills.
license: MIT
---

# Repo Analyze (`/repo-analyze`) — Holistic Longitudinal Audit & Gap-to-Wave Roadmap

Perform a rigorous, evidence-backed bird's-eye analysis of the current repository, compare it against the previous recorded review (when present), score maturity objectively across orthogonal planes and roles, uncover unfinished intentions, broken seams, duplications, or regressions, persist the review as a tracked explainer artifact (`manifest.json` + `review-dd-mm-yyyy.md` + `review-dd-mm-yyyy.jsonl`), and route the concrete Gap-to-Wave roadmap through `/ce-help`.

## Hard Operating Boundaries

1. **Read-only on source code, cache-safe, narrow artifact writes only:** Do **not** edit workspace source files, tests, or configs, run mutating formatters, create git commits, or enter `plan_mode` (mode switches invalidate cached prompt prefixes). The **only** files `/repo-analyze` may write are the tracked review artifacts under `<explainers-dir>/` (`manifest.json`, `review-dd-mm-yyyy.md`, `review-dd-mm-yyyy.jsonl`). When `no-save` is passed, stay 100% write-free and output to chat only.
2. **1x standard quota, oh-my-pi (`omp`) & standalone IDE fallback:** Never call `define_subagent` or create/use custom `agents/*.md` (4x quota trap in Antigravity).
   - On small repositories or narrow focus scopes, run directly inline in 1–2 batched read-only turns.
   - On medium/large repositories, dispatch **2–3 parallel read-only scouts** using the **Worker Hygiene Block** below: in Antigravity use `invoke_subagent(TypeName="research", Model="flash")` (never `xhigh`; never spawn `/swarm` for an audit); in `oh-my-pi` (`omp`) use `task` with bundled `scout` / `reviewer` on the fast (`smol`) tier.
   - **Standalone IDE fallback:** If neither `invoke_subagent` nor `task` is available, run the exact same scout slices sequentially inline.
3. **Code-graph & repowise first, zero blind-grep bloat:** Route each signal to its primary engine:
   - **`codebase-memory-mcp` (structural AST/call/dataflow graph):** use `get_architecture`, `detect_changes`, `search_graph`, `get_file_outline`, `trace_path` (`data_flow` / `cross_service`), and `query_graph` before shell `rg`/`grep`.
   - **`repowise` (git history, risk, hygiene, workspace contracts & runtime evidence, if active/indexed):** use `get_overview`, `get_execution_flows`, `get_dead_code`, `get_risk`, `get_health` (for fast read-only audit triage instead of burning `codescene` calls), `repowise report --format json --since-last`, `repowise doc-drift --check`, `repowise workspace check/metrics/diagnostics`, and `repowise evidence status` — never run bare `repowise init --yes` inside an audit.
   - Read whole key files in parallel rather than repeated narrow slices; bound all shell stdout (`--stat`, `--max-count 80`, `-n 15`).
4. **Evidence grounding floor (`ce-pov` / `ce-explain` discipline):** Never issue an unearned score or claim. Every matrix row, workflow claim, and metric must cite live repository evidence (`file:line`, symbol, passing test/CLI output, or commit). Clearly separate *verified behavior*, *documented rationale*, *inference*, and *`UNVERIFIED`* (anything not checked in this run). Never mark code "wired" if it is stubbed, dead code, or disconnected from live entrypoints.
5. **Auto-discovered specs (100% stack-agnostic):** Never assume external protocols or domain checklists. Extract the repository's own goals, specifications, feature-parity targets, and adjacent-system boundaries from `STRATEGY.md`, `README.md`, `CONCEPTS.md`, `docs/plans/`, `docs/adr/`, `docs/solutions/`, `CHANGELOG.md`, optional `2brain` recall, and the user's arguments (`focus`, `against <spec/system>`, `since <ref>`).

## Tracked Artifact Location & Longitudinal Schema

### Artifact Root Resolution
- Check `<repo-root>/.compound-engineering/config.yaml` for a live `docs_root:` key (never read `docs_root` from `config.local.yaml`; validate that it resolves inside `<repo-root>` and not under `.git/`).
- Set `<explainers-dir>` to `<docs_root>/explainers` when `docs_root` is explicitly set; otherwise default to `.compound-engineering/artifacts/explainers` (relative to `<repo-root>`).
- Before writing, check `git check-ignore -q <explainers-dir>`. If ignored by `.gitignore`, warn the user explicitly (for `.compound-engineering/`, un-ignore requires `.compound-engineering/*` + `!.compound-engineering/artifacts/` + `!.compound-engineering/artifacts/explainers/`, not bare `.compound-engineering/`; adjust for custom `docs_root`; never run `git add -f`).

### Three-File Longitudinal Contract (`<explainers-dir>/`)

1. **`manifest.json` (`schema: "repo-analyze.manifest/v1"`):** O(1) longitudinal index read in `S0` so future runs locate the previous review in one read without scanning old Markdown files:
   ```json
   {
     "schema": "repo-analyze.manifest/v1",
     "latest_review_id": "review-09-12-2026",
     "latest_date": "2026-12-09",
     "latest_sha": "abc1234",
     "latest_md": "review-09-12-2026.md",
     "latest_jsonl": "review-09-12-2026.jsonl",
     "reviews": [
       {
         "review_id": "review-09-12-2026",
         "date": "2026-12-09",
         "dd_mm_yyyy": "09-12-2026",
         "head_sha": "abc1234",
         "branch": "main",
         "focus": "full",
         "score_total": 19,
         "score_max": 24,
         "p0_open": 0,
         "p1_open": 2,
         "md_path": "review-09-12-2026.md",
         "jsonl_path": "review-09-12-2026.jsonl",
         "prev_review_id": null
       }
     ]
   }
   ```
2. **`review-dd-mm-yyyy.jsonl` (`schema: "repo-analyze.record/v1"`):** Machine-readable typed JSONL snapshot (one JSON object per line, zero multi-line blobs) consumed by subsequent `/repo-analyze` runs, `jq`, CI, or knowledge pipelines. Record `kind` values:
   - `meta`: `{ schema, review_id, kind: "meta", ts, head_sha, branch, prev_review_id, prev_sha, focus, score_total, score_max, spec_targets[], unverified_count }`
   - `axis`: `{ schema, review_id, kind: "axis", axis_id: 1..8, name, score, prev_score, delta, evidence[], gap }`
   - `workflow`: `{ schema, review_id, kind: "workflow", status: "unlocked"|"broken_seam"|"regression", name, entrypoint, evidence, gap }`
   - `metric`: `{ schema, review_id, kind: "metric", name, prev, current, delta, verified: true|false, source }`
   - `gap`: `{ schema, review_id, kind: "gap", gap_id, priority: "P0"|"P1"|"P2"|"cut", status: "new"|"recurring"|"closed"|"regressed", first_seen, title, evidence, next_cmd, repowise_id? }`
   - `role_note`: `{ schema, review_id, kind: "role_note", role: "architect"|"agent"|"operator", points[] }`
   - Optional extended record kinds emitted when `Slice D` (`runtime`/`fsm`) or `Slice E` (`sota`/`benchmark`) runs:
     - `process_flow`: `{ schema, review_id, kind: "process_flow", name, process_type, mode: "sync"|"async"|"hybrid", spawn, transitions[], terminals[], contracts_ok: true|false, evidence, gap }`
     - `trace_gap`: `{ schema, review_id, kind: "trace_gap", boundary, missing_fields[], severity: "P0"|"P1"|"P2", evidence, remediation }`
     - `bottleneck`: `{ schema, review_id, kind: "bottleneck", stage, mechanism, measured: true|false, metric, evidence, fix_hint }`
     - `sota_option`: `{ schema, review_id, kind: "sota_option", target_gap, option, verdict: "adopt"|"pilot"|"reject", source_url, rationale }`
3. **`review-dd-mm-yyyy.md`:** Human-readable pure Markdown explainer (CE-compatible: YAML frontmatter carrying `schema: "repo-analyze.review/v1"`, `title`, `date`, `dd_mm_yyyy`, `review_id`, `input_shape: "recap"`, `subject`, `head_sha`, `branch`, `prev_review_id`, `score_total`, `score_max`, `focus`, `unverified: true|false`, `unverified_count`; repo-relative links only; no HTML tags; Mermaid diagrams optional).
4. **Collision & `overwrite` rule:** Compute `dd-mm-yyyy` from local date. If `review-dd-mm-yyyy.md` or `.jsonl` already exists and `overwrite` was **not** passed, allocate the next unused suffix `review-dd-mm-yyyy-2`, `review-dd-mm-yyyy-3`, etc., so earlier same-day snapshots are never clobbered. When `overwrite` targets an existing entry (including `latest_review_id`), step back to that entry's `prev_review_id` as the comparison baseline (or `null` if it was the first review) so a review never compares against itself.

## Execution Flow (`S0 -> S5`)

### `S0_SCOPE_AND_BASELINE` — Single Batched Grounding Turn

Execute all applicable read-only probes in parallel:
1. **Previous Review Baseline:** Check `<explainers-dir>/manifest.json`. If present, select the comparison baseline (`latest_jsonl`, or when `overwrite` replaces `latest_review_id`, the preceding entry referenced by its `prev_review_id`) and read that single `.jsonl` file (never bulk-read old `.md` files) to load prior axis scores, metrics, `prev_sha`, and open `gap_id`s.
2. **Intent & Governance Docs:** Read `[Workspace Snapshot]` (if injected) plus `STRATEGY.md`, `README.md`, `AGENTS.md`, `CODING_STANDARDS.md`, `CONCEPTS.md`, `CHANGELOG.md`, and list `docs/plans/`, `docs/adr/`, `docs/solutions/` (skip missing files cleanly).
3. **Git & Window Delta:** Run one chained read-only command: `git status --short && git log --oneline -n 15`; if `since <ref>` or `prev_sha` is present, guard with `git cat-file -e <ref>^{commit} 2>/dev/null && git diff --stat <ref>..HEAD` so a rebased/GC'd SHA degrades gracefully instead of failing the probe.
4. **Code Graph & Repo Intelligence (`codebase-memory-mcp` + `repowise`, if active):** Run `get_architecture` and `detect_changes` (or `index_status`) on `codebase-memory-mcp`; when `repowise` is indexed, also pull `get_overview` (or `repowise report --format json --since-last` + `repowise events --since 7d`) in one read-only probe.
5. **Prior Decisions (`2brain`, if active):** Run one read-only `tb_query(action: "search")` scoped to the repository name or user focus to surface prior design intent, constraints, or rejected paths (never call `tb_mutate`).
6. **Extract Spec Targets & Choose Execution Mode:** List the concrete goals/specs/boundaries discovered from the repo and user arguments, then choose inline execution (small repo/narrow scope) or 2–3 parallel `research(flash)` scouts (medium/large repo).

### `S1_EVIDENCE_HARVEST` — Parallel Read-Only Slices

Cover these orthogonal slices (either via parallel `research(flash)` scouts or batched inline reads):

- **Slice A — Architecture, End-to-End Wiring & Spec Parity:**
  - Trace real entrypoints (CLI commands, HTTP/RPC/MCP handlers, hooks, jobs) through their call chains (`trace_path` / `search_graph`, paired with `repowise` `get_execution_flows`, `get_dead_code`, and `workspace check` / `workspace metrics` / `workspace diagnostics` when available) to verify what is genuinely wired end-to-end.
  - Identify unglued seams, placeholder stubs (`TODO`/`FIXME`/`unimplemented!`), orphaned modules, architecture cycles, cross-repo contract gaps, ADR drift, and functional duplication with adjacent systems.
  - Check planned deliverables from `docs/plans/` / `STRATEGY.md` / `against <spec/system>` and verify whether each prior `gap_id` from `latest_jsonl` (and open `repowise report` `fl_*` items) is now `closed`, `recurring`, or `regressed`.
- **Slice B — Metrics Delta, Reliability & Agent-Harness Readiness:**
  - Inspect recent test/lint/CI state (read existing configs/workflows, inspect live CI results for `HEAD` if available, or run the repo's fast read-only test/lint checks when verifying whether an axis earns score `3`; never mutate files).
  - Gather concrete before/after metrics (compared against previous review's `metric` records when present, plus `repowise doc-drift --check`, `get_risk`, `get_health`, `coverage status`, `evidence status`, and `token-audit` / `agy-doctor` telemetry when relevant). Reserve `codescene` for commit/PR boundary gates rather than read-only audits.
  - Spot silent degradations, regressions, or unchecked failure paths.
  - Audit the **5 Agent-Harness Readiness pillars**: (1) agent context layer (`AGENTS.md`, ADRs, explicit anti-patterns), (2) fast-fail mechanical gates (single-command lint/typecheck/validate), (3) deterministic fast tests & contracts, (4) git/PR/secret discipline, (5) safety boundaries & 1x quota hygiene.
- **Slice C *(optional — run when `deep` or `against <spec/system>` is passed)* — Contract, Semantic & Cognitive Depth:**
  - Deep-check protocol/schema compliance, state-machine invariants, domain semantics, graph/memory/reasoning fidelity, and boundary error handling against the named specification.
- **Slice D *(optional — run when `runtime`, `fsm`, `pipeline`, `tracing`, `bottleneck`, or `deep` is passed)* — Process/FSM Lifecycle, Sync/Async Contracts, Tracing Gaps & Pipeline Bottlenecks:**
  - **Process & FSM inventory:** Enumerate every process, worker, job, actor, task type, and state machine using `codebase-memory-mcp` (`search_graph`, `trace_path(mode="data_flow"|"cross_service")`, `query_graph`) plus `repowise` `get_execution_flows`. Map each from `spawn -> state transitions -> completion / cancel / timeout / error`, flagging untracked spawns, missing terminal states, or implicit state mutations.
  - **Sync vs. Async boundaries & contracts:** Map every sync/async bridge (queues, channels, blocking I/O or locks inside async executors, IPC/RPC/DB handoffs, backpressure, cancellation propagation, idempotent retries) and identify missing contracts, races, or head-of-line blocking.
  - **Observability, tracing & logging continuity:** Verify whether every process/FSM emits correlated structured lifecycle telemetry (`run_id` / `trace_id` / `span_id` / `state_from -> state_to` / `duration_ms` / `outcome`) so an operator can reconstruct any individual process or FSM run end-to-end from logs alone. Explicitly list **logging/tracing breaks** where correlation context drops across async spawns, thread pools, retries, or error paths. When `repowise` is present, inspect `repowise evidence status` (ingested OpenTelemetry `traces.json`, error/DB N+1 plugins) and flag un-ingested telemetry (`repowise evidence setup` / `repowise evidence add traces.json`).
  - **Pipeline bottleneck attribution:** Trace the critical path end-to-end and identify concrete serialization points, N+1 calls, lock contention, unbounded queues, redundant I/O, or missing batching/caching (`repowise perf` / ingested profiles + code evidence; cite `file:line`, and mark unmeasured bottlenecks `UNVERIFIED`).
- **Slice E *(opt-in — run when `sota`, `benchmark`, or `research` is passed)* — External Best-Practices & Ecosystem Benchmark:**
  - Run **after** `S1` proves concrete architectural, FSM, tracing, or bottleneck gaps. Auto-detect the repository's language/stack from manifests (`Cargo.toml`, `package.json`, `go.mod`, `pyproject.toml`, etc.) so `/repo-analyze` stays 100% stack-agnostic.
  - Invoke the `deep-research` workflow (parallel read-only `self(flash)` scouts routed across available `exa`, `keenable`, `jina`, and `2brain` MCPs, or built-in `search_web` fallback) scoped strictly to the proven gaps: proven architectural patterns, methods, and mature standard crates/libraries for the detected stack.
  - Judge every candidate option with `ce-pov` discipline (`adopt` | `pilot` | `reject` with primary-source URL, rationale, and integration cost) and fold winners into the `S5` Gap-to-Wave roadmap.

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

Every row in the output table **must** include: `Axis | Score (0–3) | Prev / Delta | Evidence (file/symbol/test/metric) | Concrete Gap / Risk` (show `—` in `Prev / Delta` when this is the baseline review).

### `S3_WORKFLOWS_AND_MULTI_ROLE` — Bird's-Eye Synthesis & Previous-Review Delta

1. **Delta vs. Previous Review *(when `latest_jsonl` existed)*:**
   - Score movement (`prev_total -> score_total`, noting every improved or regressed axis).
   - Gap lifecycle: **Closed** (`gap_id`s resolved since `prev_sha`), **Recurring / Stalled** (still open across `>= 2` reviews), **Regressed**, and **New**.
   - Metrics delta (`prev -> current` with verification status).
2. **Intent -> Wiring -> Reality Summary:**
   - **Unlocked E2E workflows (3–5):** Concrete sequences/tasks solvable end-to-end today, citing exact entrypoints or commands.
   - **Broken seams, regressions & duplication (2–4):** Sequences that almost work or break at a specific boundary, regressions introduced during recent waves, and overlaps with adjacent systems to cut.
   - **Measured metrics:** Concrete before/after numbers; mark any unmeasured target explicitly as `UNVERIFIED`.
3. **Three Orthogonal Roles (strictly 2–4 crisp bullets each):**
   - **Architect / Systems Engineer:** Top structural fragility, invariant/contract risk, and highest-value simplification.
   - **AI Agent / Harness Consumer:** Where autonomous coding agents lose tokens, hit friction, or misread conventions today.
   - **End User / Operator:** Most visible "last-mile" UX, default-behavior, or diagnostic gap.

### `S4_PERSIST_ARTIFACTS` — Save Tracked Review & Update Manifest

Skip this phase when `no-save` is passed.
1. Ensure `<explainers-dir>/` exists and check `git check-ignore -q <explainers-dir>` (warn if ignored; never force-add).
2. Write `<explainers-dir>/<review-id>.md` (pure Markdown, YAML frontmatter, repo-relative links).
3. Write `<explainers-dir>/<review-id>.jsonl` (valid single-line JSON per record: `meta`, 8× `axis`, `workflow`s, `metric`s, `gap`s with stable kebab-case `gap_id`s, 3× `role_note`).
4. Update `<explainers-dir>/manifest.json` cleanly (preserving all previous entries in `reviews[]`, appending the new entry or updating in place on `overwrite`, and updating `latest_*` pointers).

### `S5_GAP_TO_WAVE_ROADMAP` — Chat Delivery (`ce-noslop`) & `/ce-help` Handoff

Deliver a crisp executive summary in chat (applying `ce-noslop`: decision first, exact facts/numbers, clickable links to the saved `review-dd-mm-yyyy.md`, `review-dd-mm-yyyy.jsonl`, and `manifest.json` — omitting file links when `no-save` is active — zero filler):
1. **Executive Verdict (2–3 sentences):** Overall maturity score (with delta vs. previous review if available), biggest real outcome achieved, and single highest-leverage bottleneck.
2. **8-Axis Maturity Matrix** (compact table from `S2`) + **Previous-Review Delta** (if prior review existed).
3. **Runtime / FSM / Tracing / Bottleneck & SOTA Tables *(include when `Slice D` or `Slice E` ran)*:** Compact tables covering process/FSM lifecycle gaps, logging/trace breaks, critical-path bottlenecks (`measured` vs `UNVERIFIED`), and `adopt`/`pilot`/`reject` external SOTA/library options with primary-source citations.
4. **Prioritized Gap-Closure Backlog ("Finish What Was Intended"):**
   - **`P0` (Fix Now):** Broken E2E seams, regressions, contract/security defects, critical tracing blind spots.
   - **`P1` (Complete Core Intent):** Unfinished planned features, pipeline bottlenecks, or parity gaps from repo specs.
   - **`P2` (Strategic Next Leap):** Semantic/cognitive depth, harness upgrades, SOTA library adoptions, missing observability.
   - **`Cut / Defer`:** Explicit scope discipline — what to prune, retire, or keep outside this repository's boundaries.
5. **Recommended Next Waves (`/ce-help` Routing):** 1–3 ordered thin waves mapped to exact commands (e.g. `/ce-debug <bug>`, `/ce-pov <boundary-question>`, `/ce-plan <wave>`, `/ce-brainstorm <feature>`, `/ce-ideate <area>`, or `/repo-next auto <wave>`). Stop without editing source files and let the user choose which wave to execute.

## Mandatory Worker Hygiene Block (Paste into `research` Scout Briefs)

```text
Execution hygiene:
1. Code graph first (if active/indexed): use codebase-memory-mcp (project: <project>) before shell rg/grep; omit if no code graph is active. Read whole key files in parallel rather than repeated narrow slices.
2. Zero single-tool exploratory turns: batch-read target files in turn 1 and chain read-only shell probes with bounded stdout (--stat, --max-count 80, head -n 80).
3. Strictly read-only: never edit files, run mutating formatters, or commit.
4. Evidence only: cite exact file:line, symbol, or command output for every finding; mark anything unchecked as UNVERIFIED.
5. Compact return: respond with bulleted Findings, Verified Evidence, Gaps/Regressions (noting status of prior gap_ids if provided), and Unverified Items only.
```
