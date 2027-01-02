# Universal Skills (`agy-universal-skills`)

Curated, stack-agnostic skills bundle for **Google Antigravity** (Ubuntu CLI `agy`, Windows IDE / App, and Windows + Ubuntu WSL) and **oh-my-pi (`omp`)**.

- **Zero `always_on` rules, zero hooks, zero custom `agents/*.md`** — stays strictly at **1× standard quota** on Antigravity with minimal baseline prompt overhead and strict progressive-disclosure budgets (`SKILL.md <= 500` lines / `<= 5,000` estimated tokens, 1-level `references/` with TOCs on files `> 100` lines).
- **Cross-platform** — pure Markdown instructions/references plus zero-dependency Node.js ESM validator scripts (`>= 20`, LF line endings) and explicit `compatibility` prerequisites for optional CLIs/MCP servers.

## Included Skills

| Skill | Portability | Purpose |
| --- | --- | --- |
| `clean-code` | Universal (all surfaces) | Readability, naming, small functions, error handling, and unit test quality framework. |
| `ddia-systems` | Universal (all surfaces) | Data-intensive systems architecture (storage engines, replication, partitioning, consistency, streaming). |
| `deep-research` | Universal + optional MCPs (`keenable`, `exa`, `jina`, `tavily`, `2brain`) *(inline fallback for standalone IDE)* | Multi-agent primary-source research routing across available search & knowledge-graph MCPs or built-in `search_web` at 1× standard quota. |
| `adhd` | CLI / App / IDE ext *(CLI fallback for standalone IDE)* | Parallel divergent ideation under isolated cognitive frames (uses built-in `research` subagents at 1× quota). |
| `ast-grep` | Requires `ast-grep` CLI | Structural AST code search and rule authoring across languages. |
| `codebase-memory` | Requires `codebase-memory-mcp` | Structural code-graph exploration, call-path tracing, and impact analysis via `codebase-memory-mcp`. |
| `find-skills` | Requires Node/`npx` | Discover and evaluate community agent skills via `npx skills`. |

## Universal Slash Commands (`0` Turn-1 Tokens, `disable-model-invocation: true`)

These skills register native `/<name>` slash commands in Antigravity and Claude Code (and `/skill:<name>` in `oh-my-pi`, e.g. `/skill:repo-next`, `/skill:repo-analyze`) with **zero Turn-1 prompt footprint** and auto-discover active MCPs (`codebase-memory-mcp`, `repowise`, `2brain`, search MCPs), Compound Engineering (`/ce-help`), and companion plugins.

> **Antigravity `1.6.4–1.6.7` notes:** Live verification on `agy 1.6.7` confirms `disable-model-invocation: true` omits these skills from the model's Turn-1 `Available skills` catalog while keeping `/<name>` slash invocation active (preserving Turn-1 budget under `1.6.4` skill-before-MCP eviction; unlike `disable-slash-command: true`, which hides `/<name>` while keeping model auto-discovery). On Windows (`agy 1.6.6`, `#2990`), install via `agy plugin install` rather than NTFS directory junctions inside `.agent/skills/`.

