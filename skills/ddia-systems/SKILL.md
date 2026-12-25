---
name: ddia-systems
description: >-
  Design and audit data-intensive systems across data models, storage engines,
  replication, partitioning, transactions, batch/stream processing, and fault
  tolerance. Use when choosing databases, debugging replication lag or
  consistency anomalies, designing schemas/sharding/pipelines, or auditing ACID
  guarantees. Skip for simple local CRUD with no storage or concurrency risks.
license: MIT
metadata:
  author: wondelai
  version: "1.2.0"
---

# Designing Data-Intensive Applications (DDIA) Framework

Data outlives code. Prioritize long-term correctness, durability, and evolvability of the data layer by making consistency, availability, latency, and fault-handling trade-offs explicit.

## Scoring Rubric (Goal: 10/10)

When reviewing or designing data architectures, score 0–10 across applicable domains (mark genuinely inapplicable distributed domains `N/A`) and list specific fixes to reach 10/10:

- **9–10:** Explicit, verified trade-offs across storage, isolation, replication/sharding (when applicable), derived pipelines, and fault recovery.
- **6–8:** Sound primary model, but implicit default isolation/timeouts or unverified lag/failover assumptions.
- **1–5:** Accidental complexity, dual-write races, silent write skew, unindexed hot paths, or untested crash recovery.

## Seven Domains (Load Only Needed References)

Read only the domain reference file relevant to the current decision or failure mode:

### 1. Data Models & Query Languages — [references/data-models.md](references/data-models.md)
- Match the model to access patterns: relational (many-to-many, referential integrity, ad-hoc joins), document (self-contained 1:N aggregates, locality), graph (deep recursive traversals).
- Enforce explicit schema evolution (forward/backward compatibility) whether schema-on-write or schema-on-read; use polyglot persistence only when access patterns truly diverge.

### 2. Storage Engines — [references/storage-engines.md](references/storage-engines.md)
- **LSM trees** (RocksDB, Cassandra): append-only high write throughput, compaction/read amplification trade-off.
- **B-trees** (PostgreSQL, InnoDB): predictable OLTP point/range reads, page-split write amplification.
- **Column-oriented** (ClickHouse, Parquet): analytical scans over wide tables with compression/vectorization.
- Predict index cost, write amplification, and sequential-scan regressions from real read/write ratios.

### 3. Replication — [references/replication.md](references/replication.md)
- Single-leader (simple, strong consistency possible, leader bottleneck), multi-leader (multi-region writes, conflict resolution required), leaderless (quorums, sloppy quorums, anti-entropy).
- Account explicitly for replication lag anomalies: read-your-writes, monotonic reads, and consistent prefix reads.
- Distinguish sync durability from async failover data loss; avoid naive last-writer-wins when updates must not vanish.

### 4. Partitioning (Sharding) — [references/partitioning.md](references/partitioning.md)
- Key-range partitioning supports range scans but risks sequential-key write hotspots; hash partitioning spreads load evenly but breaks sort order.
- Distinguish local secondary indexes (scatter-gather reads) from global secondary indexes (cross-partition writes).
- Mitigate celebrity/hot keys via composite keys or salted key splitting; choose fixed vs. dynamic rebalancing deliberately.

### 5. Transactions & Consistency — [references/transactions.md](references/transactions.md)
- Never assume Serializable: most databases default to Read Committed or Snapshot Isolation.
- Check for **write skew**, lost updates, and phantoms; prevent with `SELECT ... FOR UPDATE`, unique constraints, atomic compare-and-set, or Serializable Snapshot Isolation (SSI).
- Avoid fragile distributed 2PC where possible; prefer single-partition design or compensating sagas with idempotent steps.

### 6. Batch & Stream Processing — [references/batch-stream.md](references/batch-stream.md)
- Separate the **system of record** from derived stores (caches, search indexes, materialized views) so derived state can be rebuilt from source.
- Eliminate dual-write races with transactional outbox, WAL/CDC (e.g., Debezium), or immutable event logs.
- Enforce idempotent consumers, commit offsets only after durable effects, and define explicit time windows (tumbling, hopping, session) for unbounded streams.

### 7. Reliability & Fault Tolerance — [references/fault-tolerance.md](references/fault-tolerance.md)
- Separate component faults from system failures; software/correlated faults and human error dominate outages.
- Tune connect/request timeouts against measured p99 latency; bound retries with exponential backoff + jitter + retry budgets.
- Separate **safety** ("nothing bad happens" — never violated) from **liveness** ("good eventually happens"); verify crash/failover recovery under fault injection rather than theory.

## Quick Diagnostic Checklist

| Question | If No / Unknown | Action |
| --- | --- | --- |
| Does the storage engine match the read/write workload? | Choice based on habit, not access pattern | Audit B-tree vs. LSM/columnar fit and index selectivity |
| Do you know the DB's actual default isolation level? | Hidden write-skew or lost-update bugs | Verify default isolation; add row locks, unique constraints, or SSI |
| Are replication lag and failover semantics explicit? | Stale reads or silent data loss on failover | Enforce read-your-writes / monotonic reads; test failover |
| Are hot partitions and scatter-gather indexes handled? | Single hot key can saturate a shard | Use composite/salted keys; align secondary index topology |
| Is the system of record decoupled from derived views? | Dual-write drift and painful migrations | Introduce transactional outbox, CDC, or replayable event log |
| Are timeouts, backoff+jitter, and circuit breakers calibrated? | Cascade and retry storms under partial outages | Set timeouts from p99; cap retries; classify non-retryable faults |

## Common Mistakes to Flag

- **Assuming serializability:** Default Read Committed / Snapshot Isolation permits write skew unless explicitly guarded.
- **Dual-writing DB + queue/index:** Replace non-atomic dual writes with transactional outbox or CDC.
- **Ignoring replication lag:** Users see missing writes or time traveling unless session pinning/monotonic reads are enforced.
- **Hash-partitioning sorted workloads:** Use key-range or composite `(entity_id, timestamp)` keys when range scans dominate.
- **Untuned defaults on timeouts/retries:** Unbounded retries amplify partial slowdowns into full outages.
