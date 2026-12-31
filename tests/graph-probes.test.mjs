import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  discoverCbmBinary,
  evaluateRatchet,
  formatProbesSummary,
  matchProjectForRepo,
  parseProjectsList,
  runGraphProbes,
} from "../skills/repo-analyze/scripts/graph-probes.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(ROOT, "skills", "repo-analyze", "scripts", "graph-probes.mjs");

function buildQueryFixtureTable(overrides) {
  return [
    [
      ":IMPORTS",
      {
        columns: ["a.file_path", "b.file_path", "r.local_name"],
        rows: overrides.imports ?? [
          ["crates/domain/order.rs", "crates/adapters/pg.rs", "PgPool"],
          ["crates/adapters/http.rs", "crates/domain/order.rs", "Order"],
          ["tests/domain/order_test.rs", "crates/adapters/pg.rs", "PgPool"],
        ],
      },
    ],
    [
      ":CALLS",
      {
        columns: ["a.file_path", "a.name", "b.file_path", "b.name", "r.confidence", "r.strategy"],
        rows: overrides.calls ?? [
          ["crates/domain/order.rs", "save", "crates/adapters/pg.rs", "as_bytes", "0.38", "unique_name"],
          ["crates/domain/order.rs", "emit", "crates/adapters/mq.rs", "publish", "0.92", "direct"],
        ],
      },
    ],
    [
      ":CONFIGURES",
      {
        columns: ["a.file_path", "a.name", "e.env_key"],
        rows: overrides.env ?? [
          ["crates/adapters/http.rs", "init", "API_TOKEN"],
          ["crates/domain/auth.rs", "sign", "SIGNING_SECRET"],
          ["tests/domain/auth_test.rs", "mock", "TEST_SECRET"],
          ["crates/bin/main.rs", "boot", "APP_PORT"],
        ],
      },
    ],
    [
      "SPAWNS|HTTP_CALLS",
      {
        columns: ["type(r)", "a.file_path", "a.name", "b.name", "r.program", "r.url_path", "r.api"],
        rows: [
          ["SPAWNS", "crates/adapters/git.rs", "run_git", "git", "git", "", "Command::new"],
          ["HTTP_CALLS", "crates/adapters/client.rs", "fetch", "ext", "", "/v1/items", "reqwest"],
        ],
      },
    ],
    [
      "alloc_in_loop",
      {
        columns: [
          "f.qualified_name",
          "f.file_path",
          "f.start_line",
          "f.alloc_in_loop",
          "f.linear_scan_in_loop",
          "f.unguarded_recursion",
          "f.loop_depth",
        ],
        rows: [
          ["demo.load", "crates/adapters/git.rs", "388", "0", "0", "true", "0"],
          ["demo.scan", "crates/app/index.rs", "42", "4", "2", "false", "2"],
        ],
      },
    ],
    [
      "d:ADR",
      {
        columns: ["labels(d)", "d.name", "d.file_path", "d.status", "d.diagram_kind"],
        rows: [
          [["ADR"], "ADR-01", "docs/adr/ADR-01.md", "accepted", ""],
          [["Diagram"], "mermaid", "README.md", "", "flowchart"],
        ],
      },
    ],
    [":DIAGRAM_ARROW", { columns: ["a", "b", "c", "d"], rows: [["README.md", "API", "calls", "Domain"]] }],
    [
      ":FILE_CHANGES_WITH",
      {
        columns: ["a.file_path", "b.file_path", "r.co_changes", "r.coupling_score"],
        rows: [
          ["crates/domain/order.rs", "crates/adapters/http.rs", "12", "0.85"],
          ["crates/adapters/http.rs", "crates/domain/order.rs", "12", "0.85"],
          ["crates/domain/order.rs", "Cargo.toml", "10", "0.80"],
          ["crates/domain/order.rs", "crates/domain/types.rs", "3", "0.95"],
        ],
      },
    ],
    [
      ":SIMILAR_TO",
      {
        columns: ["a.file_path", "a.name", "b.file_path", "b.name", "r.jaccard"],
        rows: overrides.clones ?? [
          ["crates/a.rs", "foo", "crates/b.rs", "foo_copy", "0.91"],
          ["crates/a.rs", "bar", "crates/c.rs", "baz", "0.40"],
        ],
      },
    ],
  ];
}

