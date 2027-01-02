import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  evaluateTelemetryRatchet,
  formatTelemetrySummary,
  inspectJsonlTelemetry,
  inspectSqliteTelemetry,
  runTelemetryProbes,
  scanSourceText,
} from "../skills/repo-analyze/scripts/telemetry-probes.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(ROOT, "skills", "repo-analyze", "scripts", "telemetry-probes.mjs");

test("scanSourceText detects Python, JS, Rust, Go, and Blood telemetry blind spots while skipping tests and CLI/sink files", () => {
  const pyHits = scanSourceText(
    "worker/runner.py",
    [
      "import json, sys",
      "def run(detail, payload):",
      '    sys.stderr.write("failed\\n")',
      "    try:",
      "        do_work()",
      "    except Exception:",
      "        pass",
      "    cut = json.dumps(payload)[:2048]",
      "    short = detail[:240]",
      '    sys.stderr.write("allowed")  # telemetry-probe-ignore',
    ].join("\n"),
    "python",
  );
  assert.deepEqual(
    pyHits.map((h) => h.kind),
    ["stderr_bypass", "swallowed_error", "payload_truncation", "payload_truncation"],
  );

  const bloodCoreHits = scanSourceText(
    "pkg/core/pipeline.blood",
    [
      "pub fn run(x: str) -> u32 needs { std.sys.Stdio } {",
      '    std.sys.Stdio.eprintln("raw error")',
      "    let _ = try { parse(x)? } catch { _ => () }",
      "    dbg(x)",
      "    0u32",
      "}",
    ].join("\n"),
    "blood",
  );
  assert.deepEqual(
    bloodCoreHits.map((h) => h.kind),
    ["effect_stdio_leak", "stderr_bypass", "swallowed_error", "stderr_bypass"],
  );

  // Blood test files (*_tests.blood) and CLI entrypoints skip noisy false positives
  assert.deepEqual(scanSourceText("pkg/core/pipeline_tests.blood", 'std.sys.Stdio.eprintln("test")', "blood"), []);
  assert.deepEqual(scanSourceText("pkg/cli/main.blood", 'std.sys.Stdio.eprintln("usage")', "blood"), []);

  // JS, Rust, Go checks
  assert.equal(
    scanSourceText("src/svc.mjs", "try { work(); } catch {} console.error('x'); JSON.stringify(a).slice(0, 100);", "js")
      .length,
    3,
  );
  assert.equal(scanSourceText("src/svc.rs", 'eprintln!("err"); let _ = tx.send(msg);', "rust").length, 2);
  assert.equal(scanSourceText("pkg/svc.go", "fmt.Fprintln(os.Stderr, err)\n_ = sink.Close()", "go").length, 2);
});

test("inspectJsonlTelemetry and inspectSqliteTelemetry flag heartbeat noise, null completion duration, and missing correlation IDs", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "telemetry-probes-live-"));
  try {
    const rows = [];
    for (let i = 0; i < 20; i += 1) {
      rows.push({ event: "poll_heartbeat", wave_id: "w-1" });
    }
    rows.push({ event: "batch_ingested", wave_id: "w-1", duration_ms: 1200 });
    rows.push({ event: "batch_ingested", wave_id: "w-1", duration_ms: 4800 });
    rows.push({ event: "wave_complete", duration_ms: null });

    const jsonlPath = path.join(dir, "events.jsonl");
    fs.writeFileSync(jsonlPath, `${rows.map((r) => JSON.stringify(r)).join("\n")}\n`);

    const jsonlRes = inspectJsonlTelemetry(jsonlPath);
    assert.equal(jsonlRes.status, "ok");
    assert.equal(jsonlRes.rows_analyzed, 23);
    assert.equal(jsonlRes.dominant_event.event, "poll_heartbeat");
    assert.ok(jsonlRes.dominant_event.share_pct > 80);
    assert.equal(jsonlRes.completion_null_duration, 1);
    assert.equal(jsonlRes.missing_correlation_rows, 1);
    assert.equal(jsonlRes.stage_latencies[0].stage, "batch_ingested");
    assert.equal(jsonlRes.stage_latencies[0].p95_ms, 4800);
    assert.deepEqual(jsonlRes.findings.map((f) => f.kind).sort(), [
      "heartbeat_noise_dominance",
      "missing_correlation_id",
      "missing_duration_ms",
    ]);

    let DatabaseSync = null;
    try {
      ({ DatabaseSync } = await import("node:sqlite"));
    } catch {
      DatabaseSync = null;
    }
    if (DatabaseSync) {
      const dbPath = path.join(dir, "events.sqlite");
      const db = new DatabaseSync(dbPath);
      db.exec("CREATE TABLE ocr_events (event TEXT, wave_id TEXT, duration_ms REAL)");
      const stmt = db.prepare("INSERT INTO ocr_events (event, wave_id, duration_ms) VALUES (?, ?, ?)");
      for (const r of rows) stmt.run(r.event, r.wave_id ?? null, r.duration_ms ?? null);
      db.close();

      const sqliteRes = await inspectSqliteTelemetry(dbPath);
      assert.equal(sqliteRes.status, "ok");
      assert.equal(sqliteRes.rows_analyzed, 23);
      assert.equal(sqliteRes.findings.length, 3);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("runTelemetryProbes and CLI enforce ratchet baseline, --fail-on-new, and refuse escaping ratchet paths", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "telemetry-probes-repo-"));
  try {
    fs.mkdirSync(path.join(dir, "pkg", "core"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "pkg", "core", "engine.blood"),
      ["pub fn process() needs { std.sys.Stdio } {", '    std.sys.Stdio.eprintln("oops")', "}"].join("\n"),
    );

    // 1. Write ratchet baseline
    const first = await runTelemetryProbes({ repoRoot: dir, writeRatchet: true });
    assert.equal(first.status, "ok");
    assert.equal(first.by_language.blood, 1);
    assert.equal(first.ratchet.mode, "enforced");
    assert.equal(first.ratchet.new_count, 0);
    assert.equal(first.ratchet.tolerated_count, 2);

    // 2. Clean CLI pass with --fail-on-new when no new blind spots exist
    const cleanOut = execFileSync(process.execPath, [SCRIPT, dir, "--fail-on-new", "--json"], { encoding: "utf8" });
    assert.equal(JSON.parse(cleanOut).ratchet.new_count, 0);

    // 3. Introducing a new swallowed error fails --fail-on-new with exit code 1
    fs.writeFileSync(
      path.join(dir, "pkg", "core", "engine.blood"),
      [
        "pub fn process() needs { std.sys.Stdio } {",
        '    std.sys.Stdio.eprintln("oops")',
        "    let _ = try { step()? } catch { _ => () }",
        "}",
      ].join("\n"),
    );
    assert.throws(
      () => execFileSync(process.execPath, [SCRIPT, dir, "--fail-on-new"], { stdio: "pipe" }),
      (err) => err.status === 1,
    );

    const summary = formatTelemetrySummary(await runTelemetryProbes({ repoRoot: dir }));
    assert.match(summary, /TELEMETRY PROBES OK/);
    assert.match(summary, /swallowed_error/);

    // 4. Ratchet closed tracking + safe write boundary
    const closed = evaluateTelemetryRatchet([], ["a::1", "b::2"]);
    assert.equal(closed.closed_count, 2);
    await assert.rejects(
      () => runTelemetryProbes({ repoRoot: dir, writeRatchet: true, ratchetPath: "../escape.json" }),
      /Refusing to write telemetry ratchet/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
