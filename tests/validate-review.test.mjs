import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  validateExplainersDir,
  validateJsonl,
  validateManifest,
  validateReviewMarkdown,
} from "../skills/repo-analyze/scripts/validate-review.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(ROOT, "skills", "repo-analyze", "scripts", "validate-review.mjs");

function createManifestEntry(reviewId, overrides = {}) {
  return {
    review_id: reviewId,
    date: "2026-12-25",
    dd_mm_yyyy: "25-12-2026",
    head_sha: "abc1234",
    branch: "main",
    focus: "full",
    score_total: 5,
    score_max: 6,
    score_pct: 83,
    verification_tier: "V3",
    p0_open: 0,
    p1_open: 1,
    md_path: `${reviewId}.md`,
    jsonl_path: `${reviewId}.jsonl`,
    prev_review_id: null,
    ...overrides,
  };
}

function createManifestFixture(reviewId, extraEntries = []) {
  const latest = createManifestEntry(reviewId);
  return {
    schema: "repo-analyze.manifest/v1",
    latest_review_id: reviewId,
    latest_date: latest.date,
    latest_sha: latest.head_sha,
    latest_md: latest.md_path,
    latest_jsonl: latest.jsonl_path,
    reviews: [...extraEntries, latest],
  };
}

function createCoreRecords(base) {
  return [
    {
      ...base,
      kind: "meta",
      ts: "2026-12-25T10:00:00Z",
      head_sha: "abc1234",
      branch: "main",
      prev_review_id: null,
      prev_sha: null,
      focus: "full",
      score_total: 5,
      score_max: 6,
      score_pct: 83,
      verification_tier: "V3",
      spec_targets: ["README.md"],
      coverage_blind_spots: [],
      unverified_count: 0,
    },
    {
      ...base,
      kind: "axis",
      axis_id: 1,
      name: "Functional Completeness",
      score: 3,
      prev_score: null,
      delta: null,
      evidence: ["tests/app.test.mjs"],
      gap: "None",
    },
    {
      ...base,
      kind: "axis",
      axis_id: 2,
      name: "End-to-End Wiring",
      score: 2,
      prev_score: null,
      delta: null,
      evidence: ["src/cli.mjs"],
      gap: "Add retry",
    },
    {
      ...base,
      kind: "axis",
      axis_id: 9,
      name: "Concurrency",
      score: "N/A",
      prev_score: null,
      delta: null,
      evidence: ["Single-threaded CLI"],
      gap: "N/A",
    },
    {
      ...base,
      kind: "workflow",
      status: "unlocked",
      name: "CLI validation",
      entrypoint: "src/cli.mjs",
      evidence: "node --test",
      gap: "None",
    },
    {
      ...base,
      kind: "metric",
      name: "tests_passed",
      prev: null,
      current: 12,
      delta: null,
      verified: true,
      source: "node --test",
    },
    {
      ...base,
      kind: "gap",
      gap_id: "GAP-01",
      priority: "P1",
      status: "new",
      first_seen: "2026-12-25",
      title: "Add timeout config",
      evidence: "src/http.mjs:14",
      next_cmd: "/repo-next auto",
      fitness_check: "tests/config.test.mjs",
    },
    { ...base, kind: "role_note", role: "architect", points: ["Boundaries hold"] },
  ];
}

