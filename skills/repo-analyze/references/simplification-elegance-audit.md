# Simplification, Elegance & Dead-Weight Audit (`Slice I`: `/ce-simplify-code` + `repowise`)

Companion reference for `/repo-analyze` (`Slice I`: `simplify`, `elegance`, `cleanup`, included by default in bare/full runs; skip on `quick`/`lite` or `no-simplify`). Grounded in `/ce-simplify-code`, `repowise`, and `codebase-memory-mcp`: **prioritize readable, explicit, cohesive code over clever compactness — fewer lines is never the goal, and never simplify away a safety check.**

## Contents

- [Core Principle — Simplify Mechanisms, Generalize Volatile Data](#core-principle--simplify-mechanisms-generalize-volatile-data)
- [1. Health-Deficit Concentration & Live-vs-Dead Triage](#1-health-deficit-concentration--live-vs-dead-triage)
- [2. Eight Simplification & Elegance Categories (`category`)](#2-eight-simplification--elegance-categories-category)
- [3. Module Classification (`classification`) & Safety Preservation](#3-module-classification-classification--safety-preservation)
- [4. Pairing With Other Slices & Separating PR Waves](#4-pairing-with-other-slices--separating-pr-waves)
- [5. Mapping Findings to `review-dd-mm-yyyy.jsonl`](#5-mapping-findings-to-review-dd-mm-yyyyjsonl)

## Core Principle — Simplify Mechanisms, Generalize Volatile Data

`Slice G` hunts hardcoded volatile data and bespoke duplicated variants that belong in schemas/profiles; `Slice I` provides the essential counterweight: hunting **structural over-complication, dead weight, hollow abstractions, leaked internals, and legacy anchors** that accumulate after many feature waves. A clean system has small, explicit modules with honest seams, zero unused scaffolding, and one canonical implementation per cross-cutting helper.

## 1. Health-Deficit Concentration & Live-vs-Dead Triage

Before listing nitpicks, find where complexity and maintenance drag actually concentrate:

1. **Quantify health deficit concentration (`repowise get_health` + `get_dead_code` + `graph-probes.mjs`):**
   - Rank the worst production files by health score, cyclomatic complexity (CCN), and NLOC.
   - Check whether 1–2 legacy or oversized files account for a disproportionate share (e.g., `>= 40%`) of total repo health deficit, and trace via `codebase-memory-mcp` (`search_graph` / `query_graph` `IMPORTS` / `CALLS`) **which exact symbols** active production code actually imports from them.
2. **Audit module layout and entrypoint coherence:**
   - Verify whether declared architectural directories (`domain/`, `ports/`, `adapters/`, `application/`) match actual call paths or coexist with unmigrated flat root modules.
   - Flag dual-import compatibility shims (`try: from pkg... except ImportError:`) caused by inconsistent invocation (`script.py` vs `python -m pkg.mod` or relative-vs-package imports).

## 2. Eight Simplification & Elegance Categories (`category`)

| `category` | Concrete Signal to Catch | Why It Hurts Clarity & Maintainability | Targeted Simplification |
| --- | --- | --- | --- |
| `legacy_anchor` | Active production modules import 1–2 small helpers from a large legacy/deprecated monolith (or re-export shared symbols through it) | Keeps hundreds of dead/unhealthy lines coupled to production and blocks safe retirement | Extract the 1–2 live helpers into canonical `domain/` or `adapters/` modules, rewire imports directly, then isolate or delete the legacy file |
| `duplicate_logic` | `>= 2` copies of the same preflight, auth/budget/retry wrapper, payload builder, envelope verifier, or atomic-write helper across files (`SIMILAR_TO` clones or manual copies) | Bug fixes and security invariants (allowlists, redaction, retries) drift across copies | Consolidate into one shared module/client with one invariant check and delete the duplicates |
| `hollow_abstraction` | Declared ports, interfaces, base classes, or wrapper layers that are never imported (`unused_export`) or bypassed directly by concrete callers | Adds indirection and cognitive noise without enforcing a real boundary | Either wire callers through the port intentionally or delete the unused abstraction |
| `private_leakage` | Adapters or runners calling numerous private `_*` / internal methods on an untyped `Any`/object handle across module boundaries | Creates fragile hidden coupling disguised as clean separation | Replace private reach-ins with a narrow typed protocol/interface or co-locate tightly coupled helpers |
| `deep_config_rehydration` | `Config.from_env()` / settings loaders called repeatedly deep inside inner functions instead of passed from the composition root | Hidden global state, repeated env parsing, harder testing, and inconsistent defaults | Parse config once at the entrypoint/composition root and inject it explicitly |
| `import_shim` | `try/except ImportError` dual-import blocks or `sys.path` mutations scattered across modules | Masks packaging bugs and breaks static analyzers/refactoring tools | Standardize on one canonical package entrypoint (e.g. `python -m pkg.entry` / ESM package root) and remove shims |
| `dead_or_dormant` | Unused functions, dead re-exports, unreferenced scripts, or obsolete backend code with zero production callers | Inflates search/review/context surface and misleads future contributors and agents | Classify explicitly (`legacy_removable` vs `dormant_pinned` vs `dev_only`), remove confirmed dead code, and clearly quarantine pinned/dev-only modules |
| `oversized_module` | Single module mixing unrelated responsibilities (e.g. pinned contract constants coupled with a dormant live client, or CLI/transport/domain interleaved in one large file) | High CCN, wide blast radius, and unnecessary dependencies pulled into small consumers | Split along cohesive responsibility seams (e.g. separate contract constants from live I/O clients) |

## 3. Module Classification (`classification`) & Safety Preservation

Never recommend blind deletion without checking pinned contracts, tests, CLI scripts, and deployment units:

| `classification` | Meaning | Safe Action |
| --- | --- | --- |
| `live_prod` | Actively executed on production/user paths | Simplify in place (consolidate duplicates, inject config, narrow protocols) preserving exact behavior and tests |
| `legacy_removable` | Zero live callers after extracting 1–2 helpers; superseded by newer backend/module | Propose isolation/archival or deletion in a dedicated cleanup PR once user/owner confirms retirement |
| `dormant_pinned` | Inactive in live runtime, but holds pinned schemas, rubric constants, or migration fixtures verified by CI/tests | **Do not blindly delete** — split the pinned contract out of the dormant client so contract tests stay light and explicit |
| `dev_only` | Manual replay, benchmark, or one-off tooling living beside production modules | Move to `scripts/` / `tools/` (outside prod package surface) or remove if obsolete |

**Mandatory safety guardrails (`/ce-simplify-code`):**
- Never simplify away trust-boundary validation, allowlists, redaction, data-loss protection, or proof tests.
- When duplicate/legacy code lacks a security invariant present in the newer implementation (e.g., an allowlist or bounds check), flag that drift explicitly in `safety_preserved` / `remediation` so consolidation upgrades safety rather than averaging down.
- Do not use net lines deleted as a success metric; state the structural win (eliminated coupling, removed health deficit concentration, unified invariant point, fewer hidden globals).

## 4. Pairing With Other Slices & Separating PR Waves

- **With `Slice A` & `Slice H`:** Feed `graph-probes.mjs` (`cross_file_clone`, `cross_layer_co_change`, `scattered_env_access`) and `repowise` (`get_health`, `get_dead_code`) directly into `Slice I` and deduplicate identical `file:line` findings in `S5`.
- **With `Slice G`:** Keep the boundary sharp — `Slice G` moves volatile parameters/variants into declarative data; `Slice I` deletes/merges unnecessary code complexity, dead abstractions, and leaked internals.
- **Wave separation in `S5`:** Always recommend shipping **Simplification & Elegance (`/ce-simplify-code`)** as its own clean, behavior-preserving PR wave — separate from **Runtime / Telemetry / Performance** fixes — so reviewers can verify bug/perf changes and structural refactors independently.

## 5. Mapping Findings to `review-dd-mm-yyyy.jsonl`

Emit one `simplification_target` JSONL line per verified opportunity (and open a matching `gap` with `next_cmd: "/ce-simplify-code ..."` for `P0`/`P1` items):

```json
{"schema":"repo-analyze.record/v1","review_id":"review-02-01-2027","kind":"simplification_target","category":"legacy_anchor","classification":"legacy_removable","locations":["src/legacy_worker.py:1-803","src/active_runner.py:18"],"health_impact":"Legacy file accounts for 58% of repo health deficit (CCN 29); prod imports only 2 pure helpers","safety_preserved":"Preserve payload schema contract and jurisdiction allowlist checks during extraction","severity":"P1","remediation":"Extract the 2 pure helpers to domain/payload.py and adapters/pdf.py, rewire callers, then isolate or retire src/legacy_worker.py"}
```
