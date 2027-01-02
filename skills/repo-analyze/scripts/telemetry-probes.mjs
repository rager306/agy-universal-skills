#!/usr/bin/env node
/**
 * Deterministic cross-language telemetry & blind-spot probe + ratchet runner for `/repo-analyze` (`Slice D`).
 *
 * Scans production source files (Python, JS/TS, Rust, Go, Blood `.blood`) without requiring tree-sitter
 * and optionally inspects live JSONL or SQLite event stores in strict read-only mode:
 *   1. `stderr_bypass`       — raw stderr/dbg writes outside logger/sink/CLI entrypoints
 *   2. `swallowed_error`     — silent catch/except/drop error handlers with no structured telemetry
 *   3. `payload_truncation`  — hardcoded slicing of serialized JSON or short `detail` strings
 *   4. `effect_stdio_leak`   — Blood `needs { std.sys.Stdio }` leaking into `core/` or `domain/`
 *   5. Live telemetry health — dominant heartbeat noise (>40%), `duration_ms = NULL` on completions,
 *                              missing correlation IDs, and per-stage `p50`/`p95`/`max` latency summary
 *
 * Usage:
 *   node scripts/telemetry-probes.mjs <repo-root> [--log-jsonl <path>] [--events-db <sqlite>]
 *        [--ratchet <path>] [--write-ratchet] [--fail-on-new] [--json]
 *
 * Exit codes:
 *   0 - probes succeeded (or --fail-on-new had zero new findings)
 *   1 - --fail-on-new triggered by new unratcheted findings
 *   2 - CLI usage or invalid path error
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RATCHET_SCHEMA = "repo-analyze.telemetry-ratchet/v1";
const DEFAULT_RATCHET_REL = path.join(".compound-engineering", "telemetry-ratchet.json");
const MAX_SOURCE_BYTES = 1024 * 1024;
const MAX_LOG_ROWS = 50_000;
const NOISE_DOMINANCE_PCT = 40;
const NOISE_MIN_ROWS = 20;

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  "target",
  "dist",
  "build",
  "out",
  ".venv",
  "venv",
  "__pycache__",
  ".repowise",
  ".compound-engineering",
  "vendor",
  ".mypy_cache",
  ".pytest_cache",
  ".ruff_cache",
]);

const EXT_TO_LANG = new Map([
  [".py", "python"],
  [".js", "js"],
  [".mjs", "js"],
  [".cjs", "js"],
  [".ts", "js"],
  [".tsx", "js"],
  [".jsx", "js"],
  [".rs", "rust"],
  [".go", "go"],
  [".blood", "blood"],
]);

const TEST_PATH_RE =
  /(?:^|\/)(?:tests?|__tests__|spec|fixtures?|mocks?|benches?)(?:\/|$)|(?:_tests?|\.test|\.spec)\.[^/]+$/i;
const SINK_OR_CLI_PATH_RE =
  /(?:^|\/)(?:cli|cmd|bin)(?:\/|$)|(?:^|\/)(?:main|cli|logging|logger|telemetry|event_sink|log_sink|console)(?:\.[^/]+)?$/i;
const CORE_DOMAIN_PATH_RE = /(?:^|\/)(?:core|domain)(?:\/|$)/i;
const IGNORE_MARKER_RE = /\btelemetry-probe-ignore\b/i;
const COMMENT_LINE_RE = /^\s*(?:\/\/|#|\/\*|\*)/;
const COMPLETION_EVENT_RE = /(?:^|[_.-])(?:complete|completed|done|finished|closed)$/i;
const CORRELATION_KEYS = ["trace_id", "run_id", "wave_id", "work_id", "request_id", "job_id", "session_id"];
const USAGE_TEXT =
  "Usage: node telemetry-probes.mjs <repo-root> [--log-jsonl <path>] [--events-db <sqlite>] [--ratchet <path>] [--write-ratchet] [--fail-on-new] [--json]";

const STATIC_RULES = {
  python: {
    stderr_bypass: [/\bsys\.stderr\.write\s*\(/, /\bprint\s*\([^)]*\bfile\s*=\s*sys\.stderr\b/],
    swallowed_error: [/^\s*except\b[^:]*:\s*(?:pass|return\s+None|\.\.\.)\s*(?:#.*)?$/],
    payload_truncation: [/\bjson\.dumps\s*\([^)]*\)\s*\[\s*:\s*\d+\s*\]/, /\bdetail\s*\[\s*:\s*(?:[1-9]\d{0,2})\s*\]/],
  },
  js: {
    stderr_bypass: [/\bconsole\.error\s*\(/, /\bprocess\.stderr\.write\s*\(/],
    swallowed_error: [
      /\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/,
      /\.catch\s*\(\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*(?:\{\s*\}|null|undefined|false)\s*\)/,
    ],
    payload_truncation: [
      /\bJSON\.stringify\s*\([^)]*\)\.(?:slice|substring)\s*\(/,
      /\bdetail\.(?:slice|substring)\s*\(\s*0\s*,\s*(?:[1-9]\d{0,2})\s*\)/,
    ],
  },
  rust: {
    stderr_bypass: [/\beprintln!\s*\(/, /\beprint!\s*\(/, /\bdbg!\s*\(/],
    swallowed_error: [
      /\blet\s+_\s*=\s*[^;]*\.(?:send|try_send|write|write_all|flush|close|remove|purge|emit|commit|publish|settle|release)\s*\(/,
    ],
    payload_truncation: [/\b(?:to_string|format!)\s*\([^)]*\)\s*\[\s*\.\.\s*\d+\s*\]/],
  },
  go: {
    stderr_bypass: [/\bfmt\.Fprint(?:ln|f)?\s*\(\s*os\.Stderr\b/, /\bos\.Stderr\.Write(?:String)?\s*\(/],
    swallowed_error: [/^\s*_\s*=\s*[^\n]*\.(?:Close|Flush|Write|Send|Remove|Purge|Emit|Commit|Publish)\s*\(/],
    payload_truncation: [/\bdetail\s*\[\s*:\s*(?:[1-9]\d{0,2})\s*\]/],
  },
  blood: {
    stderr_bypass: [/\bstd\.sys\.Stdio\.(?:eprintln|write_err)\s*\(/, /\bdbg\s*\(/],
    swallowed_error: [/\bcatch\s*\{\s*_\s*=>\s*(?:\(\)|None)\s*\}/],
    payload_truncation: [/\bdetail\s*\[\s*\.\.\s*(?:[1-9]\d{0,2})\s*\]/],
    effect_stdio_leak: [/\bneeds\s*\{[^}]*\bstd\.sys\.Stdio\b[^}]*\}/],
  },
};

const FLAG_OPTS = new Map([
  ["--help", "help"],
  ["-h", "help"],
  ["--json", "jsonOut"],
  ["--write-ratchet", "writeRatchet"],
  ["--fail-on-new", "failOnNew"],
]);

const VALUE_OPTS = new Map([
  ["--ratchet", "ratchetPath"],
  ["--log-jsonl", "logJsonlPath"],
  ["--events-db", "eventsDbPath"],
]);

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isNonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isRegularFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function tryRealpath(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function toPosix(relPath) {
  return relPath.replace(/\\/g, "/");
}

function normalizeHint(lineText) {
  return lineText.trim().replace(/\s+/g, " ").slice(0, 64);
}

function makeFinding(spec) {
  const hint = normalizeHint(spec.snippet);
  return {
    id: `${spec.kind}::${spec.file}::${hint}`,
    kind: spec.kind,
    language: spec.language,
    file: spec.file,
    line: spec.line,
    severity: spec.severity,
    evidence: `${spec.file}:${spec.line} -> ${hint}`,
  };
}

function isPyMultilineSwallowedExcept(lines, index) {
  if (!/^\s*except\b[^:]*:\s*(?:#.*)?$/.test(lines[index])) return false;
  const end = Math.min(lines.length, index + 4);
  for (let j = index + 1; j < end; j += 1) {
    const next = lines[j].trim();
    if (!next || next.startsWith("#")) continue;
    return /^(?:pass|return\s+None|\.\.\.)\s*(?:#.*)?$/.test(next);
  }
  return false;
}

function matchesAny(patterns, line) {
  return Array.isArray(patterns) && patterns.some((re) => re.test(line));
}

function isSkippableLine(line) {
  if (!line.trim()) return true;
  if (COMMENT_LINE_RE.test(line)) return true;
  return IGNORE_MARKER_RE.test(line);
}

function pushStaticFinding(ctx, kind, lineNum, snippet) {
  ctx.findings.push(
    makeFinding({
      kind,
      file: ctx.relFile,
      line: lineNum,
      severity: "P1",
      language: ctx.lang,
      snippet,
    }),
  );
}

function isSwallowedErrorLine(ctx, line, index, lines) {
  if (matchesAny(ctx.rules.swallowed_error, line)) return true;
  return ctx.lang === "python" && isPyMultilineSwallowedExcept(lines, index);
}

function scanSourceLine(ctx, line, index, lines) {
  if (isSkippableLine(line)) return;
  const lineNum = index + 1;
  if (!ctx.isSinkOrCli && matchesAny(ctx.rules.stderr_bypass, line)) {
    pushStaticFinding(ctx, "stderr_bypass", lineNum, line);
  }
  if (isSwallowedErrorLine(ctx, line, index, lines)) {
    pushStaticFinding(ctx, "swallowed_error", lineNum, line);
  }
  if (matchesAny(ctx.rules.payload_truncation, line)) {
    pushStaticFinding(ctx, "payload_truncation", lineNum, line);
  }
  if (ctx.isCoreDomain && matchesAny(ctx.rules.effect_stdio_leak, line)) {
    pushStaticFinding(ctx, "effect_stdio_leak", lineNum, line);
  }
}

export function scanSourceText(relFile, text, lang) {
  const rules = STATIC_RULES[lang];
  if (!rules) return [];
  const normFile = toPosix(relFile);
  if (TEST_PATH_RE.test(normFile)) return [];
  const lines = String(text ?? "").split(/\r?\n/);
  const ctx = {
    lang,
    rules,
    relFile: normFile,
    isSinkOrCli: SINK_OR_CLI_PATH_RE.test(normFile),
    isCoreDomain: CORE_DOMAIN_PATH_RE.test(normFile),
    findings: [],
  };
  for (let i = 0; i < lines.length; i += 1) {
    scanSourceLine(ctx, lines[i], i, lines);
  }
  return ctx.findings;
}

function handleDirEntry(rootDir, currentDir, ent, files) {
  if (ent.isSymbolicLink()) return;
  const full = path.join(currentDir, ent.name);
  if (ent.isDirectory()) {
    if (!IGNORED_DIRS.has(ent.name)) walkSourceFiles(rootDir, full, files);
    return;
  }
  if (!ent.isFile()) return;
  const lang = EXT_TO_LANG.get(path.extname(ent.name).toLowerCase());
  if (!lang) return;
  const rel = toPosix(path.relative(rootDir, full));
  if (!TEST_PATH_RE.test(rel)) files.push({ full, rel, lang });
}

function walkSourceFiles(rootDir, currentDir, files) {
  let entries;
  try {
    entries = fs.readdirSync(currentDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    handleDirEntry(rootDir, currentDir, ent, files);
  }
}

function readSmallFile(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_SOURCE_BYTES) return null;
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function scanRepoSources(repoRoot) {
  const files = [];
  walkSourceFiles(repoRoot, repoRoot, files);
  const findings = [];
  const byLanguage = {};
  let filesScanned = 0;

  for (const item of files) {
    const content = readSmallFile(item.full);
    if (content === null) continue;
    filesScanned += 1;
    byLanguage[item.lang] = (byLanguage[item.lang] ?? 0) + 1;
    findings.push(...scanSourceText(item.rel, content, item.lang));
  }

  return { files_scanned: filesScanned, by_language: byLanguage, findings };
}

function percentile(sortedNums, pct) {
  if (sortedNums.length === 0) return null;
  const rawIdx = Math.ceil((pct / 100) * sortedNums.length) - 1;
  const idx = Math.min(sortedNums.length - 1, Math.max(0, rawIdx));
  return Math.round(sortedNums[idx] * 10) / 10;
}

function hasCorrelationValue(val) {
  return typeof val === "number" || isNonEmptyString(val);
}

function hasCorrelationId(row) {
  return CORRELATION_KEYS.some((key) => hasCorrelationValue(row[key]));
}

function extractEventName(row) {
  const raw = row.event ?? row.event_type ?? row.type ?? row.kind ?? "unknown";
  return String(raw).trim() || "unknown";
}

function extractDurationMs(row) {
  const val = row.duration_ms ?? row.elapsed_ms ?? row.latency_ms;
  return isNonNegativeNumber(val) ? val : null;
}

function createTelemetryAccumulator() {
  return {
    total: 0,
    eventCounts: new Map(),
    stageDurations: new Map(),
    completionTotal: 0,
    completionNullDuration: 0,
    missingCorrelation: 0,
  };
}

function recordDuration(acc, eventName, dur) {
  if (dur === null) return;
  const list = acc.stageDurations.get(eventName) ?? [];
  list.push(dur);
  acc.stageDurations.set(eventName, list);
}

function accumulateRow(acc, row) {
  if (!row || typeof row !== "object") return;
  acc.total += 1;
  const ev = extractEventName(row);
  acc.eventCounts.set(ev, (acc.eventCounts.get(ev) ?? 0) + 1);
  const dur = extractDurationMs(row);
  recordDuration(acc, ev, dur);
  if (COMPLETION_EVENT_RE.test(ev)) {
    acc.completionTotal += 1;
    if (dur === null) acc.completionNullDuration += 1;
  }
  if (!hasCorrelationId(row)) acc.missingCorrelation += 1;
}

function buildStageLatencySummary(stageDurations) {
  const stages = [];
  for (const [stage, vals] of stageDurations.entries()) {
    vals.sort((a, b) => a - b);
    stages.push({
      stage,
      count: vals.length,
      p50_ms: percentile(vals, 50),
      p95_ms: percentile(vals, 95),
      max_ms: percentile(vals, 100),
    });
  }
  return stages.sort((a, b) => (b.p95_ms ?? 0) - (a.p95_ms ?? 0)).slice(0, 12);
}

function findDominantEvent(acc) {
  let dominant = { event: null, count: 0, share_pct: 0 };
  const denom = Math.max(1, acc.total);
  for (const [event, count] of acc.eventCounts.entries()) {
    if (count > dominant.count) {
      dominant = { event, count, share_pct: Math.round((count / denom) * 1000) / 10 };
    }
  }
  return dominant;
}

function makeRuntimeFinding(kind, idSuffix, sourceLabel, evidence) {
  return {
    id: `${kind}::${idSuffix}`,
    kind,
    language: "runtime",
    file: sourceLabel,
    line: 0,
    severity: "P1",
    evidence,
  };
}

function collectRuntimeFindings(sourceLabel, acc, dominant) {
  const findings = [];
  if (acc.total >= NOISE_MIN_ROWS && dominant.share_pct >= NOISE_DOMINANCE_PCT) {
    findings.push(
      makeRuntimeFinding(
        "heartbeat_noise_dominance",
        dominant.event,
        sourceLabel,
        `${dominant.event} accounts for ${dominant.count}/${acc.total} (${dominant.share_pct}%) of telemetry rows`,
      ),
    );
  }
  if (acc.completionNullDuration > 0) {
    findings.push(
      makeRuntimeFinding(
        "missing_duration_ms",
        sourceLabel,
        sourceLabel,
        `${acc.completionNullDuration}/${acc.completionTotal} completion rows lack duration_ms`,
      ),
    );
  }
  if (acc.missingCorrelation > 0) {
    const pct = Math.round((acc.missingCorrelation / Math.max(1, acc.total)) * 1000) / 10;
    findings.push(
      makeRuntimeFinding(
        "missing_correlation_id",
        sourceLabel,
        sourceLabel,
        `${acc.missingCorrelation}/${acc.total} (${pct}%) rows lack any correlation ID (${CORRELATION_KEYS.join("/")})`,
      ),
    );
  }
  return findings;
}

function summarizeTelemetryRows(sourceLabel, acc) {
  const dominant = findDominantEvent(acc);
  return {
    status: "ok",
    source: sourceLabel,
    rows_analyzed: acc.total,
    dominant_event: dominant,
    completion_rows: acc.completionTotal,
    completion_null_duration: acc.completionNullDuration,
    missing_correlation_rows: acc.missingCorrelation,
    stage_latencies: buildStageLatencySummary(acc.stageDurations),
    findings: collectRuntimeFindings(sourceLabel, acc, dominant),
  };
}

export function inspectJsonlTelemetry(filePath) {
  if (!isRegularFile(filePath)) {
    return { status: "unavailable", reason: `JSONL file not found: ${filePath}`, findings: [] };
  }
  const acc = createTelemetryAccumulator();
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (let i = 0; i < lines.length && acc.total < MAX_LOG_ROWS; i += 1) {
    const raw = lines[i].trim();
    if (!raw?.startsWith("{")) continue;
    try {
      accumulateRow(acc, JSON.parse(raw));
    } catch {
      // Skip malformed log lines without crashing read-only telemetry audit
    }
  }
  return summarizeTelemetryRows(path.basename(filePath), acc);
}

function findEventTable(db) {
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all();
  for (const { name } of tables) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) continue;
    const cols = db
      .prepare(`PRAGMA table_info("${name}")`)
      .all()
      .map((c) => c.name);
    if (cols.includes("event") || cols.includes("event_type")) {
      return { name, cols };
    }
  }
  return null;
}

function selectTelemetryColumns(cols) {
  const allowed = new Set(["event", "event_type", "duration_ms", "elapsed_ms", "latency_ms", ...CORRELATION_KEYS]);
  return cols.filter((c) => allowed.has(c)).map((c) => `"${c}"`);
}

export async function inspectSqliteTelemetry(dbPath) {
  if (!isRegularFile(dbPath)) {
    return { status: "unavailable", reason: `SQLite DB not found: ${dbPath}`, findings: [] };
  }
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import("node:sqlite"));
  } catch {
    return { status: "unavailable", reason: "node:sqlite is not available in this Node runtime", findings: [] };
  }
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const target = findEventTable(db);
    if (!target) {
      return { status: "unavailable", reason: "No event table with event/event_type column found", findings: [] };
    }
    const colSql = selectTelemetryColumns(target.cols).join(", ");
    const rows = db.prepare(`SELECT ${colSql} FROM "${target.name}" LIMIT ${MAX_LOG_ROWS}`).all();
    const acc = createTelemetryAccumulator();
    for (const row of rows) accumulateRow(acc, row);
    return summarizeTelemetryRows(`${path.basename(dbPath)}:${target.name}`, acc);
  } finally {
    db.close();
  }
}

function isRelativeInsideRepo(rel) {
  if (!rel || rel === "..") return false;
  if (path.isAbsolute(rel)) return false;
  return !rel.startsWith(`..${path.sep}`);
}

function isGitInternalPath(rel) {
  const lower = rel.toLowerCase();
  return lower === ".git" || lower.startsWith(`.git${path.sep}`);
}

function isSymlinkPath(filePath) {
  try {
    return fs.lstatSync(filePath).isSymbolicLink();
  } catch {
    return false;
  }
}

function hasSymlinkAncestor(targetPath, stopRoot) {
  let cursor = targetPath;
  while (cursor !== stopRoot && cursor !== path.dirname(cursor)) {
    if (isSymlinkPath(cursor)) return true;
    cursor = path.dirname(cursor);
  }
  return false;
}

function isSafeRepoWriteTarget(repoRoot, targetPath) {
  const realRoot = tryRealpath(repoRoot);
  const absTarget = path.resolve(realRoot, targetPath);
  const rel = path.relative(realRoot, absTarget);
  if (!isRelativeInsideRepo(rel) || isGitInternalPath(rel)) return false;
  return !hasSymlinkAncestor(absTarget, realRoot);
}

function loadBaselineIds(ratchetPath) {
  if (!ratchetPath || !isRegularFile(ratchetPath)) return null;
  const raw = JSON.parse(fs.readFileSync(ratchetPath, "utf8"));
  if (raw?.schema !== RATCHET_SCHEMA || !Array.isArray(raw.tolerated_ids)) {
    throw new Error(`Invalid telemetry ratchet format in ${ratchetPath} (expected schema "${RATCHET_SCHEMA}")`);
  }
  return raw.tolerated_ids.filter(isNonEmptyString);
}

function writeRatchetFile(repoRoot, ratchetPath, findings) {
  if (!isSafeRepoWriteTarget(repoRoot, ratchetPath)) {
    throw new Error(`Refusing to write telemetry ratchet outside repository or through symlink: ${ratchetPath}`);
  }
  fs.mkdirSync(path.dirname(ratchetPath), { recursive: true });
  const payload = {
    schema: RATCHET_SCHEMA,
    updated_at: new Date().toISOString(),
    tolerated_ids: [...new Set(findings.map((f) => f.id))].sort(),
  };
  fs.writeFileSync(ratchetPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  return ratchetPath;
}

export function evaluateTelemetryRatchet(findings, baselineIds) {
  if (!baselineIds) {
    return {
      mode: "none",
      new_count: findings.length,
      tolerated_count: 0,
      closed_count: 0,
      new_findings: findings.map((f) => ({ ...f, ratchet_status: "na" })),
      tolerated_findings: [],
      closed_ids: [],
    };
  }
  const baseSet = new Set(baselineIds);
  const currentSet = new Set(findings.map((f) => f.id));
  const newFindings = [];
  const toleratedFindings = [];
  for (const f of findings) {
    if (baseSet.has(f.id)) toleratedFindings.push({ ...f, ratchet_status: "tolerated" });
    else newFindings.push({ ...f, ratchet_status: "new" });
  }
  const closedIds = [...baseSet].filter((id) => !currentSet.has(id)).sort();
  return {
    mode: "enforced",
    new_count: newFindings.length,
    tolerated_count: toleratedFindings.length,
    closed_count: closedIds.length,
    new_findings: newFindings,
    tolerated_findings: toleratedFindings,
    closed_ids: closedIds,
  };
}

export async function runTelemetryProbes(options) {
  const absRoot = tryRealpath(options.repoRoot);
  const staticScan = scanRepoSources(absRoot);
  const runtimeChecks = [];
  if (options.logJsonlPath) runtimeChecks.push(inspectJsonlTelemetry(path.resolve(options.logJsonlPath)));
  if (options.eventsDbPath) runtimeChecks.push(await inspectSqliteTelemetry(path.resolve(options.eventsDbPath)));

  const allFindings = [...staticScan.findings, ...runtimeChecks.flatMap((r) => r.findings ?? [])];
  const ratchetPath = options.ratchetPath
    ? path.resolve(absRoot, options.ratchetPath)
    : path.join(absRoot, DEFAULT_RATCHET_REL);
  const ratchetWritten = options.writeRatchet ? writeRatchetFile(absRoot, ratchetPath, allFindings) : null;
  const baselineIds = options.writeRatchet ? allFindings.map((f) => f.id) : loadBaselineIds(ratchetPath);
  const ratchet = evaluateTelemetryRatchet(allFindings, baselineIds);

  return {
    status: "ok",
    schema: "repo-analyze.telemetry-probes/v1",
    repo_root: absRoot,
    files_scanned: staticScan.files_scanned,
    by_language: staticScan.by_language,
    runtime_checks: runtimeChecks,
    ratchet,
    ratchet_file: ratchetWritten || (baselineIds ? ratchetPath : null),
  };
}

function formatRuntimeCheckLine(rc) {
  if (rc.status !== "ok") return `  Live check unavailable: ${rc.reason}`;
  return `  Live ${rc.source}: ${rc.rows_analyzed} rows, top=${rc.dominant_event.event}(${rc.dominant_event.share_pct}%), null_dur=${rc.completion_null_duration}/${rc.completion_rows}, no_corr=${rc.missing_correlation_rows}`;
}

export function formatTelemetrySummary(result) {
  const { ratchet } = result;
  const langs = Object.entries(result.by_language)
    .map(([k, v]) => `${k}:${v}`)
    .join(", ");
  const lines = [
    `TELEMETRY PROBES OK: ${result.files_scanned} prod files (${langs || "none"})`,
    `  Ratchet (${ratchet.mode}): ${ratchet.new_count} new, ${ratchet.tolerated_count} tolerated, ${ratchet.closed_count} closed`,
    ...result.runtime_checks.map(formatRuntimeCheckLine),
  ];
  for (const f of ratchet.new_findings.slice(0, 15)) {
    lines.push(`    [${f.severity}][${f.ratchet_status}] ${f.kind}: ${f.evidence}`);
  }
  return lines.join("\n");
}

function parseCliArgs(argv) {
  const opts = {
    help: false,
    jsonOut: false,
    writeRatchet: false,
    failOnNew: false,
    ratchetPath: null,
    logJsonlPath: null,
    eventsDbPath: null,
    repoRoot: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const flagKey = FLAG_OPTS.get(arg);
    if (flagKey) {
      opts[flagKey] = true;
      continue;
    }
    const valKey = VALUE_OPTS.get(arg);
    if (valKey && argv[i + 1]) {
      i += 1;
      opts[valKey] = argv[i];
      continue;
    }
    if (!arg.startsWith("-") && !opts.repoRoot) {
      opts.repoRoot = arg;
      continue;
    }
    return { ...opts, error: `Unknown or incomplete argument: ${arg}` };
  }
  return opts;
}

function validateCliTarget(opts) {
  if (opts.error) return opts.error;
  if (!opts.repoRoot) return USAGE_TEXT;
  if (!fs.existsSync(opts.repoRoot)) return `Error: repository root not found: ${opts.repoRoot}`;
  return null;
}

function computeCliExitCode(result, opts) {
  return opts.failOnNew && result.ratchet.new_count > 0 ? 1 : 0;
}

async function runCli() {
  process.stdout.on("error", (err) => {
    if (err.code === "EPIPE") process.exit(0);
    throw err;
  });
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.error(USAGE_TEXT);
    process.exit(0);
  }
  const targetError = validateCliTarget(opts);
  if (targetError) {
    console.error(targetError);
    process.exit(2);
  }
  const result = await runTelemetryProbes(opts);
  console.log(opts.jsonOut ? JSON.stringify(result) : formatTelemetrySummary(result));
  process.exit(computeCliExitCode(result, opts));
}

const isDirectEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectEntry) {
  await runCli();
}