function createExtendedRecords(base) {
  return [
    {
      ...base,
      kind: "process_flow",
      name: "worker",
      process_type: "queue",
      mode: "async",
      spawn: "main.mjs:10",
      transitions: ["idle->run"],
      terminals: ["done"],
      contracts_ok: true,
      evidence: "src/worker.mjs:22",
      gap: "None",
    },
    {
      ...base,
      kind: "boundary_contract",
      plane: "ownership_lifetime",
      invariant: "structured shutdown",
      confidence: "proven_graph",
      status: "ok",
      evidence: "src/worker.mjs:40",
      severity: "P1",
      fitness_check: "tests/worker.test.mjs",
    },
    {
      ...base,
      kind: "trace_gap",
      boundary: "db",
      root_cause: "db_blind_spot",
      observed_in_logs: false,
      missing_fields: ["tx_id"],
      severity: "P1",
      evidence: "src/db.mjs:50",
      remediation: "Log tx_id on commit/rollback",
    },
    {
      ...base,
      kind: "bottleneck",
      stage: "ingest",
      mechanism: "serial loop",
      measured: true,
      metric: "420ms",
      evidence: "bench/ingest.log:8",
      fix_hint: "Batch writes",
    },
    {
      ...base,
      kind: "ddia_risk",
      domain: "transactions",
      failure_mode: "write_skew",
      current_guarantee: "read_committed",
      severity: "P1",
      evidence: "src/repo.mjs:18",
      remediation: "Use SELECT FOR UPDATE",
    },
    {
      ...base,
      kind: "hardcode_cap",
      category: "silent_cap",
      target_layer: "runtime_config",
      value: 100,
      locations: ["src/search.mjs:9"],
      silent_truncation: true,
      reload_class: "boot_time",
      severity: "P0",
      remediation: "Expose maxResults config",
    },
    {
      ...base,
      kind: "system_design_risk",
      dimension: "trust_authority",
      pattern: "approval_gate",
      severity: "P0",
      confidence: "proven_graph",
      enforcement: "check",
      ratchet_status: "new",
      tradeoff: "Buy: blocks self-attested writes; Cost: 40 LOC policy table; Evidence: src/exec.mjs:12",
      evidence: "src/exec.mjs:12",
      remediation: "Enforce server-side approval token",
    },
    {
      ...base,
      kind: "simplification_target",
      category: "legacy_anchor",
      classification: "legacy_removable",
      locations: ["src/legacy_worker.mjs:1-420", "src/active_runner.mjs:14"],
      health_impact: "Accounts for 55% of repo health deficit; active code imports 2 pure helpers",
      safety_preserved: "Preserve schema allowlist and redaction checks during extraction",
      severity: "P1",
      remediation: "Extract 2 pure helpers into domain/ and retire legacy_worker.mjs",
    },
    {
      ...base,
      kind: "optimization_reserve",
      stage: "checkpoint_persist",
      cost_driver: "io_amplification",
      measured: true,
      baseline_metric: "3.4 MB JSON read twice and fsynced per chunk",
      locating_measurement: "Measure total bytes read/written per run before and after switch",
      expected_gain: "Eliminates O(N^2) checkpoint I/O",
      evidence: "src/storage/checkpoint.mjs:44",
      severity: "P0",
      route: "ce-work",
    },
    {
      ...base,
      kind: "sota_option",
      target_gap: "GAP-01",
      option: "AbortSignal.timeout",
      verdict: "adopt",
      source_url: "https://nodejs.org/api/globals.html",
      rationale: "Built-in zero-dep timeout",
    },
  ];
}

function createMarkdownFixture(reviewId, eol = "\n") {
  return [
    "---",
    'schema: "repo-analyze.review/v1"',
    "title: >-",
    "  Full Review",
    'date: "2026-12-25"',
    'dd_mm_yyyy: "25-12-2026"',
    `review_id: "${reviewId}"`,
    'input_shape: "recap"',
    'subject: "demo-repo"',
    'head_sha: "abc1234"',
    'branch: "main"',
    "prev_review_id: null",
    "score_total: 5",
    "score_max: 6",
    "score_pct: 83",
    'verification_tier: "V3"',
    'focus: "full"',
    "unverified: false",
    "unverified_count: 0",
    "---",
    "",
    "# Review",
    "",
    "Multi-backtick inline HTML ``<div>inline</div>`` stays allowed.",
    "",
    "````markdown",
    "```html",
    "<section>nested fence stays allowed</section>",
    "```",
    "````",
  ].join(eol);
}

