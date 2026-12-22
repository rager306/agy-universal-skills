# Live Log, DB & Trace Forensics Playbook (`/ce-debug` + `codebase-memory-mcp`)

Companion reference for `/repo-analyze` (`Slice D`: `runtime`, `fsm`, `logs`, `tracing`, `observability`, `bottleneck`). Use when auditing why runtime logs lack actionable context, where traces break across process/async/DB boundaries, and how to make process and database execution transparent end-to-end.

## 1. Hypothesis-Driven Forensics Loop (`/ce-debug` Discipline)

Do not audit observability from static code reading alone. Compare **intended instrumentation** (code) against **emitted telemetry** (actual logs and traces):

1. **Map process & DB boundaries first (`codebase-memory-mcp` + `repowise`):**
   - Use `search_graph`, `trace_path(mode="data_flow"|"cross_service")`, and `query_graph` (plus `repowise get_execution_flows`) to list every process/worker/job/FSM, its async spawns, queue/RPC hops, and DB transaction/query entrypoints.
2. **Sample bounded real logs (never dump unbounded output):**
   - Inspect recent application/worker logs, structured JSONL/OTel exports (`repowise evidence status`), DB slow-query/error logs, or failing test/CI runs using bounded filters (`tail -n 120`, `head -n 80`, `jq`, `rg --max-count 80`).
   - Pick 1–3 concrete runs (at least one normal run and one slow, retried, or failed run) and attempt to reconstruct the complete timeline (`trigger -> process/FSM states -> DB transactions -> downstream handoff -> terminal outcome`) **using logs alone**.
3. **Record every point where reconstruction breaks** as a `trace_gap` record (`observed_in_logs: true` when verified in real logs; `false` when proven only from code).

## 2. Five Root Causes of Log Insufficiency

Classify every logging/tracing defect by its underlying failure mechanism rather than saying "add more logs":

| `root_cause` | What Fails During Incident / Pipeline Triage | Concrete Code & Log Evidence Signals | Targeted Remediation |
| --- | --- | --- | --- |
| `context_drop` | Operator cannot link child tasks, retries, or DB calls back to the originating request/run | `run_id`, `trace_id`, `span_id`, `parent_span_id`, or `job_id` disappears across `spawn`, thread pools, queue enqueue/dequeue, timers, or HTTP/RPC hops | Propagate W3C `traceparent` / structured span context explicitly across every spawn, channel message, queue header, and retry wrapper |
| `missing_lifecycle_pair` | Hung, leaked, or silently aborted processes/jobs/txs are invisible in logs | Start event exists without terminal `completed` / `failed` / `cancelled` / `timed_out` event (or error fires without knowing when/how the process started) | Enforce structured lifecycle guards (RAII/finally/defer hooks) emitting start + terminal event with `duration_ms` and `outcome` on every exit path |
| `db_blind_spot` | Pipeline stalls on DB locks, pool exhaustion, slow queries, or silent rollbacks while app logs look idle | Missing pool-acquire wait time, transaction `BEGIN -> COMMIT/ROLLBACK` span, rows affected, lock/deadlock/serialization retry codes (`40001`/`40P01`), or SQL-to-trace correlation | Emit DB boundary spans/metrics (pool wait, tx duration, outcome, retry reason), log slow/failed statements with parameterized shapes, and attach trace IDs via `sqlcommenter`/session tags |
| `missing_decision_context` | Logs report `"error"` or `"done"` without explaining *why* a branch, transition, or retry happened | Missing `state_from -> state_to`, transition trigger/guard, entity/batch cardinality, retry `attempt`/`max_attempts`/`backoff_ms`, queue depth/wait time, or `error_class` (`retryable` vs `fatal`) | Attach transition, guard, cardinality, retry, and error-classification fields at the decision boundary instead of generic prose strings |
| `level_or_format_noise` | Signal is buried in free-text chatter, swallowed errors, or misleveled events | Unstructured `println`/free-text logs, `catch {}` / `let _ = ...` silent drops, critical transitions logged at `DEBUG`/`TRACE`, or 20 micro-logs per request with no summary | Emit one structured **canonical wide event** per unit of work (`INFO`/`WARN`/`ERROR`), keep high-volume detail at `DEBUG`, and prohibit silent error swallowing |

## 3. Database & Storage Observability Checklist

Verify every persistence boundary in the critical path:

- **Connection pool & queueing:** Are pool acquire latency, active/idle saturation, and pool timeout errors logged with the calling process/run ID?
- **Transaction lifecycle:** Can you tell from logs when a transaction opened, how long it held locks, whether it committed or rolled back, and why it retried (deadlock, serialization conflict, constraint violation, connection reset)?
- **Query attribution:** Can a slow query or lock holder in DB logs (`pg_stat_activity`, slow-query log, SQLite `SQLITE_BUSY` handler, etc.) be mapped back to the exact application process/FSM stage and `trace_id` (e.g., via `sqlcommenter` or structured query tags)?
- **Derived-store / queue handoff:** When a DB write triggers a queue message, outbox row, cache invalidation, or index update, does the same `trace_id` / `entity_id` / `version` appear on both sides?

## 4. Target Canonical Wide-Event & FSM Log Schema

When recommending log-structure improvements in `S5`, aim for **one canonical wide event per completed unit of work** plus explicit **FSM transition events**:

- **Mandatory correlation envelope:** `ts`, `level`, `service`, `process_type`, `run_id`, `trace_id`, `span_id`, `parent_span_id`, `entity_id` (or `job_id`), `schema_version`.
- **FSM transition event (`fsm.transition`):** `fsm_name`, `state_from`, `state_to`, `trigger`, `guard_outcome`, `duration_in_prev_state_ms`, `attempt`.
- **DB transaction/query summary (`db.tx` / `db.query`):** `db_system`, `operation`, `tx_id`, `pool_wait_ms`, `duration_ms`, `rows_affected`, `outcome` (`commit|rollback|retry|timeout|error`), `retry_reason`, `sql_state`.
- **Terminal unit-of-work summary (`process.complete`):** `outcome` (`ok|retryable_error|fatal_error|cancelled|timed_out`), `duration_ms`, `queue_wait_ms`, `db_ms`, `external_ms`, `items_in`, `items_out`, `error_class`, `error_code`.
- **Safety & cardinality discipline:** Never log secrets, PII, raw SQL bind values with credentials, or unbounded blobs; keep metric/label cardinality bounded (put high-cardinality IDs in structured log/trace fields, not Prometheus labels).

## 5. Targeted SOTA Benchmark Queries (`Slice E` with `exa` / `keenable`)

When `sota`/`benchmark` is combined with `logs`/`tracing`/`runtime`, scope `deep-research` queries to the detected stack and proven gaps:

- Canonical wide events & structured logging patterns for `<detected-stack>` (OpenTelemetry semantic conventions for processes, messaging, and `db.*` spans).
- Async span propagation and instrumented spawn wrappers for `<detected-runtime>` (e.g., Tokio `tracing::Instrument`, Node `AsyncLocalStorage`, Go `context.Context`, Python `contextvars`).
- Database trace correlation (`sqlcommenter`, connection-pool instrumentation, lock/serialization retry telemetry) for `<detected-db>`.
- Visual/queryable local trace pipelines (OTel Collector / JSONL trace ingestion into `repowise evidence add traces.json`).
