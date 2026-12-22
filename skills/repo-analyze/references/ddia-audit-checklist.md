# DDIA Data-Intensive Architecture Audit Checklist (`Slice F`)

Companion reference for `/repo-analyze` (`Slice F`: `ddia`, `data`, `storage`, `db`, `consistency`, `deep`). Grounded in the companion [`ddia-systems`](../../ddia-systems/SKILL.md) skill and its domain references.

## Applicability Rule (Never Fabricate Distributed Complexity)

Audit only domains that genuinely apply to the repository's architecture:
- **Single-process / local-file tools:** Evaluate domains `1` (Data Models), `2` (Storage/Indexing/File layout), `5` (Atomicity/Locks/Transactions), `6` (Source of truth vs. derived caches/indexes), and `7` (Fault tolerance/recovery); mark `3` (Replication) and `4` (Partitioning) explicitly **`N/A`**.
- **Databases, distributed services, pipelines, or multi-store platforms:** Evaluate all 7 domains and cite live code, schema, config, query, and benchmark/log evidence for every finding.

## Seven-Domain Evidence Rubric

| # | `ddia_risk.domain` | What to Inspect in the Repo | Key Failure Modes to Catch | Deeper Companion Reference |
| --- | --- | --- | --- | --- |
| 1 | `data_model` | Schemas, migrations, ORM/DTO types, query builders, graph/doc/relational boundaries | Representational/impedance mismatch, unconstrained schema-on-read drift, missing forward/backward evolution rules, ad-hoc joins emulated in app memory | [data-models.md](../../ddia-systems/references/data-models.md) |
| 2 | `storage` | DB engine config, table/index DDL, WAL/LSM/compaction/VACUUM settings, hot query paths | B-tree vs. LSM mismatch for write/read ratio, unindexed sequential scans, N+1 queries, write amplification / bloat, unbounded in-memory caches | [storage-engines.md](../../ddia-systems/references/storage-engines.md) |
| 3 | `replication` | Read-replica routing, sync/async replication config, leader failover, multi-writer conflict logic | Undocumented replication lag causing stale reads / read-your-writes or monotonic-read violations, silent async data loss on failover, unsafe last-writer-wins | [replication.md](../../ddia-systems/references/replication.md) |
| 4 | `partitioning` | Sharding keys, partition DDL, consistent hashing, secondary index topology, fan-out queries | Hot-key / celebrity partition skew, sequential-key write hotspots, expensive scatter-gather local index queries, unsafe rebalancing | [partitioning.md](../../ddia-systems/references/partitioning.md) |
| 5 | `transactions` | Isolation level config, `BEGIN`/`COMMIT` scopes, locking (`FOR UPDATE`), optimistic version checks, cross-service writes | Assuming Serializable when DB defaults to Read Committed or Snapshot Isolation; write skew, lost updates, phantom reads; long transactions holding locks across network I/O; fragile 2PC instead of single-partition design or compensating sagas | [transactions.md](../../ddia-systems/references/transactions.md) |
| 6 | `stream_derived` | Caches, search indexes, materialized views, queues, CDC/WAL consumers, outbox tables, batch jobs | Dual-write races between primary DB and queue/index (missing transactional outbox or CDC), non-idempotent consumers, committing offsets before durable side effects, inability to rebuild derived state from system of record | [batch-stream.md](../../ddia-systems/references/batch-stream.md) |
| 7 | `fault_tolerance` | Timeouts, retry policies, circuit breakers, backpressure, dead-letter queues, crash-recovery tests | Missing or untuned timeouts causing cascade storms, retry storms without exponential backoff + jitter, treating corruption/poison-pills as retryable, untested crash/failover recovery, violated safety vs. liveness invariants | [fault-tolerance.md](../../ddia-systems/references/fault-tolerance.md) |

## Mapping Findings to `review-dd-mm-yyyy.jsonl`

Emit one `ddia_risk` JSONL line per verified risk (and pair severe `P0`/`P1` risks with a corresponding `gap` record):

```json
{"schema":"repo-analyze.record/v1","review_id":"review-22-12-2026","kind":"ddia_risk","domain":"transactions","failure_mode":"write_skew_under_snapshot_isolation","current_guarantee":"default_read_committed_without_row_lock","severity":"P0","evidence":"src/booking/reserve.rs:84-112","remediation":"Wrap availability check + insert in a single transaction with SELECT ... FOR UPDATE or unique constraint"}
```

## Pairing `Slice F` with `Slice D` & `Slice E`

- **With `Slice D` (`runtime`/`logs`):** Cross-check whether every `transactions`, `stream_derived`, and `fault_tolerance` failure mode is **observable in live logs** (deadlock/serialization retries, dual-write/outbox lag, timeout/circuit-breaker trips). An unlogged DDIA failure mode is both a `ddia_risk` and a `trace_gap` (`db_blind_spot`).
- **With `Slice E` (`sota`/`benchmark`):** Use `exa`/`keenable` only for proven `ddia_risk` gaps (e.g., transactional outbox patterns, SSI contention tuning, or CDC tooling for the detected database/language stack) and judge each candidate with `ce-pov`.