function buildValidFixture(dir, reviewId = "review-25-12-2026", opts = {}) {
  const prefix = opts.bom ? "\uFEFF" : "";
  const eol = opts.crlf ? "\r\n" : "\n";
  const base = { schema: "repo-analyze.record/v1", review_id: reviewId };
  const records = [...createCoreRecords(base), ...createExtendedRecords(base)];
  fs.writeFileSync(
    path.join(dir, "manifest.json"),
    `${prefix}${JSON.stringify(createManifestFixture(reviewId), null, 2).replace(/\n/g, eol)}`,
  );
  fs.writeFileSync(
    path.join(dir, `${reviewId}.jsonl`),
    `${prefix}${records.map((r) => JSON.stringify(r)).join(eol)}${eol}`,
  );
  fs.writeFileSync(path.join(dir, `${reviewId}.md`), `${prefix}${createMarkdownFixture(reviewId, eol)}`);
}

test("validateExplainersDir and CLI pass on complete valid fixture covering all 16 record kinds", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "validate-review-ok-"));
  try {
    buildValidFixture(dir);
    const res = validateExplainersDir(dir);
    assert.equal(res.ok, true, `Expected pass, got errors: ${res.errors.join("; ")}`);
    assert.equal(res.summary.recordCount, 18);
    assert.equal(res.summary.score, "5/6 (83%)");

    const cliOut = execFileSync(process.execPath, [SCRIPT, dir, "--json"], { encoding: "utf8" });
    const parsed = JSON.parse(cliOut);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.reviewId, "review-25-12-2026");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("validateExplainersDir handles UTF-8 BOM, CRLF line endings, and explicit review-id selection", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "validate-review-bom-"));
  try {
    buildValidFixture(dir, "review-25-12-2026", { bom: true, crlf: true });
    const res = validateExplainersDir(dir, "review-25-12-2026");
    assert.equal(res.ok, true, `Expected BOM/CRLF pass, got errors: ${res.errors.join("; ")}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("validateJsonl enforces axis score math, review_id presence, enums, and unique axis_id", () => {
  const lines = [
    "{not json",
    JSON.stringify({
      schema: "repo-analyze.record/v1",
      kind: "meta",
      ts: "2026-12-25T10:00:00Z",
      head_sha: "abc",
      branch: "main",
      prev_review_id: null,
      prev_sha: null,
      focus: "full",
      score_total: 24,
      score_max: 30,
      score_pct: 80,
      verification_tier: "V3",
      spec_targets: [],
      coverage_blind_spots: [],
      unverified_count: 0,
    }),
    JSON.stringify({
      schema: "repo-analyze.record/v1",
      review_id: "r1",
      kind: "axis",
      axis_id: 1,
      name: "A1",
      score: 2,
      prev_score: null,
      delta: null,
      evidence: [],
      gap: "",
    }),
    JSON.stringify({
      schema: "repo-analyze.record/v1",
      review_id: "r1",
      kind: "axis",
      axis_id: 1,
      name: "Dup",
      score: 9,
      prev_score: null,
      delta: null,
      evidence: [],
      gap: "",
    }),
    JSON.stringify({
      schema: "repo-analyze.record/v1",
      review_id: "r1",
      kind: "hardcode_cap",
      category: "invalid_cat",
      target_layer: "runtime_config",
      value: 5,
      locations: "not-array",
      silent_truncation: "yes",
      reload_class: "boot_time",
      severity: "P1",
      remediation: "fix",
    }),
    JSON.stringify({
      schema: "repo-analyze.record/v1",
      review_id: "r1",
      kind: "system_design_risk",
      dimension: "bad_dim",
      pattern: "approval_gate",
      severity: "P1",
      confidence: "proven_graph",
      enforcement: "magic",
      ratchet_status: "unknown",
      tradeoff: "Buy/Cost/Evidence",
      evidence: "src/a.mjs:1",
      remediation: "fix",
    }),
  ].join("\n");

  const res = validateJsonl(lines);
  assert.ok(res.errors.some((e) => e.includes("invalid JSON")));
  assert.ok(res.errors.some((e) => e.includes('missing or non-string "review_id"')));
  assert.ok(res.errors.some((e) => e.includes("duplicate axis_id 1")));
  assert.ok(res.errors.some((e) => e.includes("score must be integer 0..3")));
  assert.ok(res.errors.some((e) => e.includes('invalid category="invalid_cat"')));
  assert.ok(res.errors.some((e) => e.includes('invalid dimension="bad_dim"')));
  assert.ok(res.errors.some((e) => e.includes('invalid enforcement="magic"')));
  assert.ok(res.errors.some((e) => e.includes('invalid ratchet_status="unknown"')));
  assert.ok(res.errors.some((e) => e.includes('"locations" must be an array')));
  assert.ok(res.errors.some((e) => e.includes('"silent_truncation" must be a boolean')));
  assert.ok(res.errors.some((e) => e.includes("meta.score_max=30 != active axes*3 (3)")));
  assert.ok(res.errors.some((e) => e.includes("meta.score_total=24 != sum of axis scores (2)")));
});

test("validateJsonl accepts all data-driven Slice G categories and generic_engine_profile target layer", () => {
  const base = { schema: "repo-analyze.record/v1", review_id: "r-dd" };
  const newCategories = ["bespoke_variant", "registry_bypass", "domain_core_leak", "unsafe_externalization"];
  const lines = [
    ...createCoreRecords(base),
    ...newCategories.map((category, idx) => ({
      ...base,
      kind: "hardcode_cap",
      category,
      target_layer: idx === 0 ? "generic_engine_profile" : "runtime_config",
      value: `sample-${category}`,
      locations: [`src/mod_${idx}.mjs:10`],
      silent_truncation: false,
      reload_class: "hot_reload",
      severity: "P1",
      remediation: "Consolidate into generic engine and validated profile/catalog",
    })),
  ]
    .map((r) => JSON.stringify(r))
    .join("\n");

  const ok = validateJsonl(lines, "r-dd");
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.kindCounts.hardcode_cap, 4);

  const badTarget = validateJsonl(
    JSON.stringify({
      ...base,
      kind: "hardcode_cap",
      category: "bespoke_variant",
      target_layer: "unknown_layer",
      value: "x",
      locations: ["src/a.mjs:1"],
      silent_truncation: false,
      reload_class: "boot_time",
      severity: "P2",
      remediation: "fix",
    }),
    "r-dd",
  );
  assert.ok(badTarget.errors.some((e) => e.includes('invalid target_layer="unknown_layer"')));
});

test("validateJsonl validates Slice I simplification_target, Slice J optimization_reserve, and extended trace_gap root causes", () => {
  const base = { schema: "repo-analyze.record/v1", review_id: "r-sij" };
  const extendedTraceCauses = [
    "stderr_bypass",
    "context_drift",
    "payload_truncation",
    "timing_overlap",
    "indistinguishable_outcome",
  ];
  const validLines = [
    ...createCoreRecords(base),
    ...extendedTraceCauses.map((rootCause, idx) => ({
      ...base,
      kind: "trace_gap",
      boundary: `stage_${idx}`,
      root_cause: rootCause,
      observed_in_logs: true,
      missing_fields: ["reason_code"],
      severity: "P1",
      evidence: `src/stage_${idx}.mjs:20`,
      remediation: "Route through structured event sink",
    })),
    {
      ...base,
      kind: "simplification_target",
      category: "hollow_abstraction",
      classification: "dormant_pinned",
      locations: ["src/ports/unused.mjs:1"],
      health_impact: "Unused port bypassed by all callers",
      safety_preserved: "Keep pinned schema constants in dedicated module",
      severity: "P2",
      remediation: "Wire port or remove unused interface",
    },
    {
      ...base,
      kind: "optimization_reserve",
      stage: "http_poll",
      cost_driver: "connection_churn",
      measured: false,
      baseline_metric: "UNVERIFIED",
      locating_measurement: "Count TLS handshakes per run",
      expected_gain: "Reduce transient connection resets and latency",
      evidence: "src/http.mjs:12",
      severity: "P1",
      route: "ce-optimize",
    },
  ]
    .map((r) => JSON.stringify(r))
    .join("\n");

  const ok = validateJsonl(validLines, "r-sij");
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.kindCounts.trace_gap, 5);
  assert.equal(ok.kindCounts.simplification_target, 1);
  assert.equal(ok.kindCounts.optimization_reserve, 1);

  const bad = validateJsonl(
    [
      JSON.stringify({
        ...base,
        kind: "simplification_target",
        category: "bogus_cat",
        classification: "bogus_cls",
        locations: "not-array",
        health_impact: "x",
        safety_preserved: "y",
        severity: "P1",
        remediation: "z",
      }),
      JSON.stringify({
        ...base,
        kind: "optimization_reserve",
        stage: "s",
        cost_driver: "bogus_driver",
        measured: "yes",
        baseline_metric: "1ms",
        locating_measurement: "bench",
        expected_gain: "fast",
        evidence: "src/a.mjs:1",
        severity: "P1",
        route: "bogus_route",
      }),
    ].join("\n"),
    "r-sij",
  );
  assert.ok(bad.errors.some((e) => e.includes('invalid category="bogus_cat"')));
  assert.ok(bad.errors.some((e) => e.includes('invalid classification="bogus_cls"')));
  assert.ok(bad.errors.some((e) => e.includes('"locations" must be an array')));
  assert.ok(bad.errors.some((e) => e.includes('invalid cost_driver="bogus_driver"')));
  assert.ok(bad.errors.some((e) => e.includes('"measured" must be a boolean')));
  assert.ok(bad.errors.some((e) => e.includes('invalid route="bogus_route"')));
});

test("validateManifest rejects path traversal, directory targets, latest_* drift, and non-string dates", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "validate-review-path-"));
  try {
    fs.mkdirSync(path.join(dir, "subdir"));
    const manifest = createManifestFixture("review-25-12-2026");
    manifest.latest_md = "../escape.md";
    manifest.latest_jsonl = "subdir";
    manifest.reviews[0].date = 20261225;
    manifest.reviews[0].md_path = "../escape.md";
    manifest.reviews[0].jsonl_path = "subdir";

    const { errors } = validateManifest(manifest, dir);
    assert.ok(errors.some((e) => e.includes("manifest.json: latest_md must be a relative path")));
    assert.ok(errors.some((e) => e.includes("date must match YYYY-MM-DD")));
    assert.ok(errors.some((e) => e.includes("md_path must be a relative path inside explainers dir")));
    assert.ok(errors.some((e) => e.includes('referenced jsonl_path "subdir" does not exist as a file')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("validateReviewMarkdown flags empty frontmatter scalars, raw HTML outside fences, and cross-file drift", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "validate-review-drift-"));
  try {
    buildValidFixture(dir);
    const mdPath = path.join(dir, "review-25-12-2026.md");
    const badMd = fs
      .readFileSync(mdPath, "utf8")
      .replace("score_total: 5", "score_total: 3")
      .replace('verification_tier: "V3"', "verification_tier:")
      .concat("\n<section>raw</section>\n");
    fs.writeFileSync(mdPath, badMd);

    const mdCheck = validateReviewMarkdown(badMd, "review-25-12-2026");
    assert.ok(mdCheck.errors.some((e) => e.includes('invalid verification_tier=""')));
    assert.ok(mdCheck.errors.some((e) => e.includes("raw HTML tags found outside code fences")));

    const full = validateExplainersDir(dir);
    assert.equal(full.ok, false);
    assert.ok(full.errors.some((e) => e.includes("cross-check: md.score_total=3 != jsonl.meta.score_total=5")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI exits with code 2 on missing directory and code 1 on validation failure", () => {
  const missingDir = path.join(os.tmpdir(), "does-not-exist-repo-analyze-999");
  assert.throws(
    () => execFileSync(process.execPath, [SCRIPT, missingDir], { stdio: "pipe" }),
    (err) => err.status === 2,
  );

  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "validate-review-empty-"));
  try {
    assert.throws(
      () => execFileSync(process.execPath, [SCRIPT, emptyDir], { stdio: "pipe" }),
      (err) => err.status === 1,
    );
  } finally {
    fs.rmSync(emptyDir, { recursive: true, force: true });
  }
});