function buildArchFixture(overrides) {
  return {
    project: "demo-proj",
    total_nodes: 420,
    total_edges: 1300,
    cycles_total: 2,
    cycles: [
      { size: 2, members: ["pkg.mod_a.fn_a", "pkg.mod_b.fn_b"] },
      { size: 2, members: ["pkg.parser.parse_expr", "pkg.parser.parse_term"] },
    ],
    routes: { cols: ["method", "path", "handler"], rows: [["POST", "/v1/orders", "create_order"]] },
    boundaries: { cols: ["from", "to", "calls"], rows: [["domain", "adapters", 26]] },
    ...overrides.architecture,
  };
}

function createStubRunner(repoRoot, overrides = {}) {
  const fixtures = buildQueryFixtureTable(overrides);
  return function stubRunner(toolName, args) {
    if (toolName === "list_projects") {
      return { parsed: null, text: `projects: 1  (cols: name root_path branch)\n  demo-proj ${repoRoot} main\n` };
    }
    if (toolName === "get_architecture") {
      return { parsed: buildArchFixture(overrides), text: "" };
    }
    const q = args.query || "";
    const match = fixtures.find(([needle]) => q.includes(needle));
    if (match) return { parsed: match[1], text: "" };
    throw new Error(`Unexpected tool/query: ${toolName} ${q}`);
  };
}

