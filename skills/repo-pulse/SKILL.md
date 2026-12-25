---
name: repo-pulse
description: >-
  Fast read-only repository orientation (under 30s): inspects git state, recent
  commits, code-graph changes, active plans/ADRs, memory drift, and vault
  context to recommend the single highest-leverage next command.
argument-hint: "[optional: subsystem or question]"
disable-model-invocation: true
compatibility: Works on Antigravity (Ubuntu CLI, Windows IDE/App, WSL) and oh-my-pi (omp); read-only and auto-discovers codebase-memory-mcp, repowise, 2brain, agy-dream, and Compound Engineering skills.
license: MIT
---

# Repo Pulse (`/repo-pulse` · OMP `/skill:repo-pulse`) — Fast Read-Only Orientation

Produce a crisp, evidence-backed orientation snapshot of the current repository in one batched read-only pass, then recommend the single best next command. Do **not** modify any files, create commits, or launch heavy subagent swarms.

## Procedure (Single Batched Turn)

Execute all applicable read-only probes in parallel:
1. **Workspace & Git:** Check `[Workspace Snapshot]` (or run one chained `git status --short && git log --oneline -n 8` + list `docs/plans/`, `docs/adr/`, open issues if `gh` is configured).
2. **Code Graph & Repo Intelligence (`codebase-memory-mcp` + `repowise`, if active):** Run `detect_changes` or `index_status` on `codebase-memory-mcp`; when `repowise` is indexed, also pull `repowise next --format json` (top 5 ranked items), `repowise events --since 7d`, and `repowise doc-drift --check` (skip cleanly if unindexed; never run bare `repowise init --yes`).
3. **Knowledge Vault (`2brain`, if active):** Run one read-only `tb_query(action: "search")` scoped to the repo name or user's focus area to surface prior decisions.
4. **Memory & Quota (Antigravity only, if installed):** Check `agy-dream` `status` digest and `agy usage --json` (`agy >= 1.5.22`) only if relevant; skip cleanly in `omp` or other harnesses.
5. **CE Loop Placement (`/ce-help` logic):** Determine where the repository sits on the compounding loop (`ce-ideate` -> `ce-brainstorm` -> `ce-plan` -> `ce-work` -> `ce-code-review` -> `ce-compound`) without starting any workflow.

## Output Format (`ce-noslop`, <= 20 Lines)

1. **Current State:** Branch, dirty files count, latest commit(s), and active plan/milestone.
2. **Urgent Debt / Blockers:** Failing checks, stale docs, open bugs/stubs, or memory drift (max 3 bullets; write "None detected" if clean).
3. **Relevant Context:** Top 1–2 pointers from `2brain`, `docs/adr/`, or `docs/solutions/` (omit if none).
4. **Recommended Next Command:** Exactly one primary command (with one alternative only if user preference decides), e.g.:
   - `/repo-analyze [quick|focus]` — full longitudinal read-only audit by default (Intent vs. Reality, 10-axis maturity matrix + `V0–V4` verification ladder, 4-plane concurrency/FSM/ordering/overload graph, live-log-DB-trace forensics `/ce-debug`, 7-domain DDIA, hardcode/caps externalization, external SOTA benchmark, and CI fitness-ratchet roadmap; pass `quick` for core A+B only).
   - `/repo-next [auto] <focus>` — close debt and execute the next wave of thin slices.
   - `/repo-wrapup` — audit completed work, session logs, and governor improvements.
   - `/ce-plan <scope>` / `/ce-debug <bug>` / `/deep-research <topic>` — when planning, diagnosis, or external research comes first.
