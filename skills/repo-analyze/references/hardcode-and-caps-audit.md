# Hardcode, Fixed-Cap & Config-Externalization Audit (`Slice G`)

Companion reference for `/repo-analyze` (`Slice G`: `hardcode`, `caps`, `limits`, `config`, included by default in bare/full runs; skip on `quick`/`lite` or `no-hardcode`).

## Core Principle — Rate-of-Change Separation

Code carries the heaviest change lifecycle (edit -> build -> test -> review -> deploy -> restart). Operational knobs, domain dictionaries, scoring weights, and routing policies change far more frequently. Leaving fast-changing facts inside code causes release bottlenecks, **split-brain caps** across modules, invisible truncation as data scales, and inability to tune per environment.

The goal of `Slice G` is **targeted externalization without config-hell**: extract volatile data and caps into schema-validated settings or declarative reference catalogs while keeping true invariants in code.

## 1. Four Target Extraction Layers (`target_layer`)

Never dump reference dictionaries into `.env` or turn configs into Turing-complete scripts. Map every finding to its proper target layer:

| `target_layer` | What Belongs Here | Typical Hardcode Found in Code | Expected Change Mechanism |
| --- | --- | --- | --- |
| `runtime_config` | Concurrency/worker caps, pool sizes, batch/chunk sizes, timeouts, retries/backoff, TTLs, rate limits, paths, URLs, active model IDs, feature flags | `MAX_CONCURRENCY = 4`, `timeout_ms = 30000`, `MODEL = "..."`, `/var/data/...` | Single typed config layer (`env`/TOML/YAML) with startup schema validation, explicit precedence (`CLI/env > config > defaults`), and safe defaults |
| `reference_catalog` | Taxonomies, classifiers, status/error/type catalogs, field/alias mappings, stop-words, provider/source registries, prompt/document templates | Giant `match`/`switch` chains, duplicated `KNOWN_TYPES` arrays, inline lookup/regex tables | Versioned JSON/YAML/TOML catalog or DB reference table (single source of truth, schema-validated, reloadable without recompile) |
| `declarative_policy` | Scoring weights, confidence/risk thresholds, allow/denylists, routing tables, FSM transition tables, SLA tiers | Nested `if (score > 0.72 && kind == "X")` in handlers, hardcoded FSM edge conditions | Declarative policy/rule manifest or table-driven FSM with tests on the rule engine instead of code edits per business rule |
| `adaptive_or_paginated` | Arbitrary `LIMIT 100`, `slice(0, 50)`, `top_k = 10`, fixed ring/channel buffers, hardcoded thread count (`4`) | Fixed ceilings that silently drop tail records or under-utilize host resources | Cursor/keyset pagination, bounded streaming/backpressure, hardware-derived defaults (`num_cpus`/memory budget), or explicit `truncated: true` + `next_cursor` contract |

## 2. Five Anti-Patterns to Hunt (`category`)

Use `codebase-memory-mcp` (`search_graph`, `query_graph`) for constants/config modules plus targeted bounded `rg --max-count 80` for numeric literals, `LIMIT`, `slice`, `take`, `timeout`, `env`, and large lookup blocks:

| `category` | Concrete Signal | Why It Hurts | Severity Rule |
| --- | --- | --- | --- |
| `silent_cap` | Fixed `LIMIT N`, `slice(0, K)`, `take(N)`, `top_k`, buffer/queue/page cap with no `truncated` flag, overflow metric, or pagination | Silent data loss or hidden throughput ceiling as volume grows | **`P0`/`P1`** whenever `silent_truncation: true` |
| `ops_magic_number` | Timeouts, retries, backoff, batch sizes, TTLs, cache caps, thresholds/weights embedded inside functions with no config binding | Cannot tune/calibrate per environment or under load without code deploy | **`P1`** on critical path; **`P2`** elsewhere |
| `env_coupling` | Hardcoded machine-local absolute paths, hardcoded URLs/IPs/ports, pinned model IDs, table/bucket names, hardcoded timezones | Breaks portability, staging/prod parity, or model/provider upgrades | **`P0`/`P1`** if breaks portability/security; else **`P2`** |
| `imperative_rule` | Growing `match`/`switch`/`if-else` domain catalogs, allow/denylists, routing tables, or regex maps in code | Every domain addition forces a full code release; high duplication risk | **`P1`** if duplicated/split-brain or high-churn; else **`P2`** |
| `scattered_config` | Raw `process.env.X` / `std::env::var("X")` / `os.getenv("X")` read across many files with inconsistent fallback defaults and no startup validation | Half-extracted config causes split-brain defaults and late runtime crashes | **`P1`** when defaults diverge across modules; else **`P2`** |

**Split-brain check:** Always group identical or conflicting caps/lists across files into `locations[]` so the roadmap consolidates them into a single source of truth rather than patching one site.

## 3. Over-Engineering Guardrails (`keep_in_code` Safe-List)

Do **not** flag legitimate constants as defects:
- **Documented safety / DoS guardrails** that fail loudly with an explicit error or overflow signal (e.g., max upload/stdin byte cap returning `413` or structured truncation metadata).
- **Protocol, mathematical, or cryptographic constants** (`HTTP 429`, W3C trace header names, `86400`, hash/key bit widths).
- **Type-system invariants & core algorithms** that must remain compiler-verified rather than encoded in untyped YAML.
- **Test-only fixtures and synthetic benchmarks.**

Every recommended extraction must specify:
1. **Schema & fail-fast validation** at load time (invalid config fails immediately with clear field diagnostics).
2. **Safe defaults** so local dev and tests run without dozens of required env vars.
3. **`reload_class`:** `boot_time` (pools, ports, storage paths) vs. `hot_reload` (reference catalogs, classifiers, weights, feature flags, policies).
4. **Observability (`Slice D` link):** Log active `config_version` / catalog version and emit a structured signal (`cap_hit` / `truncated: true`) whenever an operational cap triggers.

## 4. Mapping Findings to `review-dd-mm-yyyy.jsonl`

Emit one `hardcode_cap` JSONL line per verified finding (and create a matching `gap` record for `P0`/`P1` items):

```json
{"schema":"repo-analyze.record/v1","review_id":"review-22-12-2026","kind":"hardcode_cap","category":"silent_cap","target_layer":"adaptive_or_paginated","value":"LIMIT 100","locations":["src/search/query.rs:42","src/worker/sync.rs:118"],"silent_truncation":true,"reload_class":"boot_time","severity":"P1","remediation":"Replace split-brain LIMIT 100 with typed SearchConfig default + keyset pagination and explicit truncated flag"}
```
