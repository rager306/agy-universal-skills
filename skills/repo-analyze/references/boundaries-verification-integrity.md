# Hexagonal Boundaries, Verification Integrity, Data/KG Health & Anti-Bloat Audit Reference

Companion rubric for `/repo-analyze` (Slices A, B, C, F, and Axis 3 / Axis 6). Apply these checks whenever auditing architectural boundaries, test reliability, linked data/knowledge stores, or dependency weight.

## 1. Hexagonal / Onion / Port-Adapter & Forward-Seam Drift (Intent vs. Evidence)

Compare declared layer boundaries (`ARCHITECTURE.md`, ADRs, `deny.toml`, `eslint`/`biome` rules, `model.json`, or workspace crate graph) against live AST import edges (`codebase-memory-mcp` `query_graph`/`trace_path` or `repowise` `get_execution_flows` / `workspace check`):

- **Inverted dependency edges:** Domain/core modules importing HTTP/gRPC/CLI/UI/ORM/storage adapters directly instead of depending on port traits/interfaces.
- **Bypassed ports & disconnected pipelines:** Adapters or callers mutating storage/state directly around the declared service/use-case entrypoint, or pipeline stages left partially wired without end-to-end flow glue.
- **Unstable upstream coupling (missing forward seam):** Vendor DTOs, third-party wire error codes, or volatile upstream schemas leaking across internal modules instead of being translated at a thin anti-corruption adapter edge so future backend/upstream swaps stay localized.
- **Boundary-model drift (`Intent vs. Evidence`):** Record concrete file/module import violations as `boundary_contract` records with `confidence: "proven_graph"` and a concrete `fitness_check` ratchet (e.g., `cargo deny check bans`, `depcruise`, or an AST import test).

## 2. Verification-Integrity & Pseudo-Test Audit (`V0–V4` / Axis 6)

Watch for "verification-stopping asymmetry" where test suites stay green while domain invariants break:

- **Pseudo-tests:** Tests that inspect source text (`read_text()`, regex over source files, or markup-only snapshots) in place of executing real behavior and asserting outputs/state transitions.
- **Co-edited or weakened assertions:** Diffs where existing contract/holdout assertions were loosened, skipped (`ignore`/`skip`), or rewritten to match broken code instead of fixing the implementation.
- **Domain-before-UI coverage gap:** UI/E2E tests added while core domain **semantic, situational, and temporal** invariants (effective dates, state-transition edge cases, ordering, idempotency, negative-space invalid inputs) remain untested at the domain/service boundary.
- **High uncommitted / unverified ratio & trace linkage:** Track whether critical invariants have explicit 4-way traceability (`Requirement/ADR -> Implementation -> Behavioral Test -> Observed Run`) and verify `V0–V4` tier honestly.

## 3. Data & Knowledge Graph Structural Health (Slice C / F)

For repositories storing linked documents, legal/domain norms, catalogs, or knowledge graphs (SQL, graph DBs, Markdown vaults, vector+graph stores):

- **Referential & edge integrity:** Broken foreign keys/links, dangling citations, orphan nodes unreachable from roots, and asymmetric inverse edges.
- **Temporal validity & projection freshness:** Missing or overlapping effective-date/version windows, ambiguous "current" resolution, and derived indexes/projections drifting out of sync with the system of record without explicit `Complete | Partial | Stale` read envelopes.

## 4. Anti-Bloat Weight Budget & `repowise 0.65.0` Signals

- **Dependency & abstraction weight (`Cut / Defer`):** Flag heavyweight crates, runtime dependencies, duplicate utilities, or speculative generic layers whose compile-time, binary/context-budget, or maintenance cost exceeds delivered user value.
- **`repowise` integration:** When indexed, pull `0–10` Change Risk scores, confidence-tagged call graph edges (`0.50–0.95`), `doc-drift --check`, `get_dead_code`, `workspace check`, and OTel/error evidence joins (`evidence status`), linking every `P0`/`P1` `boundary_contract` and `gap` to its governing ADR ID and `fitness_check` ratchet.
