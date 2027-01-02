# Live Log, Telemetry, Timeout & Disk Forensics Playbook (`Slice D`: `/ce-debug` + `codebase-memory-mcp`)

Companion reference for `/repo-analyze` (`Slice D`: `runtime`, `fsm`, `logs`, `telemetry`, `blindspots`, `tracing`, `observability`, `bottleneck`). Audits live runtime telemetry, log blind spots, supervisor timeout/signal alignment, and runtime disk/cache hygiene under strict read-only safety.

## Contents

- [1. Hypothesis-Driven Forensics Loop & Read-Only Audit Receipt](#1-hypothesis-driven-forensics-loop--read-only-audit-receipt)
- [2. Quantitative Live Telemetry & Window Deltas](#2-quantitative-live-telemetry--window-deltas)
- [3. Ten Root Causes of Telemetry & Blind-Spot Insufficiency (`trace_gap.root_cause`)](#3-ten-root-causes-of-telemetry--blind-spot-insufficiency-trace_gaproot_cause)
- [4. Supervisor Timeout & Signal Budget Alignment](#4-supervisor-timeout--signal-budget-alignment)
- [5. Runtime State, Cache, Checkpoint & Disk Hygiene](#5-runtime-state-cache-checkpoint--disk-hygiene)
- [6. Database & Storage Observability Checklist](#6-database--storage-observability-checklist)
- [7. Target Canonical Wide-Event Schema & SOTA Queries](#7-target-canonical-wide-event-schema--sota-queries)

## 1. Hypothesis-Driven Forensics Loop & Read-Only Audit Receipt

Never audit runtime reliability from static code reading alone. Compare **intended instrumentation** (code + deploy units) against **emitted telemetry and live artifacts**:

1. **Enforce and report a Read-Only Audit Receipt:** Never edit files, start/stop timers or services, mutate databases/caches, call paid/external APIs, or print credentials/private endpoints. State explicitly in `S5` which live read-only sources were inspected (e.g., event SQLite, `journald` window, cache dir stats) and confirm zero mutations, zero timer changes, and zero external API calls.
2. **Map process, deploy, and DB boundaries first (`codebase-memory-mcp` + `repowise`):**
   - Use `search_graph`, `trace_path(mode="data_flow"|"cross_service")`, and `query_graph` (plus `repowise get_execution_flows`) to list every process/worker/job/FSM, deploy unit (`systemd`/Docker/K8s), event sink, checkpoint store, and DB entrypoint.
3. **Run deterministic telemetry probes first (before manual grep):**
   ```bash
   node <skill-dir>/scripts/telemetry-probes.mjs <repo-root> [--log-jsonl <path>] [--events-db <sqlite>] --json
   ```
   Scans production code across Python, JS/TS, Rust, Go, and **Blood (`.blood`)** without requiring tree-sitter or `codebase-memory-mcp`, flagging `stderr_bypass` (including Blood `std.sys.Stdio.eprintln` / `dbg`), `swallowed_error` (including Blood `catch { _ => () }`), `payload_truncation`, and Blood `effect_stdio_leak` (`needs { std.sys.Stdio }` in `core/`/`domain/` instead of a typed telemetry effect/port). When `--log-jsonl` or `--events-db` is supplied, also computes read-only heartbeat-noise share, `duration_ms = NULL` completion ratios, missing correlation IDs, and per-stage `p50`/`p95`/`max` latencies, supporting `.compound-engineering/telemetry-ratchet.json` (`--fail-on-new`).
4. **Sample bounded live sources & reconstruct runs (never dump unbounded output):**
   - Query local structured event stores (SQLite in `?mode=ro`, JSONL logs, `journald` bounded by `--since` / `-n`, `repowise evidence status`) and pick 1–3 concrete runs (normal + slow/retried/failed/budget-halted) to reconstruct the full timeline **using logs alone**.
5. **Record every reconstruction break** as a `trace_gap` record (`observed_in_logs: true` when verified in live telemetry; `false` when proven only from code).

## 2. Quantitative Live Telemetry & Window Deltas

When live logs or an event DB are available locally, run a small read-only aggregation instead of eyeballing raw lines:

- **Stage latency distributions (`p50`, `p95`, `max`):** Compute per-stage durations and compare **before vs. after** recent deploys/PRs to verify whether prior fixes actually moved `p95` and surface residual tail stalls.
- **Event-store noise & null-field ratio:** Measure what percentage of rows belong to high-frequency heartbeats/polls (e.g., `> 40%` of DB rows) and how many completion/event rows carry `duration_ms = NULL` or missing correlation keys (`work_id`/`run_id`).
- **Retry & error-class breakdown:** Group retry events by concrete transport/error cause (connection reset, read timeout, TLS EOF, HTTP 5xx, lock contention) to guide `Slice J` (`optimization_reserve`) and `Slice D` timeout tuning.

## 3. Ten Root Causes of Telemetry & Blind-Spot Insufficiency (`trace_gap.root_cause`)

Classify every logging/telemetry blind spot by its exact failure mechanism:

| `root_cause` | What Fails During Incident / Pipeline Triage | Concrete Code & Log Evidence Signals | Targeted Remediation |
| --- | --- | --- | --- |
| `context_drop` | Cannot link child tasks, retries, or DB calls back to the originating run | `run_id`, `trace_id`, `span_id`, or `entity_id` disappears across `spawn`, threads, queues, timers, or RPC hops | Propagate W3C `traceparent` / structured context explicitly across every spawn, queue, and retry wrapper |
| `missing_lifecycle_pair` | Hung, leaked, or silently aborted processes/jobs/txs stay invisible | Start event exists without terminal `completed`/`failed`/`cancelled`/`timed_out` event (or vice versa) | Enforce RAII/`finally`/`defer` lifecycle guards emitting start + terminal event with `duration_ms` and `outcome` |
| `db_blind_spot` | Pipeline stalls on DB locks, pool exhaustion, slow queries, or silent rollbacks while app logs look idle | Missing pool-wait, `BEGIN -> COMMIT/ROLLBACK` span, rows affected, lock/deadlock/SQLite-busy retries, or SQL-to-trace correlation | Emit DB boundary spans/metrics (pool wait, tx duration, outcome, retry reason) and attach trace tags (`sqlcommenter`) |
| `missing_decision_context` | Logs say `"error"` or `"done"` without explaining *why* a branch, transition, or retry happened | Missing `state_from -> state_to`, guard outcome, cardinality, retry `attempt`/`backoff_ms`, or `error_class` | Attach transition, guard, cardinality, retry, and error-classification fields at decision boundaries |
| `level_or_format_noise` | Signal buried in free-text chatter, swallowed errors, or high-volume poll spam | Unstructured prints, `catch {}` / silent `return None`, heartbeat rows >40% of event DB without summary | Emit one structured **canonical wide event** per unit of work, downsample heartbeats, prohibit silent swallowing |
| `stderr_bypass` | Failures print only to raw `stderr`/`stdout` and never reach the structured event sink or telemetry DB | `sys.stderr.write` / `console.error` / `eprintln!` / Blood `std.sys.Stdio.eprintln` or `dbg(` on cleanup, budget, lease, purge, or crash paths; Blood `needs { std.sys.Stdio }` leaking into `core/`/`domain/` | Route all error/warning paths through the structured event sink (or typed telemetry effect in Blood, e.g. `needs { Telemetry }`, keeping `std.sys.Stdio` at CLI/sink edges only) |
| `context_drift` | Failover, credential/grant/client rotation, or lease renewal switches target while sink context keeps the old ID | Rotation/failover helper swaps client/account without updating active sink/logger context fields | Update sink correlation context atomically inside the failover/rotation helper and test post-rotation attribution |
| `payload_truncation` | Hardcoded length slicing drops timing/diagnostic fields or corrupts serialized JSON | `detail[:240]` cutting off `stage_ms=...`, or slicing already-serialized JSON `[:2048]` mid-token | Truncate individual string fields *before* JSON serialization within the full schema budget so JSON stays valid |
| `timing_overlap` | Sum of logged stage durations disagrees with wall time or hides pre/post phases | Parent stage timer wraps child timers already reported separately, or `started_mono` begins after preflight/drain/export | Make stage timers mutually exclusive (or emit explicit `wall_ms` + non-overlapping sub-stage breakdown) from process start |
| `indistinguishable_outcome` | Deliberate pause, time-budget halt, or skip logs the same terminal status as a real failure (or omits `duration_ms`) | `status="no_results"` shared by budget-halted vs failed runs; `duration_ms = NULL` on completion rows; `error` dropped from `reason_code` | Emit dedicated terminal outcome codes (e.g. `paused_time_budget` vs `failed`), populate `duration_ms`, and preserve `error` in `reason_code` |

## 4. Supervisor Timeout & Signal Budget Alignment

Always inspect deployment/orchestrator units (`systemd` `.service`/`.timer`, Docker Compose `stop_grace_period`, K8s `terminationGracePeriodSeconds`, cron/CI job limits) alongside application timeouts — mismatches cause silent `SIGKILL` corruption (emit `boundary_contract` on `flow_overload` / `ownership_lifetime`):

- **Wall-time vs. unit-of-work start guard:** Verify `max_wall_secs` is checked against *remaining* budget (`remaining_wall >= expected_batch_duration + close_reserve`), not only before a batch starts, so a late batch cannot breach `TimeoutStartSec`.
- **Graceful shutdown (`SIGTERM`) vs. `TimeoutStopSec`:** Sum worst-case `finally` cleanup + remote wave/session close retries (`attempts * per_attempt_timeout`) + purge/flush time. If `cleanup_worst_case >= TimeoutStopSec`, the supervisor sends `SIGKILL` mid-close — leaving locks/leases stuck (`409`), telemetry unflushed, and DB handles unclosed.
- **Heartbeat / lease renewal coverage:** Verify long-running loops across *all* backends/drivers and purge phases invoke lease-renewal / progress ticks with bounded timeouts, and confirm completion flags count unique logical work IDs rather than raw shard/chunk emissions.

## 5. Runtime State, Cache, Checkpoint & Disk Hygiene

Inspect local runtime directories (caches, checkpoints, temp/lock files, SQLite WAL/SHM, run artifact folders) read-only and cross-check the code managing them:

- **Checkpoint amplification & bloat:** Check file size and write frequency; flag full-file read/rewrite+`fsync` per item/chunk (`O(N^2)` I/O) and dead fields referencing already-deleted temp files (also emit `optimization_reserve` with `io_amplification`).
- **Cache eviction & lifecycle:** Verify whether caches hitting file-count caps use true LRU (touching `mtime` on read hit) vs. accidental FIFO, enforce both file-count and byte caps, run pruning in `finally:` (not `try:`), and clean orphaned partial chunks / `.lock` files.
- **Unmanaged growth & stray artifacts:** Check run/wave subdirectories and SQLite WAL files (`journal_size_limit`, retention outside `close()`, `0600` permissions on `-wal`/`-shm`), and flag forgotten one-off scripts or debug dumps sitting in runtime cache dirs.

## 6. Database & Storage Observability Checklist

- **Connection pool & queueing:** Pool acquire latency, saturation, and pool timeout errors logged with calling `run_id`/`trace_id`.
- **Transaction lifecycle:** Transaction open/commit/rollback duration, lock wait, and retry reason (`40001`/`40P01`/`SQLITE_BUSY`).
- **Query & derived-store attribution:** Slow queries/lock holders mappable back to application stage (`sqlcommenter`/query tags), with matching `trace_id`/`entity_id`/`version` across DB, queue/outbox, and cache invalidation.

## 7. Target Canonical Wide-Event Schema & SOTA Queries

Aim for **one canonical wide event per completed unit of work** plus explicit **FSM transition events**:
- **Correlation envelope:** `ts`, `level`, `service`, `process_type`, `run_id`, `trace_id`, `span_id`, `parent_span_id`, `entity_id`, `schema_version`.
- **FSM (`fsm.transition`):** `fsm_name`, `state_from`, `state_to`, `trigger`, `guard_outcome`, `duration_in_prev_state_ms`, `attempt`.
- **DB (`db.tx` / `db.query`):** `db_system`, `operation`, `tx_id`, `pool_wait_ms`, `duration_ms`, `rows_affected`, `outcome`, `retry_reason`, `sql_state`.
- **Completion (`process.complete`):** `outcome` (`ok|paused_budget|retryable_error|fatal_error|cancelled|timed_out`), `duration_ms`, non-overlapping sub-stage timings, `items_in`, `items_out`, `cache_hits`, `sink_errors`, `error_class`, `reason_code`.
- **Safety:** Never log secrets, PII, or unbounded blobs; keep metric labels low-cardinality.
- **SOTA benchmark queries (`Slice E`):** Canonical wide events & OTel `db.*`/process conventions for `<detected-stack>`, async span propagation (`tracing::Instrument`, `AsyncLocalStorage`, `contextvars`, `context.Context`), and SQLite/Postgres trace correlation.
