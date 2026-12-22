# 4-Plane Concurrency, FSM, Ordering & Sync/Async Audit Graph

Companion reference for `/repo-analyze` (`Slice D`, Axis 9, Axis 10, and Axis 6 `V0–V4` Verification Depth Ladder). Grounded in primary systems-engineering discipline (Structured Concurrency, Oxide RFD 400 cancel-safety, Sans-I/O, Parse-Don't-Validate, Typestate, Kleppmann fencing tokens, Pat Helland idempotency, AWS Builders' Library, TigerStyle, Deterministic Simulation Testing, and Evolutionary Fitness Functions).

## 1. The Four Typed Audit Planes (`boundary_contract.plane`)

Do not audit concurrent or stateful systems with a single flat import graph. Inspect all four orthogonal planes via `codebase-memory-mcp` (`search_graph`, `trace_path`, `query_graph`), `repowise` (`get_execution_flows`, `evidence status`), and targeted code/log inspection:

| `plane` | Core Invariants to Check | Concrete Code / AST / Graph Violation Signals | Mechanical `fitness_check` Ratchet |
| --- | --- | --- | --- |
| `ownership_lifetime` | **Structured concurrency** (zero orphan spawns), **cancellation safety** in `select!`/`timeout`, **sync/async executor isolation**, safe lock/drain ownership | `tokio::spawn` / `go func` / `asyncio.create_task` with dropped/unregistered handle; `select!`/`timeout` loops recreating non-cancel-safe futures (`Sender::send`, `SinkExt::send`, `write_all`, `read_exact`, `Mutex::lock`) instead of `reserve()`/`write_all_buf()`/`&mut pinned`; blocking I/O (`std::fs`, `thread::sleep`, sync DB) inside `async fn` without `spawn_blocking`/`rayon`/`to_thread`; infinite loop inside `spawn_blocking`; sync `MutexGuard` live across `.await`; side-effecting mutation awaited inline on client-cancelable socket | `clippy::await_holding_lock`, banned-method lints (`unbounded_channel`, detached `spawn`), `JoinSet`/`TaskGroup`/`errgroup` wrapper policy, cancel-safety regression test |
| `state_protocol` | **Parse, don't validate** (illegal states unrepresentable), **single transition authority**, **linear/one-shot obligations**, **Sans-I/O determinism seam**, paired assertions | Boundary `validate*` returning `bool`/`void` before partial mutation; structs with `>= 3` mutually dependent optional fields (`status + error? + result?`) instead of tagged union; write fan-in `> 1` to `.state`/`.status` outside one `transition`/`step` module; non-exhaustive `match`/`_` over state enums; CFG exit paths dropping one-shot `ack`/`reply`/`permit`; missing `Complete|Partial|Stale` read completeness envelope; FSM `transition`/`step` calling direct I/O, wall-clock, unseeded RNG, or unordered `HashMap`/`HashSet` iteration; single-sided assertions | `ArchUnit`/`import-linter`/`dependency-cruiser` forbidding I/O & clock imports inside FSM core; exhaustive enum lint; paired entry/exit + negative-space tests |
| `ordering_authority` | **Single-writer-per-key serialization**, **monotonic fencing tokens**, **deterministic idempotency keys**, **atomic outbox / single-journal commits** | Concurrent async writers mutating the same entity key without per-key mailbox/partitioning, `version` CAS, or `FOR UPDATE` — or all keys trapped behind one global mutex; distributed lease locks lacking monotonic epoch verified at storage (`WHERE epoch <= ?`); at-least-once consumer/retry executing non-idempotent writes without deterministic idempotency key + unique constraint; handler doing DB `COMMIT` + direct broker `publish`/`enqueue` (dual-write split-brain) | Schema unique-key/outbox contract test; CAS/fencing storage guard test; static rule flagging DB commit + broker publish in same handler |
| `flow_overload` | **Bounded queues & concurrency** (Little's Law $L = \lambda W$), **fast load shedding**, **single-layer retries with retry token buckets**, **sync critical-path isolation** | `mpsc::unbounded_channel` or unbounded in-memory queues; unconstrained `spawn` per request (`errgroup` without `SetLimit`); outbound clients missing connect + request timeouts; multi-layer retries ($k^N$ amplification) or unjittered retries without local retry token bucket; slow async/LLM/consolidation work blocking fast sync request paths | Banned unbounded-channel lint; mandatory client timeout constructor check; overload/load-shedding test (503 / CoDel / LIFO sojourn check) |

### Applicability Guardrails (Never Over-Engineer)
- Mark **Axis 9** `N/A` on pure single-threaded synchronous scripts or config/docs repos; mark **Axis 10** `N/A` on stateless pass-through tools.
- Typestates / linear session types are overkill for dynamic user-configured workflows or non-affine languages (use runtime transition tables + exhaustive `switch`).
- Monotonic fencing tokens are overkill for efficiency-only locks where rare duplicate work cannot corrupt state.
- Prefer **local retry token buckets + fast load shedding** over brittle binary modal circuit breakers unless recovery semantics are explicitly tested.

## 2. Verification Depth Ladder (`verification_tier: V0–V4` on Axis 6)

Unit tests alone do not verify concurrency schedules, cancel-safety, or crash recovery. Grade Axis 6 with both its `0–3` score and its concrete depth tier:

| Tier | What Is Verified | Typical Evidence |
| --- | --- | --- |
| **`V0`** | No automated tests | Missing test suite or unrunnable tests |
| **`V1`** | Happy-path / unit tests only | Standard unit/integration tests covering normal flows |
| **`V2`** | Edge-case, negative-space, paired assertions & CI fitness ratchets | Property/boundary tests, paired write+readback checks, ArchUnit / `deny.toml` / `dependency-cruiser` / violation ratchets in CI |
| **`V3`** | Concurrency, cancellation & fault-injection verification | `loom`/`shuttle`/race detector, cancel-safety tests, timeout/retry/load-shedding tests, crash-recovery state-reset tests |
| **`V4`** | Deterministic Simulation Testing (DST) or CI Model Checking | Seeded `tick()`/clock/network simulator (`turmoil`/`madsim`/VOPR) with same-seed byte-identical `TRACE` determinism meta-test, or CI `TLA+`/Stateright/Kani gate for critical protocols/FSMs |

## 3. Evidence Provenance & Mandatory Coverage Blind Spots

Never mix verified AST/graph facts with filename-based heuristics (naming heuristics produce high false-positive rates):
- **`proven_graph`:** Exact AST/call/import/write-fan-in/CFG path verified via `codebase-memory-mcp`, `repowise`, or direct file inspection.
- **`observed_runtime`:** Verified in live logs, traces, profiler output, or executed tests/CI.
- **`heuristic_needs_check`:** Pattern-based inference requiring human or runtime confirmation (never use alone to fail a gate).

Always populate `meta.coverage_blind_spots[]` honestly for properties static analysis cannot prove:
1. Cooperative yield duration (`<= 10–100 µs` CPU loops inside `async fn`) without runtime profiling.
2. Runtime APIs whose cancel-safety is not encoded in the type system beyond known symbol tables.
3. Cross-service multi-layer retry amplification ($k^N$) spanning repositories outside the current workspace.
4. Re-entrant FSM callbacks (`step()` triggered inside `onEnter`/`onExit`) and TCP/IPC half-close races without `V3`/`V4` runtime tests.
5. Undeclared architectural layer boundaries (if the repo has no committed boundary spec/crate split/`deny.toml`).

## 4. `boundary_contract` JSONL Record Example

```json
{"schema":"repo-analyze.record/v1","review_id":"review-22-12-2026","kind":"boundary_contract","plane":"ownership_lifetime","invariant":"cancel_safe_select_loop","confidence":"proven_graph","status":"violated","evidence":"src/ingest/worker.rs:142-158","severity":"P0","fitness_check":"Replace tx.send(item) inside tokio::select! loop with tx.reserve() + permit.send(item) and add cancel-drop regression test"}
```
