# System Design & Evolutionary Architecture Audit Checklist (`Slice H`)

Companion reference for `/repo-analyze` (`Slice H`: `sysdesign`, `design`, `trust`, `lifecycle`, `full`). Audits architectural perspectives, trust/authority boundaries, durability/upgrade semantics, resource economics, contract evolution, and governance enforceability with deterministic `codebase-memory-mcp` graph probes and `Buy / Cost / Evidence` discipline.

## Contents

- [Applicability Rule](#applicability-rule)
- [Six-Dimension System Design Rubric](#six-dimension-system-design-rubric)
- [Hybrid Graph Probes and Ratchet Workflow](#hybrid-graph-probes-and-ratchet-workflow)
- [Mandatory Buy / Cost / Evidence Filter](#mandatory-buy--cost--evidence-filter)
- [Mapping Findings to `review-dd-mm-yyyy.jsonl`](#mapping-findings-to-review-dd-mm-yyyyjsonl)

## Applicability Rule

Never fabricate distributed, multi-agent, or zero-downtime complexity on simple libraries, static sites, or local single-shot CLIs:

- **Single-process CLI or library:** Audit `ontology_perspectives`, `contract_evolution`, `resource_economics`, and `governance_mechanism`; audit `trust_authority` for secret/egress boundaries if the tool invokes external APIs or shells; mark inapplicable server-lifecycle checks (socket handoff, hot-swap) explicitly **`N/A`**.
- **Network services, daemons, data pipelines, or agentic platforms:** Audit all 6 dimensions and back every finding with live graph output, code lines, configs, or runtime logs.
- **Empty cell rule:** An empty perspective cell (e.g. `Why x Specification`) is a finding only when that perspective governs active risk; never demand documentation solely for checklist completeness.

## Six-Dimension System Design Rubric

| # | `system_design_risk.dimension` | What to Inspect in the Repo | Key Failure Modes to Catch | Primary Verification Source |
| --- | --- | --- | --- | --- |
| 1 | `ontology_perspectives` | `README.md`, `STRATEGY.md`, ADRs, Mermaid/C4 diagrams, routes, FSMs, DB schemas vs. live code symbols | **Perspective collision** (mixing steps `How`, owners `Who`, and deadlines `When` in one prose rule); **empty critical cells** (`Why x Specification` missing on caps/quotas, `When x Configuration` missing on versions); **entity identity drift** across docs/FSM/schema/runtime; **runtime-unbacked subsystem boxes** invented from PRDs instead of verified routes/symbols (**PRD Demotion Rule**: `Arch/Code truth > PRD/Prototype`); **diagram view smells** (naked cross-boundary edges, direct `External -> Store` or `Store -> Store` links, mixed business/tech views); **V1 over-splitting** (`Registry + Spec` without a current capability need or explicit split trigger). | `graph-probes.mjs` (`ADR`, `Diagram`, `DIAGRAM_ARROW`, `Route`, `IMPORTS`) + `docs/adr/` |
| 2 | `trust_authority` | Authz middleware, approval/confirmation paths, secret/env access, tool/API permission checks, subprocess/network egress, sandboxing | **Self-attested approval** (trusting a caller-supplied boolean like `user_confirmed` instead of deterministic server-side escalation + separate human channel); **secrets traversing untrusted/agent channels** (credentials passed as tool args/returns or "guarded only by prompts"); **unscoped tool availability** (ignoring `caller_identity x channel`, e.g. personal OBO credentials exposed in shared channels or background jobs); **regex permission checks** over raw shell/script text without static capability extraction and fail-closed `is_opaque`; missing **Defense-in-Depth** (`< 2` independent layers or `< 2` control types); implicit default egress. | `graph-probes.mjs` (`CONFIGURES -> EnvVar`, `SPAWNS`, `HTTP_CALLS`, `WRITES`) + auth/policy code |
| 3 | `durability_lifecycle` | Write ack paths, flush/fsync/marker logic, audit/governance ledgers, reload/upgrade scripts, systemd/container shutdown, pipeline exit handling | **Premature ack** (acknowledging writes before owning flush + recovery marker reach durable storage, inferring success from a counter, or aborting accepted writes on client disconnect); **collapsed ledgers** (mutating trust/review/revocation metadata inside immutable content artifacts instead of **Two Ledgers**); **stop-start outage window** (graceful drain without socket handoff / `SCM_RIGHTS` / systemd socket activation on long-lived services); **in-place hot-reload mutation** (mutating live config/indexes in place instead of hash-keyed immutable versions + atomic pointer swap); **process-vs-completion confusion** (treating `exit 0` as verified completion without a receipt or explicit `cannot_verify`). | Write/flush code + deployment units/Dockerfiles + `ingest_traces` / `Slice D` |
| 4 | `resource_economics` | Hot-loop lock/atomic usage, batch/flush boundaries, client/session/subprocess lifecycle, list/search API payloads, retention/TTL policies, incremental caches, SLO targets, AI/code split (if applicable) | **Synchronization granularity tax** (per-item locks/atomics inside hot loops instead of coarse snapshot swap or per-traversal guard); **per-call resource churn** (recreating HTTP/DB/MCP clients, sessions, runtimes, or serial subprocess forks inside request/tick loops instead of pooling/reusing); **unbounded operational growth** (append-only logs, audit/telemetry tables, or in-memory ledgers lacking TTL/retention/GC or rewriting full checkpoint files in `O(N^2)`); **serialized flushes** (holding a commit lock across `fsync`/RPC instead of in-flight ticketed group commit); **payload bloat** (list/search endpoints returning full bodies instead of **pointers-first** under dual count+byte caps with consistent out/in ID types, or N+1 handle FS roundtrips); **unmeasured SLO fabrication** (mixing **Measured / Proposed / Approved** SLO targets or copying doc examples as approved budgets); **misplaced LLM boundary** (delegating deterministic parsing/arithmetic/validation to an LLM instead of `deterministic-first` + `model-decides-code-computes` + stable prefix caching); **agent role aliasing** (reusing one persistent chat seat when the same role re-enters a task tree). | `graph-probes.mjs` (`alloc_in_loop`, `linear_scan_in_loop`, `unguarded_recursion`, `loop_depth`) + perf/SLO/retention configs |
| 5 | `contract_evolution` | Input validators, domain newtypes, error enums, published wire/config schemas, runtime output validation, migration suites, cross-file co-change & clones | **Collapsed error layers** (mixing boundary validation reports that collect all errors, construction invariants in validated newtypes, state-dependent typed error enums for `match`, and cross-layer context); **unvalidated runtime-vs-schema parity** (schemas committed in repo while CI never validates live runtime outputs against them, or dispatchers/importers silently completing unknown job kinds or ignoring `schemaVersion` instead of failing closed); **mutable `/current` schema validation** (consumers validating against `/current` instead of pinning immutable versioned schemas); **missing released-config compat suite** (no frozen golden fixtures proving past shipped configs migrate identically); **snapshot-only reimplementation checks** (missing live oracle differential CI / `args-drift` / `apidocs-drift`); **hidden cross-layer coupling** (high `FILE_CHANGES_WITH` co-change across separate layers or `SIMILAR_TO` copy-paste drift). | `graph-probes.mjs` (`FILE_CHANGES_WITH`, `SIMILAR_TO`, `RAISES`) + schema/test dirs |
| 6 | `governance_mechanism` | `AGENTS.md`, ADRs, CI workflows, linters, infra/deploy manifests, recurring review gaps, regression tests | **Unenforced prose wishes** (repo rules or ADRs lacking an explicit `[check]` CI or `[review]` human enforcement tag); **drifting limits instead of trades** (budgets that grow by exception rather than **budgets as trades** where adding N+1 retires or automates one); **comment-only invariants** (refactors moving spawn/lock/buffer boundaries without re-deriving invariants in code and proving the regression test fails when mutated); **unclosed recurring remarks** (`recurring >= 2` review gaps lacking a lint/fitness rule proven to fail on the offending code); **infra/deploy ADR blind spots** (Terraform/Docker/K8s/CI drift omitted from static review); **unanchored Q42 quality scenarios** (vague "fast/reliable" goals instead of `Context -> Stimulus -> Metric`). | CI configs + `manifest.json` recurring gaps + `docs/adr/` |

## Hybrid Graph Probes and Ratchet Workflow

When `codebase-memory-mcp` is installed and the repository is indexed, run the bundled deterministic probe script directly before LLM synthesis (never load the script source into context):

```bash
node <skill-dir>/scripts/graph-probes.mjs <repo-root> --json
```

- **Why deterministic probes come first:** Raw heuristic `boundaries` calls can misclassify common method names (e.g. `as_bytes`, `new`, `get`) across layers via low-confidence `unique_name` matching. `graph-probes.mjs` separates exact `IMPORTS`, high-confidence `CALLS` (`strategy != "unique_name"`, `confidence >= 0.75`), cross-module cycles, prod structural clones (`SIMILAR_TO` `jaccard >= 0.85`), scattered env reads (`CONFIGURES -> EnvVar` across `>= 3` non-config prod files), and cross-layer temporal coupling (`FILE_CHANGES_WITH`) as `proven_graph`, parses string-encoded numeric edge properties (`coupling_score`, `jaccard`) safely in JS, and keeps output bounded instead of dumping multi-megabyte `system_structure` payloads into context.
- **Ratchet mode (optional):** If `<repo-root>/.compound-engineering/arch-ratchet.json` exists (or `--ratchet <path>` is passed), `graph-probes.mjs` partitions findings into `tolerated` (`[TOL]`) and `new` (`[NEW]`) and reports closed baseline items. Pass `--fail-on-new` in CI to enforce a zero-new-violation ratchet, and `--write-ratchet` only when explicitly establishing or updating a baseline.
- **Graceful degradation:** If `codebase-memory-mcp` is unavailable or the repo is not indexed, `graph-probes.mjs` returns `status: "unavailable"` cleanly; fall back to `repowise` and bounded parallel reads, and record static limits in `coverage_blind_spots[]`.

## Mandatory Buy / Cost / Evidence Filter

Every `system_design_risk` and every architectural recommendation in `S5` must pass a 3-part justification before proposing new layers, patterns, or tooling:

1. **Buy:** The concrete failure mode or measured bottleneck eliminated (framed as a Quality Attribute Scenario `Context -> Stimulus -> Metric` when relevant).
2. **Cost:** Added complexity, compile/runtime overhead, operational surface, or context/token budget spent.
3. **Evidence:** Exact `file:line`, `proven_graph` probe result, benchmark, or incident log proving the risk is real today — never speculative scale.

## Mapping Findings to `review-dd-mm-yyyy.jsonl`

Emit one `system_design_risk` JSONL line per verified risk (and pair every `P0`/`P1` risk with a `gap` record linking its ADR ID and `[check]` fitness ratchet):

```json
{"schema":"repo-analyze.record/v1","review_id":"review-25-12-2026","kind":"system_design_risk","dimension":"trust_authority","pattern":"approval_gate","severity":"P0","confidence":"proven_graph","enforcement":"check","ratchet_status":"new","tradeoff":"Buy: eliminates self-attested destructive calls; Cost: 1 server-side policy table (~40 LOC); Evidence: src/tools/exec.mjs:44 trusts caller user_confirmed boolean","evidence":"src/tools/exec.mjs:44","remediation":"Compute risk class deterministically server-side and require out-of-band human confirmation token; add negative unit test"}
```

Pair `Slice H` with other slices rather than duplicating findings:
- **With `Slice A`:** Feed `graph-probes.mjs` `layer_inversions` (`proven_import_inversions` / `high_conf_call_inversions`) and `ADR`/`Diagram` surface directly into hexagonal and boundary-drift checks.
- **With `Slice D` & `Slice F`:** Cross-link `durability_lifecycle` (`ack_means_durable`, `two_ledgers`) with `boundary_contract` and `ddia_risk` without double-counting the same line; use 5-rule `file:line` deduplication (keep the higher severity and merge evidence).
- **With `Slice G`:** Feed `graph-probes.mjs` `cross_file_clone`, `cross_layer_co_change`, and `scattered_env_access` directly into `Slice G` (`bespoke_variant`, `registry_bypass`, `scattered_config`) and deduplicate matching `file:line` pairs in `S5` instead of opening duplicate `gap` records.
- **With `Slice E`:** Score external candidates across 5 sources (docs, source code, benchmarks/CVEs, maintenance cadence, fit) and classify as `direct-adoption | adaptation | interface-borrowing | reject` (mapped to `adopt | pilot | reject` in `sota_option.verdict`).
