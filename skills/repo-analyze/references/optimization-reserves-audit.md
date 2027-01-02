# Measured Optimization & Cost-Attribution Reserves (`Slice J`: `/ce-optimize`)

Companion reference for `/repo-analyze` (`Slice J`: `optimize`, `perf`, `cost`, included by default in bare/full runs; skip on `quick`/`lite` or `no-optimize`). Grounded in `/ce-optimize`: **attribute the cost of a real workload before proposing implementations, and never recommend speculative rewrites when a cheaper locating measurement would settle keep vs. skip.**

## Contents

- [Core Principle — Cost Attribution Before Implementation](#core-principle--cost-attribution-before-implementation)
- [1. Read-Only Cost Attribution Procedure](#1-read-only-cost-attribution-procedure)
- [2. Eight Cost Drivers to Audit (`cost_driver`)](#2-eight-cost-drivers-to-audit-cost_driver)
- [3. Locating Measurement & Route Selection (`route`)](#3-locating-measurement--route-selection-route)
- [4. Pairing With `Slice D`, `Slice F`, `Slice H` & `/ce-help`](#4-pairing-with-slice-d-slice-f-slice-h--ce-help)
- [5. Mapping Findings to `review-dd-mm-yyyy.jsonl`](#5-mapping-findings-to-review-dd-mm-yyyyjsonl)

## Core Principle — Cost Attribution Before Implementation

Optimizing without a workload breakdown wastes effort on cold paths and risks adding complexity without moving the target metric. During read-only `/repo-analyze`, `Slice J` does **not** run mutating experiments or modify code; instead, it:
1. Attributes observed wall-time, I/O, network, disk, memory, or external-spend cost across concrete stages.
2. Separates **measured** reserves (`measured: true`, backed by live telemetry/logs/benchmarks) from **unmeasured** structural hypotheses (`measured: false`, paired with the cheapest `locating_measurement` to run first).
3. Routes each reserve cleanly to `/ce-optimize` (measured experiment loop), `/ce-work` / `/repo-next` (known deterministic win), or `/ce-debug` (unexplained tail spike requiring root-cause diagnosis first).

## 1. Read-Only Cost Attribution Procedure

1. **Pull live quantitative distributions first (when runtime logs/metrics/DBs exist locally):**
   - Compute `p50`, `p95`, `max`, and row/call counts per stage from structured event logs, SQLite/Postgres telemetry tables, `journald`, or benchmark logs (strictly read-only, bounded output, zero paid API calls).
   - Compare before/after windows (e.g., before vs. after a recent release/PR) to separate already-fixed regressions from remaining tail latency or throughput bottlenecks.
2. **Cross-reference with static hot-path signals:**
   - Check `graph-probes.mjs` (`alloc_in_loop`, `linear_scan_in_loop`, `unguarded_recursion`, `SPAWNS`, `HTTP_CALLS`) and `repowise perf` / `get_risk`.
   - Inspect per-item/per-chunk loops for repeated full-file I/O, client/session recreation, per-row DB commits, synchronous blocking inside poll loops, and unbounded disk/cache growth.
3. **Never fabricate numbers:** If live runtime telemetry is unavailable in the environment, mark `measured: false`, record the gap in `coverage_blind_spots[]`, and specify the exact `locating_measurement` command or metric needed before coding.

## 2. Eight Cost Drivers to Audit (`cost_driver`)

| `cost_driver` | Concrete Evidence Patterns | Typical Impact | Canonical Fix Direction |
| --- | --- | --- | --- |
| `io_amplification` | Full-file JSON/state/checkpoint read+rewrite+`fsync` on every chunk or item (`O(N^2)` bytes), per-row SQLite `COMMIT` without batching/WAL, bloated dead fields inside state files | Hundreds of MB of redundant reads/`fsync`, disk wear, and linear slowdown as state grows | Incremental SQLite WAL table or append-only journal, single-read in-memory reuse with batched flush, strip dead fields |
| `connection_churn` | Bare per-call HTTP/RPC/DB connections (`urllib.urlopen`, fresh `Client`/`Session` inside loops) instead of pooled keep-alive clients | Hundreds of extra TCP+TLS handshakes per run; elevated `Connection reset` / `SSL EOF` retries | Reuse thread-local/shared keep-alive session/connection pool with explicit timeouts and safe fallback |
| `sync_blocking` | Synchronous network, telemetry batch POST, or lease-renewal calls executing inline on a poll/event loop with long retry timeouts (or pre-call cooldown stamps) | Freezes worker progress for minutes on transient downstream stalls; inflates tail `p95` | Bound timeout tightly, stamp cooldown post-call, decouple non-critical telemetry onto a bounded async/background flush |
| `serial_critical_path` | Independent fetches/parses/uploads running strictly serially; launching a heavy batch right before `max_wall_secs` without checking remaining budget | Low throughput, wasted partial runs, and supervisor `TimeoutStartSec` kills | Bounded concurrency pool (`max_concurrency`), remaining-budget pre-check before starting a new batch/chunk |
| `redundant_work` | Re-parsing unchanged configs/files, re-hashing or re-validating identical artifacts, N+1 queries, or repeated subprocess forks in tight loops | Wasted CPU and latency scaling linearly with item count | Parse once at boundary, batch queries, memoize/reuse immutable snapshots per run |
| `cache_inefficiency` | Cache hitting max-file cap with FIFO eviction (cache hits not touching `mtime` for LRU), missing byte budget, unstable cache keys, or pruning inside `try:` instead of `finally:` | Hot entries evicted prematurely, cache thrashing, or disk cap exceeded on failures | Touch `mtime` on hit (LRU), enforce dual count+byte caps, run prune in `finally:` |
| `memory_or_disk_growth` | Unpruned run/wave directories, orphaned partial chunks/temp/lock files, unbounded telemetry/WAL tables without retention or `journal_size_limit`, high-volume heartbeat spam dominating DB rows | Silent disk exhaustion, slow DB scans/vacuums, and degraded startup/recovery time | Add retention/TTL + `journal_size_limit`, downsample or compact heartbeats, prune orphans in `finally:` |
| `external_spend` | Paid API/cloud/LLM calls without preflight cache/dedupe, unbatched small calls, unstable prompt prefixes busting KV cache, or LLM performing deterministic parsing/scoring | Direct monetary/quota burn and rate-limit throttling | Deterministic-first pre-filtering, batching, stable prefix ordering, and hard per-run spend/call caps |

## 3. Locating Measurement & Route Selection (`route`)

Every `optimization_reserve` must specify both `locating_measurement` (if `measured: false`, or how to verify the gain after changing) and an exact `/ce-help` route:

| `route` | When to Choose | Expected Handoff Command |
| --- | --- | --- |
| `ce-optimize` | Metric target is clear, multiple candidate implementations or tuning parameters exist, and a measured keep/revert loop is needed to confirm real speedup/cost reduction | `/ce-optimize <goal or spec>` (with target metric, baseline, and spend/iteration caps) |
| `ce-work` | Winning change is already structurally proven and deterministic (e.g., reuse existing HTTP session pool, eliminate double file read on checkpoint, bound timeout) | `/ce-work` or `/repo-next auto <wave>` (with regression + benchmark/assertion check) |
| `ce-debug` | Tail latency spike (`p95`/`max` hang) or resource anomaly has an unconfirmed causal chain (e.g., lock contention across processes or unexplained retries) | `/ce-debug <symptom + log evidence>` (diagnose root cause before tuning) |

## 4. Pairing With `Slice D`, `Slice F`, `Slice H` & `/ce-help`

- **With `Slice D`:** Keep `bottleneck` for narrow pipeline-stage stall mechanics discovered in 4-plane/trace forensics; use `optimization_reserve` for actionable, cost-attributed optimization opportunities with explicit `cost_driver`, `baseline_metric`, `locating_measurement`, and `route`. Deduplicate matching `file:line` sites in `S5` so they appear once in the prioritized backlog.
- **With `Slice F` & `Slice H`:** Cross-link storage/WAL/checkpoint issues (`ddia_risk` `storage`) and `resource_economics` risks (`system_design_risk`) without opening duplicate `gap` IDs.
- **Safety invariant:** Never recommend an optimization that drops durability (`fsync` on source-of-truth commits without WAL), weakens rate/spend limits, or removes error visibility.

## 5. Mapping Findings to `review-dd-mm-yyyy.jsonl`

Emit one `optimization_reserve` JSONL line per verified reserve (and pair `P0`/`P1` reserves with a `gap` record):

```json
{"schema":"repo-analyze.record/v1","review_id":"review-02-01-2027","kind":"optimization_reserve","stage":"checkpoint_persist","cost_driver":"io_amplification","measured":true,"baseline_metric":"3.38 MB JSON read twice and fsynced per 5-item chunk (~405-811 MB/wave)","locating_measurement":"Record total bytes read/written and persist_ms per wave before/after switch","expected_gain":"Eliminates O(N^2) checkpoint I/O and removes per-chunk disk stalls","evidence":"src/storage/checkpoint.py:252-261","severity":"P0","route":"ce-work"}
```
