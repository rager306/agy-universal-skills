# Longitudinal Artifact Schema & Validation (`repo-analyze`)

Reference specification for `/repo-analyze` tracked artifacts (`manifest.json`, `review-dd-mm-yyyy.jsonl`, and `review-dd-mm-yyyy.md`).

## Contents

- [Artifact Root & Naming](#artifact-root--naming)
- [1. `manifest.json` (`repo-analyze.manifest/v1`)](#1-manifestjson-repo-analyzemanifestv1)
- [2. `review-dd-mm-yyyy.jsonl` (`repo-analyze.record/v1`)](#2-review-dd-mm-yyyyjsonl-repo-analyzerecordv1)
- [3. `review-dd-mm-yyyy.md` (`repo-analyze.review/v1`)](#3-review-dd-mm-yyyymd-repo-analyzereviewv1)
- [4. Collision, `overwrite`, and Automated Validation](#4-collision-overwrite-and-automated-validation)

## Artifact Root & Naming

- Resolve `<explainers-dir>` from `<repo-root>/.compound-engineering/config.yaml` (`docs_root:` -> `<docs_root>/explainers`; never read `config.local.yaml`; resolved path must stay inside `<repo-root>` and outside `.git/`). Fall back to `.compound-engineering/artifacts/explainers`.
- Check `git check-ignore -q <explainers-dir>` before writing; warn the user if ignored and never run `git add -f`.
- Derive `dd-mm-yyyy` from local date and `date` as ISO `YYYY-MM-DD`.

## 1. `manifest.json` (`repo-analyze.manifest/v1`)

O(1) longitudinal index read in `S0_SCOPE_AND_BASELINE`:

```json
{
  "schema": "repo-analyze.manifest/v1",
  "latest_review_id": "review-25-12-2026",
  "latest_date": "2026-12-25",
  "latest_sha": "abc1234",
  "latest_md": "review-25-12-2026.md",
  "latest_jsonl": "review-25-12-2026.jsonl",
  "reviews": [
    {
      "review_id": "review-25-12-2026",
      "date": "2026-12-25",
      "dd_mm_yyyy": "25-12-2026",
      "head_sha": "abc1234",
      "branch": "main",
      "focus": "full",
      "score_total": 24,
      "score_max": 30,
      "score_pct": 80,
      "verification_tier": "V3",
      "p0_open": 0,
      "p1_open": 2,
      "md_path": "review-25-12-2026.md",
      "jsonl_path": "review-25-12-2026.jsonl",
      "prev_review_id": null
    }
  ]
}
```

- Compute `score_max` across active non-`N/A` axes (`3 * active_axes`, up to `30`).
- When comparing against legacy 8-axis reviews, compare `score_pct` and shared `axis_id`s `1..8`.

## 2. `review-dd-mm-yyyy.jsonl` (`repo-analyze.record/v1`)

One JSON object per line. Every line requires `schema: "repo-analyze.record/v1"`, `review_id`, and `kind`.

### Core Kinds (Always Emitted)

| `kind` | Required Fields & Enums |
| --- | --- |
| `meta` *(exactly 1)* | `ts`, `head_sha`, `branch`, `prev_review_id`, `prev_sha`, `focus`, `score_total`, `score_max`, `score_pct`, `verification_tier` (`V0`\|`V1`\|`V2`\|`V3`\|`V4`), `spec_targets[]`, `coverage_blind_spots[]`, `unverified_count` |
| `axis` *(unique `1..10`)* | `axis_id` (`1..10`), `name`, `score` (`0..3`\|`"N/A"`), `prev_score`, `delta`, `evidence[]`, `gap` |
| `workflow` | `status` (`unlocked`\|`broken_seam`\|`regression`), `name`, `entrypoint`, `evidence`, `gap` |
| `metric` | `name`, `prev`, `current`, `delta`, `verified` (`true`\|`false`), `source` |
| `gap` | `gap_id`, `priority` (`P0`\|`P1`\|`P2`\|`cut`), `status` (`new`\|`recurring`\|`closed`\|`regressed`), `first_seen`, `title`, `evidence`, `next_cmd`, optional `fitness_check`, `repowise_id` |
| `role_note` | `role` (`architect`\|`agent`\|`operator`), `points[]` |

### Extended Kinds (`Slice D`, `Slice F`, `Slice G`, `Slice H`, `Slice I`, `Slice J`, `Slice E`)

| `kind` | Slice | Required Fields & Enums |
| --- | --- | --- |
| `process_flow` | D | `name`, `process_type`, `mode` (`sync`\|`async`\|`hybrid`), `spawn`, `transitions[]`, `terminals[]`, `contracts_ok` (`boolean`), `evidence`, `gap` |
| `boundary_contract` | D | `plane` (`ownership_lifetime`\|`state_protocol`\|`ordering_authority`\|`flow_overload`), `invariant`, `confidence` (`proven_graph`\|`observed_runtime`\|`heuristic_needs_check`), `status` (`ok`\|`violated`\|`unverified`), `evidence`, `severity` (`P0`\|`P1`\|`P2`), `fitness_check` |
| `trace_gap` | D/F | `boundary`, `root_cause` (`context_drop`\|`missing_lifecycle_pair`\|`db_blind_spot`\|`missing_decision_context`\|`level_or_format_noise`\|`stderr_bypass`\|`context_drift`\|`payload_truncation`\|`timing_overlap`\|`indistinguishable_outcome`), `observed_in_logs` (`boolean`), `missing_fields[]`, `severity` (`P0`\|`P1`\|`P2`), `evidence`, `remediation` |
| `bottleneck` | D | `stage`, `mechanism`, `measured` (`boolean`), `metric`, `evidence`, `fix_hint` |
| `ddia_risk` | F | `domain` (`data_model`\|`storage`\|`replication`\|`partitioning`\|`transactions`\|`stream_derived`\|`fault_tolerance`), `failure_mode`, `current_guarantee`, `severity` (`P0`\|`P1`\|`P2`), `evidence`, `remediation` |
| `hardcode_cap` | G | `category` (`silent_cap`\|`ops_magic_number`\|`env_coupling`\|`imperative_rule`\|`scattered_config`\|`bespoke_variant`\|`registry_bypass`\|`domain_core_leak`\|`unsafe_externalization`), `target_layer` (`runtime_config`\|`reference_catalog`\|`declarative_policy`\|`adaptive_or_paginated`\|`generic_engine_profile`), `value`, `locations[]`, `silent_truncation` (`boolean`), `reload_class` (`boot_time`\|`hot_reload`), `severity` (`P0`\|`P1`\|`P2`), `remediation` |
| `system_design_risk` | H | `dimension` (`ontology_perspectives`\|`trust_authority`\|`durability_lifecycle`\|`resource_economics`\|`contract_evolution`\|`governance_mechanism`), `pattern`, `severity` (`P0`\|`P1`\|`P2`), `confidence` (`proven_graph`\|`observed_runtime`\|`heuristic_needs_check`), `enforcement` (`check`\|`review`), `ratchet_status` (`new`\|`tolerated`\|`na`), `tradeoff`, `evidence`, `remediation` |
| `simplification_target` | I | `category` (`legacy_anchor`\|`duplicate_logic`\|`hollow_abstraction`\|`private_leakage`\|`deep_config_rehydration`\|`import_shim`\|`dead_or_dormant`\|`oversized_module`), `classification` (`live_prod`\|`legacy_removable`\|`dormant_pinned`\|`dev_only`), `locations[]`, `health_impact`, `safety_preserved`, `severity` (`P0`\|`P1`\|`P2`), `remediation` |
| `optimization_reserve` | J | `stage`, `cost_driver` (`io_amplification`\|`connection_churn`\|`sync_blocking`\|`serial_critical_path`\|`redundant_work`\|`cache_inefficiency`\|`memory_or_disk_growth`\|`external_spend`), `measured` (`boolean`), `baseline_metric`, `locating_measurement`, `expected_gain`, `evidence`, `severity` (`P0`\|`P1`\|`P2`), `route` (`ce-optimize`\|`ce-work`\|`ce-debug`) |
| `sota_option` | E | `target_gap`, `option`, `verdict` (`adopt`\|`pilot`\|`reject`), `source_url`, `rationale` |

## 3. `review-dd-mm-yyyy.md` (`repo-analyze.review/v1`)

Pure Markdown explainer (repo-relative links, zero raw HTML tags outside fenced code blocks) with strict YAML 1.2 frontmatter:

- Required keys: `schema: "repo-analyze.review/v1"`, `title`, `date`, `dd_mm_yyyy`, `review_id`, `input_shape: "recap"`, `subject`, `head_sha`, `branch`, `prev_review_id`, `score_total`, `score_max`, `score_pct`, `verification_tier`, `focus`, `unverified` (`true`\|`false`), `unverified_count`.

## 4. Collision, `overwrite`, and Automated Validation

- **Collision handling:** Without `overwrite`, append `-2`, `-3`, etc. to `review-dd-mm-yyyy`.
- **`overwrite`:** When overwriting an existing entry (including `latest_review_id`), compare against its recorded `prev_review_id` (or `null` if first).
- **Deterministic validator (run after writing):**
  ```bash
  node <skill-dir>/scripts/validate-review.mjs <explainers-dir> [review-id]
  ```
  Run the script directly (do not load its source into context). Fix every reported schema, enum, cross-file mismatch, or raw-HTML error until it exits `0`.
- **Optional hybrid graph-probe & ratchet baseline (`Slice H`):**
  ```bash
  node <skill-dir>/scripts/graph-probes.mjs <repo-root> --json
  ```
  Reads optional `<repo-root>/.compound-engineering/arch-ratchet.json` (`schema: "repo-analyze.arch-ratchet/v1"`, `tolerated_ids[]`) to partition findings into `tolerated` vs `new` (`--fail-on-new` for CI gating; `--write-ratchet` only when explicitly updating a baseline).
- **Deterministic cross-language telemetry probe & ratchet (`Slice D`, incl. Blood `.blood`):**
  ```bash
  node <skill-dir>/scripts/telemetry-probes.mjs <repo-root> [--log-jsonl <path>] [--events-db <sqlite>] --json
  ```
  Scans production Python, JS/TS, Rust, Go, and Blood (`.blood`) files for `stderr_bypass`, `swallowed_error`, `payload_truncation`, and Blood `effect_stdio_leak`, plus optional read-only JSONL/SQLite telemetry health, using `<repo-root>/.compound-engineering/telemetry-ratchet.json` (`schema: "repo-analyze.telemetry-ratchet/v1"`).