test("parseProjectsList and matchProjectForRepo handle spaces and resolve realpaths", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "graph-probes-proj-"));
  const spacedDir = path.join(tmp, "my repo");
  fs.mkdirSync(spacedDir, { recursive: true });
  try {
    const listText = [
      "projects: 2  (cols: name root_path branch)",
      `  proj-a ${spacedDir} main`,
      "  proj-b /var/empty dev",
    ].join("\n");
    const parsed = parseProjectsList(listText);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].name, "proj-a");
    assert.equal(parsed[0].rootPath, spacedDir);
    assert.equal(matchProjectForRepo(parsed, spacedDir)?.name, "proj-a");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runGraphProbes filters low-confidence CALLS, parses string numerics, and enforces ratchet", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graph-probes-run-"));
  try {
    const res = runGraphProbes({ repoRoot: dir, runner: createStubRunner(dir) });
    assert.equal(res.status, "ok");
    assert.equal(res.project, "demo-proj");
    assert.equal(res.probes.layer_inversions.proven_import_inversions.length, 1);
    assert.equal(res.probes.layer_inversions.high_conf_call_inversions.length, 1);
    assert.equal(res.probes.trust_egress.secret_env_access.length, 2);
    assert.equal(res.probes.trust_egress.config_env_access.length, 1);
    assert.equal(res.probes.hot_loops.length, 2);
    assert.deepEqual(res.probes.hot_loops[0].flags, ["unguarded_recursion"]);
    assert.deepEqual(res.probes.hot_loops[1].flags, ["alloc_in_loop", "linear_scan_in_loop"]);
    assert.equal(res.probes.coupling_clones.high_co_changes.length, 2);
    assert.equal(res.probes.coupling_clones.high_co_changes[0].cross_layer, true);
    assert.equal(res.probes.coupling_clones.high_co_changes[1].cross_layer, false);
    assert.equal(res.probes.coupling_clones.cross_file_clones.length, 1);
    assert.equal(res.probes.trust_egress.scattered_env_files.length, 2);
    assert.equal(res.ratchet.mode, "none");
    assert.equal(res.ratchet.new_count, 8);
    const summaryText = formatProbesSummary(res);
    assert.match(summaryText, /GRAPH PROBES OK: demo-proj/);
    assert.match(
      summaryText,
      /Generalization\/Coupling: 1 prod clones, 1 cross-layer co-changes, 2 scattered env files/,
    );

    const written = runGraphProbes({ repoRoot: dir, runner: createStubRunner(dir), writeRatchet: true });
    assert.equal(written.ratchet.mode, "enforced");
    assert.equal(written.ratchet.new_count, 0);
    assert.equal(written.ratchet.tolerated_count, 8);

    const drifted = runGraphProbes({
      repoRoot: dir,
      runner: createStubRunner(dir, {
        imports: [
          ["crates/domain/order.rs", "crates/adapters/pg.rs", "PgPool"],
          ["crates/domain/billing.rs", "crates/adapters/stripe.rs", "Client"],
        ],
      }),
    });
    assert.equal(drifted.ratchet.mode, "enforced");
    assert.equal(drifted.ratchet.new_count, 1);
    assert.equal(drifted.ratchet.tolerated_count, 8);
    assert.equal(drifted.ratchet.new_findings[0].pattern, "hexagonal_import_inversion");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("runGraphProbes surfaces scattered env threshold, deduped prod clones, and excludes test/config noise", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graph-probes-gen-"));
  try {
    const res = runGraphProbes({
      repoRoot: dir,
      runner: createStubRunner(dir, {
        env: [
          ["src/config.mjs", "load", "APP_PORT"],
          ["src/index.mjs", "boot", "NODE_ENV"],
          ["src/cli/entry.mjs", "main", "LOG_LEVEL"],
          ["tests/env.test.mjs", "setup", "TEST_FLAG"],
          ["src/workers/alpha/index.mjs", "run", "RETRY_LIMIT"],
          ["src/workers/beta.mjs", "run", "TIMEOUT_MS"],
          ["src/parsers/gamma.mjs", "parse", "MAX_ITEMS"],
        ],
        clones: [
          ["src/drivers/portal_a.mjs", "fetchAll", "src/drivers/portal_b.mjs", "fetchAll", "0.94"],
          ["src/drivers/portal_b.mjs", "fetchAll", "src/drivers/portal_a.mjs", "fetchAll", "0.94"],
          ["tests/fixture_a.test.mjs", "build", "tests/fixture_b.test.mjs", "build", "0.99"],
        ],
      }),
    });
    assert.deepEqual(res.probes.trust_egress.scattered_env_files, [
      "src/parsers/gamma.mjs",
      "src/workers/alpha/index.mjs",
      "src/workers/beta.mjs",
    ]);
    assert.equal(res.probes.coupling_clones.cross_file_clones.length, 1);
    assert.equal(res.probes.coupling_clones.cross_file_clones[0].a, "src/drivers/portal_a.mjs:fetchAll");

    const patterns = res.ratchet.new_findings.map((f) => f.pattern);
    assert.equal(patterns.filter((p) => p === "scattered_env_access").length, 3);
    assert.equal(patterns.filter((p) => p === "cross_file_clone").length, 1);
    assert.equal(patterns.filter((p) => p === "cross_layer_co_change").length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("evaluateRatchet reports closed findings when baseline shrinks", () => {
  const res = evaluateRatchet([{ id: "a", severity: "P1" }], ["a", "b"]);
  assert.equal(res.new_count, 0);
  assert.equal(res.tolerated_count, 1);
  assert.equal(res.closed_count, 1);
  assert.deepEqual(res.closed_ids, ["b"]);
});

test("writeRatchet refuses escaping paths, .GIT paths, and dangling symlinks, and accepts symlinked repoRoot", () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "graph-probes-escape-"));
  const dir = path.join(base, "real-repo");
  const linkRepo = path.join(base, "link-repo");
  fs.mkdirSync(path.join(dir, ".compound-engineering"), { recursive: true });
  fs.symlinkSync(dir, linkRepo);
  fs.symlinkSync(path.join(base, "dangling-outside.json"), path.join(dir, ".compound-engineering", "dangling.json"));
  try {
    assert.throws(
      () =>
        runGraphProbes({
          repoRoot: dir,
          ratchetPath: "../outside-ratchet.json",
          writeRatchet: true,
          runner: createStubRunner(dir),
        }),
      /Refusing to write ratchet outside repository/,
    );
    assert.throws(
      () =>
        runGraphProbes({
          repoRoot: dir,
          ratchetPath: ".GIT/arch-ratchet.json",
          writeRatchet: true,
          runner: createStubRunner(dir),
        }),
      /Refusing to write ratchet outside repository/,
    );
    assert.throws(
      () =>
        runGraphProbes({
          repoRoot: dir,
          ratchetPath: ".compound-engineering/dangling.json",
          writeRatchet: true,
          runner: createStubRunner(dir),
        }),
      /Refusing to write ratchet outside repository/,
    );
    const viaLink = runGraphProbes({
      repoRoot: linkRepo,
      writeRatchet: true,
      runner: createStubRunner(dir),
    });
    assert.equal(viaLink.status, "ok");
    assert.equal(fs.existsSync(path.join(dir, ".compound-engineering", "arch-ratchet.json")), true);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("discoverCbmBinary and CLI degrade gracefully when binary is absent", () => {
  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), "graph-probes-no-cbm-"));
  try {
    assert.equal(discoverCbmBinary({ PATH: "" }, emptyHome), null);
    const out = execFileSync(process.execPath, [SCRIPT, emptyHome, "--json"], {
      encoding: "utf8",
      env: { PATH: "", HOME: emptyHome, USERPROFILE: emptyHome },
    });
    const parsed = JSON.parse(out);
    assert.equal(parsed.status, "unavailable");
  } finally {
    fs.rmSync(emptyHome, { recursive: true, force: true });
  }
});
