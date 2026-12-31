# Data-Driven Architecture, Parameterization & Hardcode/Cap Audit (`Slice G`)

Companion reference for `/repo-analyze` (`Slice G`: `hardcode`, `caps`, `limits`, `config`, `data-driven`, included by default in bare/full runs; skip on `quick`/`lite` or `no-hardcode`).

## Contents

- [Core Principle — Rate-of-Change Separation & Data-Driven Generalization](#core-principle--rate-of-change-separation--data-driven-generalization)
- [1. Five Target Extraction Layers (`target_layer`)](#1-five-target-extraction-layers-target_layer)
- [2. Nine Anti-Patterns to Hunt (`category`)](#2-nine-anti-patterns-to-hunt-category)
- [3. Generalization & Anti-Inner-Platform Guardrails (`keep_in_code` + Rule of 3)](#3-generalization--anti-inner-platform-guardrails-keep_in_code--rule-of-3)
- [4. Safe Externalization Checklist (4 Mandatory Invariants)](#4-safe-externalization-checklist-4-mandatory-invariants)
- [5. Mapping Findings to `review-dd-mm-yyyy.jsonl`](#5-mapping-findings-to-review-dd-mm-yyyyjsonl)

## Core Principle — Rate-of-Change Separation & Data-Driven Generalization

Code carries the heaviest change lifecycle (edit -> build -> test -> review -> deploy -> restart). Operational knobs, domain dictionaries, scoring weights, routing policies, and per-source/per-profile variations change far more frequently. Leaving fast-changing facts or duplicated variant logic inside code causes release bottlenecks, **bespoke code proliferation**, **split-brain caps** across modules, invisible truncation as data scales, and inability to reuse one engine across environments or profiles.

The goal of `Slice G` is **targeted data-driven generalization without config-hell**: keep stable mechanics, security ceilings, and type invariants in one generic engine while expressing volatile parameters, dictionaries, policies, and variant profiles as schema-validated data.

## 1. Five Target Extraction Layers (`target_layer`)

Never dump reference dictionaries into `.env`, duplicate full pipelines per variant, or turn configs into Turing-complete scripts. Map every finding to its proper target layer:

| `target_layer` | What Belongs Here | Typical Hardcode or Bespoke Code Found | Expected Change Mechanism |
| --- | --- | --- | --- |
| `runtime_config` | Concurrency/worker caps, pool sizes, batch/chunk sizes, timeouts, retries/backoff, TTLs, rate limits, paths, URLs, active model IDs, feature flags | `MAX_CONCURRENCY = 4`, `timeout_ms = 30000`, `MODEL = "..."`, raw `env` reads bypassing a config hub | Single typed config layer (`env`/TOML/YAML/DB) with startup schema validation, explicit precedence (`CLI/env > config > defaults`), and safe defaults |
| `reference_catalog` | Taxonomies, classifiers, status/error/type catalogs, field/alias mappings, stop-words, provider/source registries, prompt/document templates | Giant `match`/`switch` chains, duplicated `KNOWN_TYPES` arrays, inline lookup/regex tables, domain lexicons inside core | Versioned JSON/YAML/TOML catalog or DB reference table (single source of truth, schema-validated, reloadable without recompile) |
| `declarative_policy` | Scoring weights, confidence/risk thresholds, allow/denylists, routing tables, FSM transition tables, SLA tiers | Nested `if (score > 0.72 && kind == "X")` in handlers, hardcoded FSM edge conditions | Declarative policy/rule manifest or table-driven FSM with tests on the rule engine instead of code edits per business rule |
| `adaptive_or_paginated` | Arbitrary `LIMIT 100`, `slice(0, 50)`, `top_k = 10`, fixed ring/channel buffers, hardcoded thread count (`4`) | Fixed ceilings that silently drop tail records or under-utilize host resources | Cursor/keyset pagination, bounded streaming/backpressure, hardware-derived defaults (`num_cpus`/memory budget), or explicit `truncated: true` + `next_cursor` contract |
| `generic_engine_profile` | Per-source collectors/parsers, per-tenant/per-venture workflows, per-channel publishers, multi-profile tool/pipeline definitions sharing one lifecycle | N separate copy-pasted modules, handlers, or client wrappers differing only by endpoints, selectors, field maps, or stage toggles | One generic parameterized engine + schema-validated declarative profile/template/plugin manifest (data-driven dispatch with contract tests on the engine) |

## 2. Nine Anti-Patterns to Hunt (`category`)

Combine `graph-probes.mjs` (`cross_file_clone`, `scattered_env_access`, `cross_layer_co_change`), `codebase-memory-mcp` (`search_graph`, `query_graph`), and bounded `rg --max-count 80` for numeric literals, `LIMIT`, `slice`, `take`, `timeout`, `env`, and parallel handler/driver families:

| `category` | Concrete Signal | Why It Hurts | Severity Rule |
| --- | --- | --- | --- |
| `silent_cap` | Fixed `LIMIT N`, `slice(0, K)`, `take(N)`, `top_k`, buffer/queue/page cap with no `truncated` flag, overflow metric, or pagination | Silent data loss or hidden throughput ceiling as volume grows | **`P0`/`P1`** whenever `silent_truncation: true` |
| `ops_magic_number` | Timeouts, retries, backoff, batch sizes, TTLs, cache caps, thresholds/weights embedded inside functions with no config binding | Cannot tune/calibrate per environment or under load without code deploy | **`P1`** on critical path; **`P2`** elsewhere |
| `env_coupling` | Hardcoded machine-local absolute paths, hardcoded URLs/IPs/ports, pinned model IDs, table/bucket names, hardcoded timezones | Breaks portability, staging/prod parity, or model/provider upgrades | **`P0`/`P1`** if breaks portability/security; else **`P2`** |
| `imperative_rule` | Growing `match`/`switch`/`if-else` domain catalogs, allow/denylists, routing tables, or regex maps in code | Every domain addition forces a full code release; high duplication risk | **`P1`** if duplicated/split-brain or high-churn; else **`P2`** |
| `scattered_config` | Raw `process.env.X` / `std::env::var("X")` / `os.getenv("X")` read across many files with inconsistent fallback defaults and no startup validation | Half-extracted config causes split-brain defaults and late runtime crashes | **`P1`** when defaults diverge across modules; else **`P2`** |
| `bespoke_variant` | `>= 2` parallel handlers, drivers, parsers, clients, or workflows duplicating the same lifecycle/pipeline with variant-specific branches or copy-paste clones (`SIMILAR_TO` `jaccard >= 0.85`) | Multiplies maintenance surface and bug-fix shotgun surgery whenever shared behavior evolves | **`P1`** if `>= 2` active variants share lifecycle or `>= 3` clones/branches; else **`P2`** |
| `registry_bypass` | Repo already has a central config hub, dictionary store, or port, yet new call sites hardcode local constants, raw `env`, or inline default constructors around it | Silently creates split-brain runtime behavior where operator settings have no effect | **`P1`** on critical/operator-tuned paths; else **`P2`** |
| `domain_core_leak` | Specific tenant, project, brand, host, or locale identities and domain-only lexicons hardcoded inside a reusable generic core/engine/plugin | Blocks multi-profile reuse, breaks clean-room boundaries, and forces forks per project | **`P1`** when leaking into declared generic core/shared library; else **`P2`** |
| `unsafe_externalization` | Dynamic config/catalog/template already extracted to DB/YAML/JSON, but missing Layer-0 security bounds, atomic reload safety, seed/migration parity, or unified scales | Turns flexibility into SSRF/injection vectors, hot-loop perf regressions, stale seeds, or silent ranking corruption | **`P0`/`P1`** on security or data-corruption risk; else **`P2`** |

**Split-brain check:** Always group identical or conflicting caps, duplicated variants, and bypassed settings across files into `locations[]` so the roadmap consolidates them into one source of truth rather than patching a single site.

## 3. Generalization & Anti-Inner-Platform Guardrails (`keep_in_code` + Rule of 3)

Do **not** flag legitimate constants or force speculative frameworks:
- **Rule of 3 / Variation-Rate Gate:** Do not demand a `generic_engine_profile` or plugin framework for a single stable implementation with low change rate. Trigger extraction when `>= 2` active variants share a lifecycle (or `>= 3` copy-pasted branches/handlers), rules change faster than code releases, or a generic core leaks tenant/project/host specifics.
- **Anti-Inner-Platform Guardrail:** Never replace small, readable, compiler-checked code with an untyped Turing-complete DSL inside YAML/JSON/DB. Keep control-flow mechanics, state transitions, and type invariants in code; move only declarative parameters, schemas, catalogs, templates, and routing tables into data.
- **Documented safety / DoS guardrails** that fail loudly with an explicit error or overflow signal (e.g., max upload/stdin byte cap returning `413` or structured truncation metadata).
- **Protocol, mathematical, or cryptographic constants** (`HTTP 429`, W3C trace header names, `86400`, hash/key bit widths).
- **Type-system invariants & core algorithms** that must remain compiler-verified rather than encoded in untyped config.
- **Test-only fixtures and synthetic benchmarks.**

## 4. Safe Externalization Checklist (4 Mandatory Invariants)

Whenever `Slice G` recommends extracting data or audits existing dynamic config/catalogs (`unsafe_externalization`), verify all four invariants:
1. **Fail-closed Layer-0 bounds on write AND read:** Validate schema, types, numeric ceilings, SSRF/host/scheme allowlists, and identifier slug regexes both when saving config/catalog entries AND when compiling/reloading them at runtime (so out-of-band DB or file edits cannot bypass security invariants or inject into SQL/shells).
2. **Atomic snapshot publish & borrow (zero hot-loop clone or init cycle):** Load related settings and catalogs inside one consistent read transaction, publish via atomic swap (`send_replace`/pointer swap, retaining last-known-good on corrupt reload), borrow a single snapshot per run/batch (never clone inside per-item loops), and avoid cyclic lazy-init (`OnceLock`) dependencies between defaults and catalogs.
3. **Seed-upgrade, rollback & migration parity:** Upgrade untouched system default seeds cleanly on startup (revision-guarded upsert rather than blind `INSERT OR IGNORE` that freezes stale defaults), keep rollback queries monotonic (filter out prior rollback audit rows), and include every config/catalog/audit table in offline migration and backup suites.
4. **Unified scales, canonical keys & observability (`Slice D` link):** Enforce one numeric scale/bit-width and canonical key format across code, catalogs, and storage queries; apply Unicode word boundaries for text matchers; log active `config_version`/`catalog_version` and emit structured `cap_hit`/`truncated: true` signals whenever a bound triggers.

## 5. Mapping Findings to `review-dd-mm-yyyy.jsonl`

Emit one `hardcode_cap` JSONL line per verified finding (and create a matching `gap` record for `P0`/`P1` items):

```json
{"schema":"repo-analyze.record/v1","review_id":"review-22-12-2026","kind":"hardcode_cap","category":"silent_cap","target_layer":"adaptive_or_paginated","value":"LIMIT 100","locations":["src/search/query.rs:42","src/worker/sync.rs:118"],"silent_truncation":true,"reload_class":"boot_time","severity":"P1","remediation":"Replace split-brain LIMIT 100 with typed SearchConfig default + keyset pagination and explicit truncated flag"}
{"schema":"repo-analyze.record/v1","review_id":"review-31-12-2026","kind":"hardcode_cap","category":"bespoke_variant","target_layer":"generic_engine_profile","value":"4 duplicated source collectors sharing identical fetch/parse/persist lifecycle","locations":["src/collectors/source_a.rs:18","src/collectors/source_b.rs:21","src/collectors/source_c.rs:19","src/collectors/source_d.rs:24"],"silent_truncation":false,"reload_class":"hot_reload","severity":"P1","remediation":"Replace bespoke per-source collectors with one generic declarative driver reading schema-validated source profiles with Layer-0 URL/SSRF validation"}
```
