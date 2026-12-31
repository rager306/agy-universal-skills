#!/usr/bin/env node
/**
 * Deterministic codebase-memory-mcp hybrid graph probe & ratchet runner for `/repo-analyze` (`Slice H`).
 *
 * Runs bounded, high-precision static probes against an indexed `codebase-memory-mcp` project:
 *   1. Architecture summary (cycles, routes, heuristic boundaries)
 *   2. Exact cross-layer IMPORTS + high-confidence CALLS (excludes low-confidence `unique_name` noise)
 *   3. Trust & egress surface (EnvVar CONFIGURES split into secret vs config, prod SPAWNS & HTTP_CALLS)
 *   4. Algorithmic hot-loop hazards (alloc_in_loop, linear_scan_in_loop, unguarded_recursion)
 *   5. ADR & Mermaid diagram surface (ADR, Diagram, DIAGRAM_ARROW)
 *   6. Cross-file temporal coupling (FILE_CHANGES_WITH) and structural clones (SIMILAR_TO)
 *
 * Usage:
 *   node scripts/graph-probes.mjs <repo-root> [--project <name>] [--ratchet <path>] [--write-ratchet] [--fail-on-new] [--json]
 *
 * Exit codes:
 *   0 - probes succeeded (or codebase-memory-mcp unavailable without --require-graph)
 *   1 - --fail-on-new triggered by new unratcheted findings (or --require-graph unavailable)
 *   2 - CLI usage or invalid path error
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SECRET_ENV_RE = /(?:KEY|TOKEN|SECRET|PASS(?:WORD)?|AUTH|CREDENTIAL|PRIVATE|CERT|COOKIE|BEARER)/i;
const TEST_PATH_RE =
  /(?:^|\/)(?:tests?|__tests__|spec|fixtures?|mocks?)(?:\/|$)|\.(?:test|spec)\.[^/]+$|_test\.[^/]+$/i;
const CONFIG_ENTRY_PATH_RE =
  /(?:^|\/)(?:config|settings|env|options|cli|main|server|bootstrap)(?:\.[^/]+)?$|(?:^|\/)(?:config|settings|cli|cmd|bin)(?:\/|$)|^(?:src\/)?(?:index|app)\.[^/]+$/i;
const SCATTERED_ENV_MIN_FILES = 3;
const LAYER_RULES = [
  { name: "domain", re: /(?:^|\/)(?:domain|core)(?:\/|$)/i },
  { name: "app", re: /(?:^|\/)(?:app|application|usecases?|services?)(?:\/|$)/i },
  { name: "adapters", re: /(?:^|\/)(?:adapters?|infra|infrastructure|http|grpc|cli|ui|web|db|storage|bin)(?:\/|$)/i },
];
const FORBIDDEN_LAYER_PAIRS = new Set(["domain->adapters", "domain->app", "app->adapters"]);
const DEFAULT_RATCHET_REL = path.join(".compound-engineering", "arch-ratchet.json");
const RATCHET_SCHEMA = "repo-analyze.arch-ratchet/v1";

const FLAG_OPTS = new Map([
  ["--help", "help"],
  ["-h", "help"],
  ["--json", "jsonOut"],
  ["--write-ratchet", "writeRatchet"],
  ["--fail-on-new", "failOnNew"],
  ["--require-graph", "requireGraph"],
]);

const VALUE_OPTS = new Map([
  ["--project", "projectOverride"],
  ["--ratchet", "ratchetPath"],
]);

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isDistinctNonEmptyPair(a, b) {
  return isNonEmptyString(a) && isNonEmptyString(b) && a !== b;
}

function normalizePathForCompare(p) {
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function tryRealpath(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function isPositiveFlag(value) {
  if (value === true || value === "true") return true;
  return toFiniteNumber(value) > 0;
}

function toFiniteNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function isTestFilePath(filePath) {
  if (!isNonEmptyString(filePath)) return false;
  return TEST_PATH_RE.test(filePath.replace(/\\/g, "/"));
}

function classifyLayer(filePath) {
  if (!isNonEmptyString(filePath) || isTestFilePath(filePath)) return null;
  const normalized = filePath.replace(/\\/g, "/");
  return LAYER_RULES.find((rule) => rule.re.test(normalized))?.name ?? null;
}

function forbiddenLayerPair(srcFile, dstFile) {
  const srcLayer = classifyLayer(srcFile);
  const dstLayer = classifyLayer(dstFile);
  if (!srcLayer || !dstLayer) return null;
  const pair = `${srcLayer}->${dstLayer}`;
  return FORBIDDEN_LAYER_PAIRS.has(pair) ? pair : null;
}

function isRegularFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function findFirstRegularFile(candidates) {
  return candidates.find((candidate) => isRegularFile(candidate)) ?? null;
}

export function discoverCbmBinary(env = process.env, homeDir = os.homedir()) {
  const explicit = isNonEmptyString(env.CBM_BIN) ? env.CBM_BIN.trim() : null;
  if (explicit && isRegularFile(explicit)) return explicit;

  const exe = process.platform === "win32" ? "codebase-memory-mcp.exe" : "codebase-memory-mcp";
  const pathDirs = (env.PATH || "").split(path.delimiter).filter(Boolean);
  const candidates = [
    ...pathDirs.map((dir) => path.join(dir, exe)),
    path.join(homeDir, ".local", "bin", exe),
    path.join(homeDir, "bin", exe),
  ];
  return findFirstRegularFile(candidates);
}

function tryParseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function hasStructuredContent(envelope) {
  return Boolean(envelope.structuredContent) && typeof envelope.structuredContent === "object";
}

function parseJsonEnvelopeLine(rawStdout) {
  const lines = String(rawStdout ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("{"));
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const parsed = tryParseJson(lines[i]);
    if (parsed && typeof parsed === "object") return parsed;
  }
  const trimmed = String(rawStdout ?? "").trim();
  const jsonStart = trimmed.indexOf("{");
  if (jsonStart < 0) throw new Error("CBM CLI returned non-JSON stdout");
  return JSON.parse(trimmed.slice(jsonStart));
}

function unwrapMcpPayload(rawStdout) {
  const envelope = parseJsonEnvelopeLine(rawStdout);
  const text = String(envelope.content?.[0]?.text ?? "");
  if (envelope.isError) throw new Error(`CBM tool error: ${text || "unknown MCP error"}`);
  const parsed = hasStructuredContent(envelope) ? envelope.structuredContent : tryParseJson(text);
  return { parsed, text };
}

export function createCbmCliRunner(cbmBin, timeoutMs = 30_000) {
  return function runTool(toolName, args) {
    const stdout = execFileSync(cbmBin, ["cli", "--json", toolName], {
      input: JSON.stringify(args),
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: timeoutMs,
      maxBuffer: 8 * 1024 * 1024,
    });
    return unwrapMcpPayload(stdout);
  };
}

function parseProjectLine(line) {
  if (!line.startsWith("  ")) return null;
  const trimmed = line.trim();
  const firstSpace = trimmed.indexOf(" ");
  const lastSpace = trimmed.lastIndexOf(" ");
  if (firstSpace < 0 || lastSpace <= firstSpace) return null;
  const name = trimmed.slice(0, firstSpace).trim();
  const rootPath = trimmed.slice(firstSpace + 1, lastSpace).trim();
  const branch = trimmed.slice(lastSpace + 1).trim();
  return name && rootPath ? { name, rootPath, branch } : null;
}

export function parseProjectsList(text) {
  return String(text ?? "")
    .split(/\r?\n/)
    .map(parseProjectLine)
    .filter(Boolean);
}

export function matchProjectForRepo(projects, repoRoot) {
  const realTarget = normalizePathForCompare(tryRealpath(repoRoot));
  const byReal = projects.find((proj) => normalizePathForCompare(tryRealpath(proj.rootPath)) === realTarget);
  if (byReal) return byReal;

  const rawTarget = normalizePathForCompare(repoRoot);
  return projects.find((proj) => normalizePathForCompare(proj.rootPath) === rawTarget) ?? null;
}

function queryRows(runTool, project, cypher, maxRows = 50) {
  const res = runTool("query_graph", { project, query: cypher, max_rows: maxRows, format: "json" });
  const rows = Array.isArray(res.parsed?.rows) ? res.parsed.rows : [];
  const columns = Array.isArray(res.parsed?.columns) ? res.parsed.columns : [];
  return { columns, rows, total: res.parsed?.total ?? rows.length, truncated: Boolean(res.parsed?.truncated) };
}

function probeArchitectureSummary(runTool, project) {
  const res = runTool("get_architecture", {
    project,
    aspects: ["boundaries", "cycles", "routes"],
    format: "json",
  });
  const data = res.parsed || {};
  const cycles = Array.isArray(data.cycles) ? data.cycles.slice(0, 10) : [];
  const routes = Array.isArray(data.routes?.rows) ? data.routes.rows.slice(0, 25) : [];
  const rawBoundaries = Array.isArray(data.boundaries?.rows) ? data.boundaries.rows.slice(0, 20) : [];
  return {
    total_nodes: toFiniteNumber(data.total_nodes),
    total_edges: toFiniteNumber(data.total_edges),
    cycles_total: toFiniteNumber(data.cycles_total, cycles.length),
    cycles: cycles.map((c) => ({ size: toFiniteNumber(c.size), members: Array.isArray(c.members) ? c.members : [] })),
    routes: routes.map(([method, routePath, handler]) => ({ method, path: routePath, handler })),
    heuristic_boundaries: rawBoundaries.map(([from, to, calls]) => ({ from, to, calls: toFiniteNumber(calls) })),
  };
}

function collectImportInversions(rows) {
  const results = [];
  const seen = new Set();
  for (const [src, dst, localName] of rows) {
    const pair = forbiddenLayerPair(src, dst);
    const key = `${src}|${dst}|${localName || ""}`;
    if (!pair || seen.has(key)) continue;
    seen.add(key);
    results.push({ pair, from: src, to: dst, symbol: localName || "" });
  }
  return results.slice(0, 25);
}

function collectCallInversions(rows) {
  const results = [];
  for (const [srcFile, srcName, dstFile, dstName, conf, strategy] of rows) {
    const confidence = toFiniteNumber(conf);
    const pair = confidence >= 0.75 ? forbiddenLayerPair(srcFile, dstFile) : null;
    if (!pair) continue;
    results.push({
      pair,
      from: `${srcFile}:${srcName}`,
      to: `${dstFile}:${dstName}`,
      confidence,
      strategy: String(strategy || ""),
    });
  }
  return results.slice(0, 25);
}

function probeLayerInversions(runTool, project) {
  const importRes = queryRows(
    runTool,
    project,
    "MATCH (a)-[r:IMPORTS]->(b) WHERE a.file_path IS NOT NULL AND b.file_path IS NOT NULL AND a.file_path <> b.file_path RETURN a.file_path, b.file_path, r.local_name LIMIT 200",
    200,
  );
  const callRes = queryRows(
    runTool,
    project,
    "MATCH (a)-[r:CALLS]->(b) WHERE a.file_path IS NOT NULL AND b.file_path IS NOT NULL AND a.is_test = false AND r.strategy <> 'unique_name' RETURN a.file_path, a.name, b.file_path, b.name, r.confidence, r.strategy LIMIT 200",
    200,
  );
  return {
    proven_import_inversions: collectImportInversions(importRes.rows),
    high_conf_call_inversions: collectCallInversions(callRes.rows),
  };
}

function isConfigOrEntryPath(filePath) {
  if (!isNonEmptyString(filePath)) return false;
  return CONFIG_ENTRY_PATH_RE.test(filePath.replace(/\\/g, "/"));
}

function collectScatteredEnvFiles(entries) {
  const files = new Set();
  for (const entry of entries) {
    if (isNonEmptyString(entry.file) && !isConfigOrEntryPath(entry.file)) {
      files.add(entry.file);
    }
  }
  return [...files].sort();
}

function partitionEnvRows(rows) {
  const secretEnv = [];
  const configEnv = [];
  for (const [filePath, fnName, envKey] of rows) {
    if (isTestFilePath(filePath)) continue;
    const entry = { file: filePath || "", symbol: fnName || "", env_key: String(envKey || "") };
    if (SECRET_ENV_RE.test(entry.env_key)) secretEnv.push(entry);
    else configEnv.push(entry);
  }
  const scattered = collectScatteredEnvFiles([...secretEnv, ...configEnv]);
  return {
    secret_env_access: secretEnv.slice(0, 25),
    config_env_access: configEnv.slice(0, 25),
    scattered_env_files: scattered.slice(0, 25),
  };
}

function toSpawnRecord(row) {
  const [, filePath, fnName, targetName, program, , api] = row;
  return {
    file: String(filePath ?? ""),
    symbol: String(fnName ?? ""),
    program: String(program || targetName || ""),
    api: String(api ?? ""),
  };
}

function toHttpRecord(row) {
  const [, filePath, fnName, targetName, , urlPath] = row;
  return {
    file: String(filePath ?? ""),
    symbol: String(fnName ?? ""),
    url_path: String(urlPath || targetName || ""),
  };
}

function partitionEgressRows(rows) {
  const prodSpawns = rows.filter((r) => r[0] === "SPAWNS").map(toSpawnRecord);
  const prodHttp = rows.filter((r) => r[0] === "HTTP_CALLS").map(toHttpRecord);
  return { prod_spawns: prodSpawns.slice(0, 25), prod_http_calls: prodHttp.slice(0, 25) };
}

function probeTrustAndEgress(runTool, project) {
  const envRes = queryRows(
    runTool,
    project,
    "MATCH (a)-[r:CONFIGURES]->(e:EnvVar) WHERE a.is_test = false RETURN a.file_path, a.name, e.env_key ORDER BY a.file_path, e.env_key LIMIT 200",
    200,
  );
  const egressRes = queryRows(
    runTool,
    project,
    "MATCH (a)-[r:SPAWNS|HTTP_CALLS]->(b) WHERE a.is_test = false RETURN type(r), a.file_path, a.name, b.name, r.program, r.url_path, r.api LIMIT 50",
    50,
  );
  return { ...partitionEnvRows(envRes.rows), ...partitionEgressRows(egressRes.rows) };
}

function extractLoopFlags(alloc, linear, unguarded) {
  const flags = [];
  if (isPositiveFlag(alloc)) flags.push("alloc_in_loop");
  if (isPositiveFlag(linear)) flags.push("linear_scan_in_loop");
  if (isPositiveFlag(unguarded)) flags.push("unguarded_recursion");
  return flags;
}

function probeHotLoops(runTool, project) {
  const res = queryRows(
    runTool,
    project,
    "MATCH (f) WHERE (f:Function OR f:Method) AND f.is_test = false AND (f.alloc_in_loop > 0 OR f.linear_scan_in_loop > 0 OR f.unguarded_recursion = true) RETURN f.qualified_name, f.file_path, f.start_line, f.alloc_in_loop, f.linear_scan_in_loop, f.unguarded_recursion, f.loop_depth LIMIT 25",
    25,
  );
  const items = [];
  for (const [qn, filePath, startLine, alloc, linear, unguarded, depth] of res.rows) {
    const flags = extractLoopFlags(alloc, linear, unguarded);
    if (flags.length === 0) continue;
    items.push({
      symbol: qn || "",
      file: filePath || "",
      line: toFiniteNumber(startLine),
      flags,
      loop_depth: toFiniteNumber(depth),
    });
  }
  return items;
}

function formatLabelString(labels) {
  return Array.isArray(labels) ? labels.join(",") : String(labels ?? "");
}

function toAdrRecord(row) {
  return { name: String(row[1] ?? ""), file: String(row[2] ?? ""), status: String(row[3] ?? "") };
}

function toDiagramRecord(row) {
  return { name: String(row[1] ?? ""), file: String(row[2] ?? ""), kind: String(row[4] ?? "") };
}

function classifyDocNodes(rows) {
  const adrs = [];
  const diagrams = [];
  for (const row of rows) {
    const labelStr = formatLabelString(row[0]);
    if (labelStr.includes("ADR")) adrs.push(toAdrRecord(row));
    else if (labelStr.includes("Diagram")) diagrams.push(toDiagramRecord(row));
  }
  return { adrs, diagrams };
}

function probeDocsAndDiagrams(runTool, project) {
  const docRes = queryRows(
    runTool,
    project,
    "MATCH (d) WHERE d:ADR OR d:Diagram RETURN labels(d), d.name, d.file_path, d.status, d.diagram_kind LIMIT 50",
    50,
  );
  const arrowRes = queryRows(
    runTool,
    project,
    "MATCH (a)-[r:DIAGRAM_ARROW]->(b) RETURN a.file_path, a.name, r.label, b.name LIMIT 40",
    40,
  );
  const { adrs, diagrams } = classifyDocNodes(docRes.rows);
  return {
    adr_count: adrs.length,
    adrs: adrs.slice(0, 20),
    diagram_count: diagrams.length,
    diagrams: diagrams.slice(0, 10),
    diagram_arrow_count: arrowRes.rows.length,
  };
}

function isSignificantCoChange(coCount, coupling) {
  return coCount >= 5 && coupling >= 0.6;
}

function isCrossLayerPair(fileA, fileB) {
  const layerA = classifyLayer(fileA);
  const layerB = classifyLayer(fileB);
  return Boolean(layerA && layerB && layerA !== layerB);
}

function collectHighCoChanges(rows) {
  const results = [];
  const seenPairs = new Set();
  for (const [fileA, fileB, count, score] of rows) {
    if (!isDistinctNonEmptyPair(fileA, fileB)) continue;
    const [first, second] = fileA < fileB ? [fileA, fileB] : [fileB, fileA];
    const key = `${first}|${second}`;
    const coCount = toFiniteNumber(count);
    const coupling = toFiniteNumber(score);
    if (seenPairs.has(key)) continue;
    if (!isSignificantCoChange(coCount, coupling)) continue;
    seenPairs.add(key);
    results.push({
      file_a: first,
      file_b: second,
      co_changes: coCount,
      coupling_score: coupling,
      cross_layer: isCrossLayerPair(first, second),
    });
  }
  return results.slice(0, 15);
}

function isValidProdClonePair(fileA, fileB, score) {
  if (!isDistinctNonEmptyPair(fileA, fileB) || score < 0.85) return false;
  return !isTestFilePath(fileA) && !isTestFilePath(fileB);
}

function collectCrossFileClones(rows) {
  const results = [];
  const seen = new Set();
  for (const [fileA, nameA, fileB, nameB, jaccard] of rows) {
    const score = toFiniteNumber(jaccard);
    if (!isValidProdClonePair(fileA, fileB, score)) continue;
    const left = `${fileA}:${nameA}`;
    const right = `${fileB}:${nameB}`;
    const [first, second] = left < right ? [left, right] : [right, left];
    const key = `${first}|${second}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({ a: first, b: second, jaccard: score });
  }
  return results.slice(0, 15);
}

function probeCouplingAndClones(runTool, project) {
  const coRes = queryRows(
    runTool,
    project,
    "MATCH (a)-[r:FILE_CHANGES_WITH]->(b) RETURN a.file_path, b.file_path, r.co_changes, r.coupling_score ORDER BY r.co_changes DESC LIMIT 60",
    60,
  );
  const cloneRes = queryRows(
    runTool,
    project,
    "MATCH (a)-[r:SIMILAR_TO]->(b) WHERE a.file_path IS NOT NULL AND b.file_path IS NOT NULL AND a.file_path <> b.file_path AND a.is_test = false AND b.is_test = false RETURN a.file_path, a.name, b.file_path, b.name, r.jaccard ORDER BY r.jaccard DESC LIMIT 80",
    80,
  );
  return {
    high_co_changes: collectHighCoChanges(coRes.rows),
    cross_file_clones: collectCrossFileClones(cloneRes.rows),
  };
}

function modulePrefixOf(member) {
  const str = String(member || "");
  const dot = str.lastIndexOf(".");
  return dot > 0 ? str.slice(0, dot) : str;
}

function isCrossModuleCycle(members) {
  const modules = new Set(members.map(modulePrefixOf).filter(Boolean));
  return modules.size >= 2;
}

function buildBoundaryFindings(probes) {
  const imports = probes.layer_inversions.proven_import_inversions.map((inv) => ({
    id: `layer_import::${inv.pair}::${inv.from}::${inv.to}`,
    dimension: "ontology_perspectives",
    pattern: "hexagonal_import_inversion",
    severity: "P0",
    evidence: `${inv.from} -> ${inv.to}`,
  }));
  const calls = probes.layer_inversions.high_conf_call_inversions.map((inv) => ({
    id: `layer_call::${inv.pair}::${inv.from}::${inv.to}`,
    dimension: "ontology_perspectives",
    pattern: "hexagonal_call_inversion",
    severity: "P1",
    evidence: `${inv.from} -> ${inv.to} (${inv.strategy}, conf=${inv.confidence})`,
  }));
  const cycles = probes.architecture.cycles
    .filter((cyc) => isCrossModuleCycle(cyc.members))
    .map((cyc) => ({
      id: `cycle::${[...cyc.members].sort().join(",")}`,
      dimension: "ontology_perspectives",
      pattern: "dependency_cycle",
      severity: "P1",
      evidence: `cycle(${cyc.size}): ${cyc.members.slice(0, 3).join(" <-> ")}`,
    }));
  return [...imports, ...calls, ...cycles];
}

function buildRuntimeAndTrustFindings(probes) {
  const loops = probes.hot_loops.map((loop) => ({
    id: `hot_loop::${loop.file}::${loop.symbol}::${loop.flags.join("+")}`,
    dimension: "resource_economics",
    pattern: "hot_loop_hazard",
    severity: "P1",
    evidence: `${loop.file}:${loop.line} (${loop.flags.join(", ")})`,
  }));
  const domainSecrets = probes.trust_egress.secret_env_access
    .filter((sec) => classifyLayer(sec.file) === "domain")
    .map((sec) => ({
      id: `domain_secret_env::${sec.file}::${sec.env_key}`,
      dimension: "trust_authority",
      pattern: "secrets_out_of_channel",
      severity: "P0",
      evidence: `${sec.file}:${sec.symbol} reads ${sec.env_key}`,
    }));
  return [...loops, ...domainSecrets];
}

function buildGeneralizationAndCouplingFindings(probes) {
  const clones = probes.coupling_clones.cross_file_clones.map((clone) => ({
    id: `cross_file_clone::${clone.a}::${clone.b}`,
    dimension: "contract_evolution",
    pattern: "cross_file_clone",
    severity: "P2",
    evidence: `${clone.a} ~= ${clone.b} (jaccard=${clone.jaccard})`,
  }));
  const crossLayerCoChanges = probes.coupling_clones.high_co_changes
    .filter((pair) => pair.cross_layer)
    .map((pair) => ({
      id: `cross_layer_co_change::${pair.file_a}::${pair.file_b}`,
      dimension: "contract_evolution",
      pattern: "cross_layer_co_change",
      severity: "P2",
      evidence: `${pair.file_a} <-> ${pair.file_b} (${pair.co_changes} co-changes, score=${pair.coupling_score})`,
    }));
  const scatteredFiles = probes.trust_egress.scattered_env_files ?? [];
  const scatteredEnv =
    scatteredFiles.length >= SCATTERED_ENV_MIN_FILES
      ? scatteredFiles.map((file) => ({
          id: `scattered_env_access::${file}`,
          dimension: "contract_evolution",
          pattern: "scattered_env_access",
          severity: "P1",
          evidence: `${file} reads env outside config/cli entrypoints (${scatteredFiles.length} prod files total)`,
        }))
      : [];
  return [...clones, ...crossLayerCoChanges, ...scatteredEnv];
}

function buildFindingFingerprints(probes) {
  return [
    ...buildBoundaryFindings(probes),
    ...buildRuntimeAndTrustFindings(probes),
    ...buildGeneralizationAndCouplingFindings(probes),
  ];
}

export function evaluateRatchet(findings, baselineIds) {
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
    throw new Error(`Invalid ratchet file format in ${ratchetPath} (expected schema "${RATCHET_SCHEMA}")`);
  }
  return raw.tolerated_ids.filter(isNonEmptyString);
}

function writeRatchetFile(repoRoot, ratchetPath, project, findings) {
  if (!isSafeRepoWriteTarget(repoRoot, ratchetPath)) {
    throw new Error(`Refusing to write ratchet outside repository or through symlink: ${ratchetPath}`);
  }
  fs.mkdirSync(path.dirname(ratchetPath), { recursive: true });
  const payload = {
    schema: RATCHET_SCHEMA,
    project,
    updated_at: new Date().toISOString(),
    tolerated_ids: [...new Set(findings.map((f) => f.id))].sort(),
  };
  fs.writeFileSync(ratchetPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  return ratchetPath;
}

function resolveRunnerAndProject(options, absRoot) {
  let activeRunner = options.runner ?? null;
  if (!activeRunner) {
    const cbmBin = discoverCbmBinary();
    if (!cbmBin) {
      return { error: "codebase-memory-mcp binary not found on PATH or ~/.local/bin" };
    }
    activeRunner = createCbmCliRunner(cbmBin);
  }
  if (options.projectOverride) {
    return { runner: activeRunner, project: options.projectOverride };
  }
  const listRes = activeRunner("list_projects", { format: "json" });
  const projects = parseProjectsList(listRes.text);
  const matched = matchProjectForRepo(projects, absRoot);
  if (!matched) {
    return { error: `Repository ${absRoot} is not indexed in codebase-memory-mcp (found ${projects.length} projects)` };
  }
  return { runner: activeRunner, project: matched.name };
}

export function runGraphProbes(options) {
  const absRoot = tryRealpath(options.repoRoot);
  const resolved = resolveRunnerAndProject(options, absRoot);
  if (resolved.error) {
    return { status: "unavailable", reason: resolved.error };
  }

  const { runner: activeRunner, project } = resolved;
  const probes = {
    architecture: probeArchitectureSummary(activeRunner, project),
    layer_inversions: probeLayerInversions(activeRunner, project),
    trust_egress: probeTrustAndEgress(activeRunner, project),
    hot_loops: probeHotLoops(activeRunner, project),
    docs_diagrams: probeDocsAndDiagrams(activeRunner, project),
    coupling_clones: probeCouplingAndClones(activeRunner, project),
  };

  const findings = buildFindingFingerprints(probes);
  const ratchetPath = options.ratchetPath
    ? path.resolve(absRoot, options.ratchetPath)
    : path.join(absRoot, DEFAULT_RATCHET_REL);

  const ratchetWritten = options.writeRatchet ? writeRatchetFile(absRoot, ratchetPath, project, findings) : null;
  const baselineIds = options.writeRatchet ? findings.map((f) => f.id) : loadBaselineIds(ratchetPath);
  const ratchet = evaluateRatchet(findings, baselineIds);

  return {
    status: "ok",
    schema: "repo-analyze.graph-probes/v1",
    project,
    repo_root: absRoot,
    confidence: "proven_graph",
    probes,
    ratchet,
    ratchet_file: ratchetWritten || (baselineIds ? ratchetPath : null),
  };
}

export function formatProbesSummary(result) {
  if (result.status !== "ok") return `UNAVAILABLE (${result.reason})`;
  const { architecture, layer_inversions, trust_egress, hot_loops, docs_diagrams, coupling_clones } = result.probes;
  const { ratchet } = result;
  const crossLayerCount = coupling_clones.high_co_changes.filter((p) => p.cross_layer).length;
  const scatteredCount = (trust_egress.scattered_env_files ?? []).length;
  const lines = [
    `GRAPH PROBES OK: ${result.project} (${architecture.total_nodes} nodes, ${architecture.total_edges} edges)`,
    `  Boundaries (proven IMPORTS): ${layer_inversions.proven_import_inversions.length} inversions | high-conf CALLS: ${layer_inversions.high_conf_call_inversions.length} | cycles: ${architecture.cycles_total}`,
    `  Trust/Egress: ${trust_egress.secret_env_access.length} secret env, ${trust_egress.prod_spawns.length} prod spawns, ${trust_egress.prod_http_calls.length} HTTP calls`,
    `  Hot loops: ${hot_loops.length} | ADRs: ${docs_diagrams.adr_count} | Diagrams: ${docs_diagrams.diagram_count} (${docs_diagrams.diagram_arrow_count} arrows)`,
    `  Generalization/Coupling: ${coupling_clones.cross_file_clones.length} prod clones, ${crossLayerCount} cross-layer co-changes, ${scatteredCount} scattered env files`,
    `  Ratchet (${ratchet.mode}): ${ratchet.new_count} new, ${ratchet.tolerated_count} tolerated, ${ratchet.closed_count} closed`,
  ];
  for (const f of ratchet.new_findings.slice(0, 10)) {
    lines.push(`    [${f.severity}][${f.ratchet_status}] ${f.pattern}: ${f.evidence}`);
  }
  return lines.join("\n");
}

function parseCliArgs(argv) {
  const opts = {
    help: false,
    jsonOut: false,
    writeRatchet: false,
    failOnNew: false,
    requireGraph: false,
    projectOverride: null,
    ratchetPath: null,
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
  if (!opts.repoRoot) return "Error: repository root not provided";
  if (!fs.existsSync(opts.repoRoot)) return `Error: repository root not found: ${opts.repoRoot}`;
  return null;
}

function computeCliExitCode(result, opts) {
  if (result.status !== "ok") return opts.requireGraph ? 1 : 0;
  if (opts.failOnNew && result.ratchet.new_count > 0) return 1;
  return 0;
}

function runCli() {
  process.stdout.on("error", (err) => {
    if (err.code === "EPIPE") process.exit(0);
    throw err;
  });

  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.error(
      "Usage: node graph-probes.mjs <repo-root> [--project <name>] [--ratchet <path>] [--write-ratchet] [--fail-on-new] [--require-graph] [--json]",
    );
    process.exit(0);
  }
  const targetError = validateCliTarget(opts);
  if (targetError) {
    console.error(targetError);
    process.exit(2);
  }

  let result;
  try {
    result = runGraphProbes(opts);
  } catch (err) {
    console.error(`Error running graph probes: ${err.message}`);
    process.exit(1);
  }

  console.log(opts.jsonOut ? JSON.stringify(result) : formatProbesSummary(result));
  process.exit(computeCliExitCode(result, opts));
}

const isDirectEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectEntry) {
  runCli();
}
