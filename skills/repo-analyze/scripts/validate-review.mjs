#!/usr/bin/env node
/**
 * Deterministic validator for `/repo-analyze` longitudinal review artifacts:
 *   - manifest.json (`repo-analyze.manifest/v1`)
 *   - review-dd-mm-yyyy.jsonl (`repo-analyze.record/v1`)
 *   - review-dd-mm-yyyy.md (`repo-analyze.review/v1`)
 *
 * Usage:
 *   node scripts/validate-review.mjs <explainers-dir> [review-id] [--json]
 *
 * Exit codes:
 *   0 - all checks passed
 *   1 - validation failure(s) found
 *   2 - usage / missing directory error
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERIFICATION_TIERS = new Set(["V0", "V1", "V2", "V3", "V4"]);
const PRIORITIES = new Set(["P0", "P1", "P2", "cut"]);
const SEVERITIES = new Set(["P0", "P1", "P2"]);
const WORKFLOW_STATUSES = new Set(["unlocked", "broken_seam", "regression"]);
const GAP_STATUSES = new Set(["new", "recurring", "closed", "regressed"]);
const ROLES = new Set(["architect", "agent", "operator"]);
const MODES = new Set(["sync", "async", "hybrid"]);
const PLANES = new Set(["ownership_lifetime", "state_protocol", "ordering_authority", "flow_overload"]);
const CONFIDENCES = new Set(["proven_graph", "observed_runtime", "heuristic_needs_check"]);
const CONTRACT_STATUSES = new Set(["ok", "violated", "unverified"]);
const TRACE_ROOT_CAUSES = new Set([
  "context_drop",
  "missing_lifecycle_pair",
  "db_blind_spot",
  "missing_decision_context",
  "level_or_format_noise",
  "stderr_bypass",
  "context_drift",
  "payload_truncation",
  "timing_overlap",
  "indistinguishable_outcome",
]);
const DDIA_DOMAINS = new Set([
  "data_model",
  "storage",
  "replication",
  "partitioning",
  "transactions",
  "stream_derived",
  "fault_tolerance",
]);
const HARDCODE_CATEGORIES = new Set([
  "silent_cap",
  "ops_magic_number",
  "env_coupling",
  "imperative_rule",
  "scattered_config",
  "bespoke_variant",
  "registry_bypass",
  "domain_core_leak",
  "unsafe_externalization",
]);
const TARGET_LAYERS = new Set([
  "runtime_config",
  "reference_catalog",
  "declarative_policy",
  "adaptive_or_paginated",
  "generic_engine_profile",
]);
const RELOAD_CLASSES = new Set(["boot_time", "hot_reload"]);
const SYSTEM_DESIGN_DIMENSIONS = new Set([
  "ontology_perspectives",
  "trust_authority",
  "durability_lifecycle",
  "resource_economics",
  "contract_evolution",
  "governance_mechanism",
]);
const ENFORCEMENTS = new Set(["check", "review"]);
const RATCHET_STATUSES = new Set(["new", "tolerated", "na"]);
const SIMPLIFICATION_CATEGORIES = new Set([
  "legacy_anchor",
  "duplicate_logic",
  "hollow_abstraction",
  "private_leakage",
  "deep_config_rehydration",
  "import_shim",
  "dead_or_dormant",
  "oversized_module",
]);
const MODULE_CLASSIFICATIONS = new Set(["live_prod", "legacy_removable", "dormant_pinned", "dev_only"]);
const OPTIMIZATION_COST_DRIVERS = new Set([
  "io_amplification",
  "connection_churn",
  "sync_blocking",
  "serial_critical_path",
  "redundant_work",
  "cache_inefficiency",
  "memory_or_disk_growth",
  "external_spend",
]);
const OPTIMIZATION_ROUTES = new Set(["ce-optimize", "ce-work", "ce-debug"]);
const SOTA_VERDICTS = new Set(["adopt", "pilot", "reject"]);

const RECORD_SPECS = {
  meta: {
    required: [
      "ts",
      "head_sha",
      "branch",
      "prev_review_id",
      "prev_sha",
      "focus",
      "score_total",
      "score_max",
      "score_pct",
      "verification_tier",
      "spec_targets",
      "coverage_blind_spots",
      "unverified_count",
    ],
    enums: { verification_tier: VERIFICATION_TIERS },
    arrays: ["spec_targets", "coverage_blind_spots"],
    numbers: ["score_total", "score_max", "score_pct", "unverified_count"],
  },
  axis: {
    required: ["axis_id", "name", "score", "prev_score", "delta", "evidence", "gap"],
    arrays: ["evidence"],
  },
  workflow: {
    required: ["status", "name", "entrypoint", "evidence", "gap"],
    enums: { status: WORKFLOW_STATUSES },
  },
  metric: {
    required: ["name", "prev", "current", "delta", "verified", "source"],
    booleans: ["verified"],
  },
  gap: {
    required: ["gap_id", "priority", "status", "first_seen", "title", "evidence", "next_cmd"],
    enums: { priority: PRIORITIES, status: GAP_STATUSES },
  },
  role_note: {
    required: ["role", "points"],
    enums: { role: ROLES },
    arrays: ["points"],
  },
  process_flow: {
    required: ["name", "process_type", "mode", "spawn", "transitions", "terminals", "contracts_ok", "evidence", "gap"],
    enums: { mode: MODES },
    arrays: ["transitions", "terminals"],
    booleans: ["contracts_ok"],
  },
  boundary_contract: {
    required: ["plane", "invariant", "confidence", "status", "evidence", "severity", "fitness_check"],
    enums: { plane: PLANES, confidence: CONFIDENCES, status: CONTRACT_STATUSES, severity: SEVERITIES },
  },
  trace_gap: {
    required: ["boundary", "root_cause", "observed_in_logs", "missing_fields", "severity", "evidence", "remediation"],
    enums: { root_cause: TRACE_ROOT_CAUSES, severity: SEVERITIES },
    arrays: ["missing_fields"],
    booleans: ["observed_in_logs"],
  },
  bottleneck: {
    required: ["stage", "mechanism", "measured", "metric", "evidence", "fix_hint"],
    booleans: ["measured"],
  },
  ddia_risk: {
    required: ["domain", "failure_mode", "current_guarantee", "severity", "evidence", "remediation"],
    enums: { domain: DDIA_DOMAINS, severity: SEVERITIES },
  },
  hardcode_cap: {
    required: [
      "category",
      "target_layer",
      "value",
      "locations",
      "silent_truncation",
      "reload_class",
      "severity",
      "remediation",
    ],
    enums: {
      category: HARDCODE_CATEGORIES,
      target_layer: TARGET_LAYERS,
      reload_class: RELOAD_CLASSES,
      severity: SEVERITIES,
    },
    arrays: ["locations"],
    booleans: ["silent_truncation"],
  },
  system_design_risk: {
    required: [
      "dimension",
      "pattern",
      "severity",
      "confidence",
      "enforcement",
      "ratchet_status",
      "tradeoff",
      "evidence",
      "remediation",
    ],
    enums: {
      dimension: SYSTEM_DESIGN_DIMENSIONS,
      severity: SEVERITIES,
      confidence: CONFIDENCES,
      enforcement: ENFORCEMENTS,
      ratchet_status: RATCHET_STATUSES,
    },
  },
  simplification_target: {
    required: [
      "category",
      "classification",
      "locations",
      "health_impact",
      "safety_preserved",
      "severity",
      "remediation",
    ],
    enums: {
      category: SIMPLIFICATION_CATEGORIES,
      classification: MODULE_CLASSIFICATIONS,
      severity: SEVERITIES,
    },
    arrays: ["locations"],
  },
  optimization_reserve: {
    required: [
      "stage",
      "cost_driver",
      "measured",
      "baseline_metric",
      "locating_measurement",
      "expected_gain",
      "evidence",
      "severity",
      "route",
    ],
    enums: {
      cost_driver: OPTIMIZATION_COST_DRIVERS,
      severity: SEVERITIES,
      route: OPTIMIZATION_ROUTES,
    },
    booleans: ["measured"],
  },
  sota_option: {
    required: ["target_gap", "option", "verdict", "source_url", "rationale"],
    enums: { verdict: SOTA_VERDICTS },
  },
};

const REQUIRED_MANIFEST_KEYS = [
  "schema",
  "latest_review_id",
  "latest_date",
  "latest_sha",
  "latest_md",
  "latest_jsonl",
  "reviews",
];

const REQUIRED_REVIEW_ENTRY_KEYS = [
  "review_id",
  "date",
  "dd_mm_yyyy",
  "head_sha",
  "branch",
  "focus",
  "score_total",
  "score_max",
  "score_pct",
  "verification_tier",
  "p0_open",
  "p1_open",
  "md_path",
  "jsonl_path",
  "prev_review_id",
];

const REQUIRED_MD_FRONTMATTER_KEYS = [
  "schema",
  "title",
  "date",
  "dd_mm_yyyy",
  "review_id",
  "input_shape",
  "subject",
  "head_sha",
  "branch",
  "prev_review_id",
  "score_total",
  "score_max",
  "score_pct",
  "verification_tier",
  "focus",
  "unverified",
  "unverified_count",
];

const SHARED_CROSS_KEYS = [
  "head_sha",
  "branch",
  "focus",
  "prev_review_id",
  "score_total",
  "score_max",
  "score_pct",
  "verification_tier",
];
const LATEST_POINTER_PAIRS = [
  ["latest_date", "date"],
  ["latest_sha", "head_sha"],
  ["latest_md", "md_path"],
  ["latest_jsonl", "jsonl_path"],
];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DD_MM_YYYY_RE = /^\d{2}-\d{2}-\d{4}$/;
const RAW_HTML_TAG_RE =
  /<\/?(?:div|span|section|table|tr|td|th|p|br|hr|img|a|pre|code|ul|ol|li|h[1-6]|svg|details|summary|script|style|iframe)\b[^>]*>/i;

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidAxisId(id) {
  return Number.isInteger(id) && id >= 1 && id <= 10;
}

function isValidAxisScore(score) {
  if (score === "N/A") return true;
  return Number.isInteger(score) && score >= 0 && score <= 3;
}

function isBooleanToken(value) {
  return value === "true" || value === "false";
}

function isRegularFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function isSafeRelativeChild(baseDir, relPath) {
  if (!isNonEmptyString(relPath) || path.isAbsolute(relPath)) return false;
  const resolvedBase = path.resolve(baseDir);
  const rel = path.relative(resolvedBase, path.resolve(resolvedBase, relPath));
  if (rel === "" || rel === "..") return false;
  if (rel.startsWith(`..${path.sep}`)) return false;
  return !path.isAbsolute(rel);
}

function stripInlineCode(line) {
  return String(line ?? "").replace(/(?<!`)(`+)(?!`)([\s\S]*?)(?<!`)\1(?!`)/g, "");
}

function checkRequiredKeys(obj, keys, prefix, errors) {
  for (const key of keys) {
    if (!Object.hasOwn(obj, key)) {
      errors.push(`${prefix}: missing required key "${key}"`);
    }
  }
}

function checkEnums(record, enums, label, errors) {
  for (const [field, allowed] of Object.entries(enums)) {
    if (!Object.hasOwn(record, field)) continue;
    if (allowed.has(record[field])) continue;
    errors.push(`${label}: invalid ${field}="${record[field]}" (allowed: ${[...allowed].join(", ")})`);
  }
}

function checkTypedFields(record, rule, label, errors) {
  for (const field of rule.fields) {
    if (!Object.hasOwn(record, field)) continue;
    if (rule.predicate(record[field])) continue;
    errors.push(`${label}: "${field}" must be ${rule.typeName}`);
  }
}

function validateRecordFields(record, spec, label, errors) {
  checkRequiredKeys(record, spec.required, label, errors);
  if (spec.enums) checkEnums(record, spec.enums, label, errors);
  checkTypedFields(
    record,
    { fields: spec.arrays ?? [], predicate: Array.isArray, typeName: "an array" },
    label,
    errors,
  );
  checkTypedFields(
    record,
    { fields: spec.booleans ?? [], predicate: (v) => typeof v === "boolean", typeName: "a boolean" },
    label,
    errors,
  );
  checkTypedFields(
    record,
    { fields: spec.numbers ?? [], predicate: isFiniteNumber, typeName: "a finite number" },
    label,
    errors,
  );
}

function validateAxisRecord(record, state, label) {
  const id = record.axis_id;
  if (!isValidAxisId(id)) {
    state.errors.push(`${label}: axis_id must be an integer 1..10 (got ${JSON.stringify(id)})`);
  } else if (state.seenAxes.has(id)) {
    state.errors.push(`${label}: duplicate axis_id ${id}`);
  } else {
    state.seenAxes.add(id);
  }
  if (!isValidAxisScore(record.score)) {
    state.errors.push(`${label}: score must be integer 0..3 or "N/A" (got ${JSON.stringify(record.score)})`);
    return;
  }
  if (typeof record.score === "number") {
    state.activeAxisCount += 1;
    state.axisScoreSum += record.score;
  }
}

function validateEntryPaths(entry, explainersDir, label, errors) {
  for (const pathKey of ["md_path", "jsonl_path"]) {
    const rel = entry[pathKey];
    if (!isSafeRelativeChild(explainersDir, rel)) {
      errors.push(`${label}: ${pathKey} must be a relative path inside explainers dir (got ${JSON.stringify(rel)})`);
      continue;
    }
    if (!isRegularFile(path.join(explainersDir, rel))) {
      errors.push(`${label}: referenced ${pathKey} "${rel}" does not exist as a file`);
    }
  }
}

function matchesPatternString(value, pattern) {
  return isNonEmptyString(value) && pattern.test(value);
}

function checkDatePair(entry, label, errors) {
  const specs = [
    ["date", ISO_DATE_RE, "YYYY-MM-DD"],
    ["dd_mm_yyyy", DD_MM_YYYY_RE, "DD-MM-YYYY"],
  ];
  for (const [field, pattern, formatLabel] of specs) {
    if (!Object.hasOwn(entry, field)) continue;
    if (matchesPatternString(entry[field], pattern)) continue;
    errors.push(`${label}: ${field} must match ${formatLabel} (got ${JSON.stringify(entry[field])})`);
  }
}

function validateEntryDatesAndTier(entry, label, errors) {
  checkDatePair(entry, label, errors);
  if (Object.hasOwn(entry, "verification_tier") && !VERIFICATION_TIERS.has(entry.verification_tier)) {
    errors.push(`${label}: invalid verification_tier="${entry.verification_tier}" (allowed: V0, V1, V2, V3, V4)`);
  }
}

function registerReviewEntry(entry, reviewsById, label, errors) {
  if (!Object.hasOwn(entry, "review_id")) return;
  if (!isNonEmptyString(entry.review_id)) {
    errors.push(`${label}: review_id must be a non-empty string`);
    return;
  }
  if (reviewsById.has(entry.review_id)) {
    errors.push(`${label}: duplicate review_id "${entry.review_id}"`);
    return;
  }
  reviewsById.set(entry.review_id, entry);
}

const MANIFEST_NUMERIC_KEYS = ["score_total", "score_max", "score_pct", "p0_open", "p1_open"];

function isValidNonNegativeNum(val) {
  return typeof val === "number" && Number.isFinite(val) && val >= 0;
}

function validateEntryNumbers(entry, label, errors) {
  for (const key of MANIFEST_NUMERIC_KEYS) {
    if (!Object.hasOwn(entry, key)) continue;
    if (!isValidNonNegativeNum(entry[key])) {
      errors.push(`${label}: ${key} must be a non-negative finite number (got ${JSON.stringify(entry[key])})`);
    }
  }
}

function validateReviewEntry(entry, index, ctx) {
  const label = `manifest.json:reviews[${index}]`;
  if (!isPlainObject(entry)) {
    ctx.errors.push(`${label}: entry must be an object`);
    return;
  }
  checkRequiredKeys(entry, REQUIRED_REVIEW_ENTRY_KEYS, label, ctx.errors);
  validateEntryDatesAndTier(entry, label, ctx.errors);
  validateEntryNumbers(entry, label, ctx.errors);
  registerReviewEntry(entry, ctx.reviewsById, label, ctx.errors);
  validateEntryPaths(entry, ctx.explainersDir, label, ctx.errors);
}

function checkLatestPaths(manifest, explainersDir, errors) {
  for (const pathKey of ["latest_md", "latest_jsonl"]) {
    if (!Object.hasOwn(manifest, pathKey)) continue;
    if (isSafeRelativeChild(explainersDir, manifest[pathKey])) continue;
    errors.push(`manifest.json: ${pathKey} must be a relative path inside explainers dir`);
  }
}

function checkLatestEntrySync(manifest, latest, errors) {
  for (const [latestKey, entryKey] of LATEST_POINTER_PAIRS) {
    if (manifest[latestKey] === latest[entryKey]) continue;
    errors.push(
      `manifest.json: ${latestKey}=${JSON.stringify(manifest[latestKey])} does not match latest review ${entryKey}=${JSON.stringify(latest[entryKey])}`,
    );
  }
}

function validateLatestPointers(manifest, explainersDir, reviewsById, errors) {
  checkLatestPaths(manifest, explainersDir, errors);
  if (!isNonEmptyString(manifest.latest_review_id)) {
    errors.push("manifest.json: latest_review_id must be a non-empty string");
    return;
  }
  const latest = reviewsById.get(manifest.latest_review_id);
  if (!latest) {
    errors.push(`manifest.json: latest_review_id "${manifest.latest_review_id}" is not present in reviews[]`);
    return;
  }
  checkLatestEntrySync(manifest, latest, errors);
}

export function validateManifest(manifest, explainersDir) {
  const errors = [];
  if (!isPlainObject(manifest)) {
    return { errors: ["manifest.json: root must be a JSON object"], reviewsById: new Map() };
  }
  checkRequiredKeys(manifest, REQUIRED_MANIFEST_KEYS, "manifest.json", errors);
  if (manifest.schema !== "repo-analyze.manifest/v1") {
    errors.push(`manifest.json: schema must be "repo-analyze.manifest/v1" (got ${JSON.stringify(manifest.schema)})`);
  }
  if (!Array.isArray(manifest.reviews) || manifest.reviews.length === 0) {
    errors.push("manifest.json: reviews must be a non-empty array");
    return { errors, reviewsById: new Map() };
  }

  const reviewsById = new Map();
  const ctx = { explainersDir, reviewsById, errors };
  for (let i = 0; i < manifest.reviews.length; i += 1) {
    validateReviewEntry(manifest.reviews[i], i, ctx);
  }
  validateLatestPointers(manifest, explainersDir, reviewsById, errors);
  return { errors, reviewsById };
}

function parseJsonlLine(raw, label, errors) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    errors.push(`${label}: invalid JSON (${err.message})`);
    return null;
  }
  if (!isPlainObject(parsed)) {
    errors.push(`${label}: line must be a JSON object`);
    return null;
  }
  return parsed;
}

function validateRecordEnvelope(record, expectedReviewId, label, errors) {
  if (record.schema !== "repo-analyze.record/v1") {
    errors.push(`${label}: schema must be "repo-analyze.record/v1" (got ${JSON.stringify(record.schema)})`);
  }
  if (!isNonEmptyString(record.review_id)) {
    errors.push(`${label}: missing or non-string "review_id"`);
    return;
  }
  if (expectedReviewId && record.review_id !== expectedReviewId) {
    errors.push(`${label}: review_id "${record.review_id}" does not match "${expectedReviewId}"`);
  }
}

function processJsonlRecord(record, state, label) {
  validateRecordEnvelope(record, state.expectedReviewId, label, state.errors);
  const spec = RECORD_SPECS[record.kind];
  if (!spec) {
    state.errors.push(`${label}: unknown kind "${record.kind}" (allowed: ${Object.keys(RECORD_SPECS).join(", ")})`);
    return;
  }
  state.kindCounts[record.kind] = (state.kindCounts[record.kind] ?? 0) + 1;
  validateRecordFields(record, spec, label, state.errors);
  if (record.kind === "meta") {
    if (state.metaRecord) state.errors.push(`${label}: duplicate "meta" record (expected exactly 1)`);
    else state.metaRecord = record;
  }
  if (record.kind === "axis") {
    validateAxisRecord(record, state, label);
  }
}

function validateAxisScoreMath(state) {
  const meta = state.metaRecord;
  if (!meta || state.seenAxes.size === 0) return;
  const expectedMax = state.activeAxisCount * 3;
  const expectedPct = expectedMax > 0 ? Math.round((state.axisScoreSum / expectedMax) * 100) : 0;
  if (meta.score_max !== expectedMax) {
    state.errors.push(`jsonl: meta.score_max=${meta.score_max} != active axes*3 (${expectedMax})`);
  }
  if (meta.score_total !== state.axisScoreSum) {
    state.errors.push(`jsonl: meta.score_total=${meta.score_total} != sum of axis scores (${state.axisScoreSum})`);
  }
  if (meta.score_pct !== expectedPct) {
    state.errors.push(`jsonl: meta.score_pct=${meta.score_pct} != rounded pct (${expectedPct})`);
  }
}

export function validateJsonl(jsonlText, expectedReviewId = null) {
  const state = {
    expectedReviewId,
    errors: [],
    seenAxes: new Set(),
    activeAxisCount: 0,
    axisScoreSum: 0,
    kindCounts: {},
    metaRecord: null,
    recordCount: 0,
  };
  const lines = stripBom(jsonlText).split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i].trim();
    if (!raw) continue;
    state.recordCount += 1;
    const label = `jsonl:L${i + 1}`;
    const record = parseJsonlLine(raw, label, state.errors);
    if (record) processJsonlRecord(record, state, label);
  }

  if (state.recordCount === 0) state.errors.push("jsonl: file contains zero records");
  if (!state.metaRecord) state.errors.push('jsonl: missing required "meta" record');
  if (state.seenAxes.size === 0) state.errors.push('jsonl: missing "axis" records');
  validateAxisScoreMath(state);

  return {
    errors: state.errors,
    metaRecord: state.metaRecord,
    kindCounts: state.kindCounts,
    recordCount: state.recordCount,
  };
}

function unquoteYamlScalar(raw) {
  const trimmed = raw.trim();
  const isDouble = trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2;
  const isSingle = trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2;
  if (isDouble || isSingle) return trimmed.slice(1, -1).trim();
  return trimmed.replace(/\s+#.*$/, "").trim();
}

function readBlockScalar(lines, startIdx, baseIndent) {
  const block = [];
  let idx = startIdx + 1;
  while (idx < lines.length) {
    const line = lines[idx];
    const indent = line.length - line.trimStart().length;
    if (line.trim() !== "" && indent <= baseIndent) break;
    block.push(line.trim());
    idx += 1;
  }
  return { value: block.join(" ").trim(), nextIndex: idx - 1 };
}

function parseSimpleYamlFrontmatter(frontmatterText) {
  const data = {};
  const lines = frontmatterText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^([ \t]*)([A-Za-z0-9_-]+):(?:[ \t]+(.*)|[ \t]*)$/.exec(lines[i]);
    if (!m) continue;
    const rawVal = (m[3] ?? "").trim();
    if (/^[>|][+-]?\d*$/.test(rawVal) || /^[>|]\d+[+-]?$/.test(rawVal)) {
      const parsed = readBlockScalar(lines, i, m[1].length);
      data[m[2]] = parsed.value;
      i = parsed.nextIndex;
      continue;
    }
    data[m[2]] = unquoteYamlScalar(rawVal);
  }
  return data;
}

function isClosingFence(fence, token, rest) {
  if (token[0] !== fence.char) return false;
  if (token.length < fence.len) return false;
  return rest === "";
}

function advanceFence(trimmedLine, fence) {
  const m = /^(`{3,}|~{3,})(.*)$/.exec(trimmedLine);
  if (!m) return { toggled: false, fence };
  const token = m[1];
  const rest = m[2].trim();
  if (!fence.char) return { toggled: true, fence: { char: token[0], len: token.length } };
  if (isClosingFence(fence, token, rest)) {
    return { toggled: true, fence: { char: "", len: 0 } };
  }
  return { toggled: false, fence };
}

function findRawHtmlOutsideFences(bodyText) {
  const hits = [];
  let fence = { char: "", len: 0 };
  const lines = bodyText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const step = advanceFence(lines[i].trim(), fence);
    fence = step.fence;
    if (step.toggled || fence.char) continue;
    if (RAW_HTML_TAG_RE.test(stripInlineCode(lines[i]))) hits.push(i + 1);
  }
  return hits;
}

function validateFrontmatterFields(fm, expectedReviewId, errors) {
  checkRequiredKeys(fm, REQUIRED_MD_FRONTMATTER_KEYS, "md:frontmatter", errors);
  if (fm.schema !== "repo-analyze.review/v1") {
    errors.push(`md:frontmatter: schema must be "repo-analyze.review/v1" (got ${JSON.stringify(fm.schema)})`);
  }
  if (expectedReviewId && fm.review_id !== expectedReviewId) {
    errors.push(`md:frontmatter: review_id "${fm.review_id}" does not match "${expectedReviewId}"`);
  }
  if (Object.hasOwn(fm, "verification_tier") && !VERIFICATION_TIERS.has(fm.verification_tier)) {
    errors.push(`md:frontmatter: invalid verification_tier="${fm.verification_tier}" (allowed: V0, V1, V2, V3, V4)`);
  }
  if (Object.hasOwn(fm, "unverified") && !isBooleanToken(fm.unverified)) {
    errors.push(`md:frontmatter: unverified must be true or false (got "${fm.unverified}")`);
  }
}

export function validateReviewMarkdown(mdText, expectedReviewId = null) {
  const errors = [];
  const text = stripBom(mdText);
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!fmMatch) {
    return { errors: ["md: missing YAML frontmatter block"], frontmatter: {} };
  }
  const fm = parseSimpleYamlFrontmatter(fmMatch[1]);
  validateFrontmatterFields(fm, expectedReviewId, errors);

  const htmlLines = findRawHtmlOutsideFences(text.slice(fmMatch[0].length));
  if (htmlLines.length > 0) {
    errors.push(
      `md:body: raw HTML tags found outside code fences at body line(s): ${htmlLines.slice(0, 5).join(", ")}`,
    );
  }
  return { errors, frontmatter: fm };
}

function compareFieldSets(left, right, keys, labels) {
  const mismatches = [];
  for (const key of keys) {
    if (!Object.hasOwn(left, key)) continue;
    if (String(left[key]) === String(right[key])) continue;
    mismatches.push(`cross-check: ${labels[0]}.${key}=${left[key]} != ${labels[1]}.${key}=${right[key]}`);
  }
  return mismatches;
}

function crossCheckReviewConsistency(entry, metaRecord, frontmatter, errors) {
  if (!entry || !metaRecord) return;
  errors.push(...compareFieldSets(entry, metaRecord, SHARED_CROSS_KEYS, ["manifest", "jsonl.meta"]));
  errors.push(
    ...compareFieldSets(frontmatter, metaRecord, [...SHARED_CROSS_KEYS, "unverified_count"], ["md", "jsonl.meta"]),
  );
  errors.push(...compareFieldSets(frontmatter, entry, ["date", "dd_mm_yyyy"], ["md", "manifest"]));
}

function loadManifestJson(manifestPath) {
  if (!isRegularFile(manifestPath)) {
    return { manifest: null, error: `Missing manifest.json in ${path.dirname(manifestPath)}` };
  }
  try {
    return { manifest: JSON.parse(stripBom(fs.readFileSync(manifestPath, "utf8"))), error: null };
  } catch (err) {
    return { manifest: null, error: `manifest.json: invalid JSON (${err.message})` };
  }
}

function validateLinkedReviewFiles(absDir, entry, targetId, errors) {
  let jsonlResult = { errors: [], metaRecord: null, kindCounts: {}, recordCount: 0 };
  const jsonlPath = isSafeRelativeChild(absDir, entry.jsonl_path) ? path.join(absDir, entry.jsonl_path) : "";
  if (jsonlPath && isRegularFile(jsonlPath)) {
    jsonlResult = validateJsonl(fs.readFileSync(jsonlPath, "utf8"), targetId);
    errors.push(...jsonlResult.errors);
  }

  let mdResult = { errors: [], frontmatter: {} };
  const mdPath = isSafeRelativeChild(absDir, entry.md_path) ? path.join(absDir, entry.md_path) : "";
  if (mdPath && isRegularFile(mdPath)) {
    mdResult = validateReviewMarkdown(fs.readFileSync(mdPath, "utf8"), targetId);
    errors.push(...mdResult.errors);
  }

  crossCheckReviewConsistency(entry, jsonlResult.metaRecord, mdResult.frontmatter, errors);
  return jsonlResult;
}

export function validateExplainersDir(explainersDir, requestedReviewId = null) {
  const absDir = path.resolve(explainersDir);
  const { manifest, error } = loadManifestJson(path.join(absDir, "manifest.json"));
  if (error) {
    return { ok: false, reviewId: requestedReviewId, errors: [error], summary: null };
  }

  const { errors, reviewsById } = validateManifest(manifest, absDir);
  const targetId = requestedReviewId || manifest.latest_review_id;
  const entry = reviewsById.get(targetId);
  if (!entry) {
    errors.push(`review "${targetId}" not found in manifest.json reviews[]`);
    return { ok: false, reviewId: targetId, errors, summary: null };
  }

  const jsonlResult = validateLinkedReviewFiles(absDir, entry, targetId, errors);
  return {
    ok: errors.length === 0,
    reviewId: targetId,
    errors,
    summary: {
      explainersDir: absDir,
      reviewId: targetId,
      recordCount: jsonlResult.recordCount,
      kindCounts: jsonlResult.kindCounts,
      score: `${entry.score_total}/${entry.score_max} (${entry.score_pct}%)`,
      verificationTier: entry.verification_tier,
    },
  };
}

function parseCliArgs(argv) {
  let jsonOut = false;
  const positional = [];
  for (const arg of argv) {
    if (arg === "--json") jsonOut = true;
    else if (arg === "--help" || arg === "-h") return { help: true };
    else positional.push(arg);
  }
  return { help: false, jsonOut, explainersDir: positional[0], reviewId: positional[1] ?? null };
}

function printCliResult(result, jsonOut) {
  if (jsonOut) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (result.ok) {
    const s = result.summary;
    console.log(`PASS ${result.reviewId} (${s.recordCount} records, score ${s.score}, tier ${s.verificationTier})`);
    return;
  }
  console.error(`FAIL ${result.reviewId ?? "(unknown)"} (${result.errors.length} error(s)):`);
  for (const err of result.errors) console.error(`  - ${err}`);
}

function runCli() {
  process.stdout.on("error", (err) => {
    if (err.code === "EPIPE") process.exit(0);
    throw err;
  });

  const args = parseCliArgs(process.argv.slice(2));
  if (args.help || !args.explainersDir) {
    console.error("Usage: node validate-review.mjs <explainers-dir> [review-id] [--json]");
    process.exit(args.help ? 0 : 2);
  }
  if (!fs.existsSync(args.explainersDir)) {
    console.error(`Error: explainers directory not found: ${args.explainersDir}`);
    process.exit(2);
  }

  const result = validateExplainersDir(args.explainersDir, args.reviewId);
  printCliResult(result, args.jsonOut);
  process.exit(result.ok ? 0 : 1);
}

const isDirectEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectEntry) {
  runCli();
}