| Slash Command (AGY / OMP) | Purpose |
| --- | --- |
| `/repo-pulse` · `/skill:repo-pulse` | Fast under-30s read-only orientation (git state, code graph, `repowise` next/events/doc-drift, vault recall, active plans/ADRs) recommending the single best next command. |
| `/repo-analyze` · `/skill:repo-analyze` | Full longitudinal bird's-eye read-only audit by default (bare `/repo-analyze` runs all slices: Intent vs. Reality & hexagonal/forward-seam drift, Verification Integrity & pseudo-test audit, Data/KG link health, 4-plane concurrency/FSM/ordering/overload audit graph, `/ce-debug` live telemetry/log/DB/timeout/disk forensics with deterministic cross-language `scripts/telemetry-probes.mjs` covering Python/JS-TS/Rust/Go/Blood `.blood` + read-only JSONL/SQLite stats & `[TOL]`/`[NEW]` ratchet, quantitative `p50`/`p95`/noise deltas, 10 `trace_gap` root causes, supervisor timeout alignment, cache/disk hygiene & Read-Only Audit Receipt, `ddia-systems` 7-domain data-layer audit, `hardcode`/`data-driven` parameterization & safe-externalization audit, 6-dimension `sysdesign` audit with hybrid `codebase-memory-mcp` graph probes & `[TOL]`/`[NEW]` ratchet via `scripts/graph-probes.mjs`, `Slice I` simplification/elegance & dead-weight audit via `/ce-simplify-code` + `repowise`, `Slice J` cost-attributed optimization reserves via `/ce-optimize`, and `sota` external benchmark via `exa`/`keenable` + `ce-pov`; pass `quick` for fast core A+B or `no-sota`/`no-ddia`/`no-runtime`/`no-hardcode`/`no-sysdesign`/`no-simplify`/`no-optimize` to narrow). Compares against the previous review (`manifest.json` + `review-dd-mm-yyyy.jsonl`), fuses `codebase-memory-mcp` + `repowise`, scores an evidence-backed **10-axis maturity matrix** (`0–3`, `score_max: 30` + `V0–V4` verification depth ladder + `proven_graph` vs `heuristic` provenance), saves tracked explainer artifacts under `.compound-engineering/artifacts/explainers/` validated by `scripts/validate-review.mjs` (16 record kinds), and outputs a prioritized ADR-linked Gap-to-Wave roadmap separating runtime/telemetry/perf waves from simplification/elegance waves via `/ce-help`. |
| `/repo-next` · `/skill:repo-next` | Proactive meta-prompt-FSM orchestrator with Multi-Wave `auto` Loop Contract (`max_waves` default `3`, full-horizon `update_steps`, `< 250K` direct wave transitions / `>= 250K` `compact-seam` + `[auto-resume]` handoff, zero mid-loop choice menus): closes debt, gaps, and stubs first (`codebase-memory-mcp` + `repowise`) -> enforces hexagonal/onion boundaries, data-driven generalization before bespoke code, forward seams, pipeline glue & anti-bloat gate -> executes long-horizon waves in thin TDD slices (domain semantic/temporal tests before UI, caller-owned verification & holdout integrity, `sdd-parallel` AST wave pre-scheduling + `#2695`/`#2739` `/swarm` safety, `NotificationTimeoutSeconds`, unanchored diff review, milestone archival & harness-lease closure, ADR/CHANGELOG/commit updates, and session self-audit). |
| `/repo-wrapup` · `/skill:repo-wrapup` | End-of-session / milestone review: audits diff vs. plan/tests/ADRs/docs (including `repowise doc-drift --check` and `get_change_risk`), inspects `token-audit` & `agy usage`, proposes concrete improvements to the repo's governor/CLI/rules, runs `ce-compound`/`ce-retro`, and explains outcomes in plain language (`ce-noslop`). |

## Install & Update

### Ubuntu CLI (`agy`) and Ubuntu WSL

```bash
agy plugin install https://github.com/rager306/agy-universal-skills
```

### Windows (PowerShell — Antigravity CLI, App & IDE)

```powershell
agy plugin install https://github.com/rager306/agy-universal-skills
```

### oh-my-pi (`omp`)

```bash
omp plugin marketplace add https://github.com/rager306/agy-universal-skills
omp plugin install universal-skills@agy-universal-skills
```

Re-running `agy plugin install` (or `omp plugin upgrade`) atomically updates to the latest commit.

## Companion Plugin

Pair with [`agy-workflow-hygiene`](https://github.com/rager306/agy-workflow-hygiene) for token/quota rules (`R1–R8`), post-compaction workspace ledger, Herdr clean-boundary auto-compact, and transcript auditing.

## Attribution & License

Bundle packaging is MIT-licensed. Individual third-party skills retain their original licenses and attribution notices (`clean-code` & `ddia-systems` by `wondelai`, MIT; `adhd` by `UditAkhourii`, MIT; `deep-research` adapted from `google-gemini/demolab`, Apache-2.0).
