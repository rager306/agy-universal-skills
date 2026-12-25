---
name: repo-wrapup
description: >-
  Wrap up a session or milestone: audit implementation diff against plans,
  test matrices, ADRs, and docs; analyze session logs and token/quota
  telemetry; propose concrete improvements to the repository governor, CLI,
  or rules to prevent drift; capture durable lessons; and explain outcomes in
  plain language.
argument-hint: "[optional: commit range, scope, or 'with-handoff']"
disable-model-invocation: true
compatibility: Works on Antigravity (Ubuntu CLI, Windows IDE/App, WSL) and oh-my-pi (omp); automatically integrates token-audit, agy-doctor, agy usage, codebase-memory-mcp, repowise, 2brain, agy-dream, and Compound Engineering skills when present.
license: MIT
---

# Repo Wrap-Up (`/repo-wrapup` · OMP `/skill:repo-wrapup`) — Implementation, Telemetry & Governor Review

Perform a rigorous end-of-session or end-of-milestone review that inspects both **what was built** and **how the agent executed**, identifies durable improvements to keep future runs on trajectory, and summarizes outcomes in plain language.

## Host Subagent & 1x Quota Rule

- In Antigravity, use built-in `invoke_subagent(TypeName="research", Model="flash")` only if the diff or log volume warrants parallel read-only auditing; never call `define_subagent` or custom `agents/*.md` (`1.5.17–1.5.31` 4x quota / `>= 1.5.32` `#2716` model override), and omit `ask_question`/`update_steps` inside `agy >= 1.6.0` non-interactive subagent briefs.
- In `oh-my-pi` (`omp`), use `task` with bundled `scout` or `reviewer` on the fast (`smol`) tier when delegating read-only review.
- In standalone IDE (or any host without subagent spawning), execute all five phases directly inline.

## Phase 1 — Implementation & Doc-Sync Audit

1. Inspect `git status --short`, recent session commits (`git log --oneline -n 10`), and `git diff --stat` (plus `codebase-memory-mcp` `detect_changes` and, when `repowise` is indexed, `repowise doc-drift --check`, `get_change_risk`, and `repowise check` if `.repowise/policies.yaml` exists; run `repowise update` after new commits).
2. Audit six concrete gates in fixed order and record a compact scorecard (`Ready for PR: YES | NO`):
   - **Build / Typecheck:** Clean compile / typecheck (`PASS | FAIL | N/A`).
   - **Lint / Format:** Linter and read-only format check (`PASS | FAIL`).
   - **Tests & Matrix:** Unit/integration/regression pass/fail counts covering modified behavior (`X/Y passed`).
   - **Secrets / Stubs / Logs:** Zero leaked secrets, leftover `TODO`/`FIXME`/`unimplemented!`, stray debug logs, or hardcoded paths (`OK | N issues`).
   - **Architecture & ADR hygiene:** Module boundaries held and significant design/protocol decisions recorded in `docs/adr/` (`OK | N gaps`).
   - **Docs & Plan Sync:** Completeness vs. plan plus `CHANGELOG.md`, `README.md`, `AGENTS.md`, and `CODING_STANDARDS.md` freshness (`OK | N gaps`).
3. **Objective-Gap Verifier (tool-evidence check):** Verify every completion claim strictly against actual tool-result records from this session — explicitly flag any file edited after the last test/lint run, any unverified output/schema/CI state, or any threshold/warning that was dismissed without evidence.

## Phase 2 — Session Log & Token/Quota Telemetry Audit

Run available local diagnostics (fail-open and skip AGY-only probes cleanly when running under `oh-my-pi` or another harness without Antigravity transcripts):
1. **Session transcript audit (`workflow-hygiene`, Antigravity only):** Run `audit-sessions.mjs --conversation <current-conversation-id>` (or `--sessions 5 --root-only` if session ID is not passed) to inspect:
   - Cache hit rate and short (`<120s`) non-checkpoint cache drops + culprits.
   - Genuine unbatched single-tool turns (`target < 15%`), zero-tool yields, and `manage_task(status)` polling.
   - Oversized step outputs (`>10 KiB`) and `spill_rereads`.
   - `edit_file` mismatch rate, failed full-gate runs, and `rg/grep` vs `codebase-memory-mcp` ratio.
   - Subagent model mix (flag any unnecessary `xhigh` or custom 4x agent calls).
2. **Quota snapshot (Antigravity `>= 1.5.22` only):** Run `agy usage --json` (read-only, zero conversation overhead) to check remaining 5h and weekly quota pools.
3. **Environment check (optional):** If hook/MCP/rule drift occurred, run `/agy-doctor` in Antigravity (`node <plugin-root>/skills/agy-doctor/scripts/doctor.mjs`, defaulting to the current working directory) or `omp plugin doctor` in `oh-my-pi`.

## Phase 3 — Governor, CLI & Process Strengthening

Turn session findings into **1 to 3 concrete, enforceable improvements** (ordered by cheapest durable form):
1. **Repository governor / CLI / CI gates:** What check, schema validator, doc-sync gate, or invariant test should be added to the project's governor CLI, linter, or CI so the errors or drift observed in this session cannot recur?
2. **Rules & standards:** Update `CODING_STANDARDS.md` or `AGENTS.md` only for durable defect classes not yet enforced automatically.
3. **Compounding & memory capture:**
   - Invoke `ce-compound` (`mode:non-interactive`) if verified work corrected a wrong belief, failed approach, or real defect.
   - Recommend (or run if asked) `ce-retro` when systemic harness/environment papercuts cost significant effort.
   - If `agy-dream` is installed and memory drift surfaced, note `/dream`.
   - If `2brain` MCP is active, propose durable architectural takeaways to store — **never call `tb_mutate` without user confirmation**, and always follow read-before-write (`SEM-02`).

## Phase 4 — Plain-Language Summary (`ce-noslop`)

Write the user-facing wrap-up cleanly (applying `ce-noslop` rules: decision first, exact facts/numbers, clickable file links, zero filler):
1. **What actually works now:** Plain-language summary of shipped behavior with links to key files and commit SHAs.
2. **Verification & telemetry snapshot:** Gate pass/fail counts + key session efficiency metrics (cache hit %, main waste source if any, quota remaining).
3. **Remaining debt & open risks:** Explicit list of anything unfinished, deferred, or unverified.
4. **Governor / process upgrades:** Concrete improvements applied or recommended for the project's governor/CLI/docs.
5. **Recommended next step:** Route cleanly using `/ce-help` conventions (e.g., ready-to-run `/repo-analyze ...`, `/repo-next ...`, `/ce-debug ...`, or `/ce-plan ...`).

## Phase 5 — Continuity (When Context Is High or Requested)

If active context is high (`>300K` tokens), the user passed `with-handoff`, or a major milestone just completed:
- Create a structured handoff via `ce-handoff` (stored in `<repo-root>/.compound-engineering/ce-handoff/` when configured) and, inside Herdr, schedule `/compact-seam` at the end of the turn.
