import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

test("plugin.json is valid and ships zero custom agents or hooks", () => {
  const manifest = JSON.parse(stripBom(fs.readFileSync(path.join(ROOT, "plugin.json"), "utf8")));
  assert.match(manifest.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(manifest.displayName);
  assert.ok(manifest.version);
  assert.ok(manifest.logo);
  assert.equal(fs.existsSync(path.join(ROOT, manifest.logo)), true);
  assert.ok(
    !Array.isArray(manifest.suggestedPrompts) || manifest.suggestedPrompts.length <= 3,
    "plugin.json suggestedPrompts must have <= 3 items (agy plugin validate --strict)",
  );
  assert.equal(fs.existsSync(path.join(ROOT, "agents")), false, "Must ship zero custom agents (R8 4x quota guard)");
  assert.equal(fs.existsSync(path.join(ROOT, "hooks.json")), false, "Universal skills bundle ships no hooks");
  assert.equal(
    fs.existsSync(path.join(ROOT, "hooks", "hooks.json")),
    false,
    "Universal skills bundle ships no nested hooks",
  );
  assert.equal(fs.existsSync(path.join(ROOT, "rules")), false, "Universal skills bundle ships no always_on rules");
  assert.equal(
    String(manifest.$schema || "").includes("agent-plugins.org"),
    false,
    "plugin.json must not declare agent-plugins.org $schema (breaks disable-model-invocation in OMP >= 17.3)",
  );

  const pkg = JSON.parse(stripBom(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")));
  assert.equal(pkg.version, manifest.version, "package.json version must match plugin.json");
  assert.deepEqual(pkg.omp?.skills, ["./skills"]);
  assert.deepEqual(pkg.pi?.skills, ["./skills"]);

  const marketplace = JSON.parse(stripBom(fs.readFileSync(path.join(ROOT, ".omp-plugin", "marketplace.json"), "utf8")));
  assert.equal(marketplace.plugins?.[0]?.name, manifest.name);
  assert.equal(marketplace.plugins?.[0]?.version, manifest.version);
  assert.equal(marketplace.plugins?.[0]?.source, "./");

  const biome = JSON.parse(stripBom(fs.readFileSync(path.join(ROOT, "biome.json"), "utf8")));
  assert.ok(Array.isArray(biome.files?.includes));
  assert.equal(
    biome.files.includes.some((pattern) => pattern.endsWith(".md")),
    false,
    "Biome must not format SKILL.md or Markdown files",
  );
});

function walkMarkdownFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isSymbolicLink()) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkMarkdownFiles(full, out);
    else if (ent.isFile() && ent.name.toLowerCase().endsWith(".md")) out.push(full);
  }
  return out;
}

function stripInlineCode(line) {
  return String(line ?? "").replace(/(?<!`)(`+)(?!`)([\s\S]*?)(?<!`)\1(?!`)/g, "");
}

const EXTERNAL_TOOL_SIGNAL_RE = /\b(?:ast-grep|codebase-memory-mcp|npx\s+skills)\b/i;

function assertStrictYamlFrontmatter(frontmatter, label) {
  const lines = frontmatter.split(/\r?\n/);
  let blockIndent = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    if (blockIndent >= 0) {
      if (indent > blockIndent) continue;
      blockIndent = -1;
    }
    const kv = /^([ \t]*)([A-Za-z0-9_-]+):(?:[ \t]+(.*)|[ \t]*)$/.exec(line);
    if (!kv) continue;
    const key = kv[2];
    const rawVal = (kv[3] ?? "").trim();
    if (!rawVal) continue;
    if (/^[>|][+-]?\d*$/.test(rawVal) || /^[>|]\d+[+-]?$/.test(rawVal)) {
      blockIndent = kv[1].length;
      continue;
    }
    const isQuoted =
      (rawVal.startsWith('"') && rawVal.endsWith('"') && rawVal.length >= 2) ||
      (rawVal.startsWith("'") && rawVal.endsWith("'") && rawVal.length >= 2);
    if (isQuoted) continue;
    assert.equal(
      /:(?:\s|$)/.test(rawVal),
      false,
      `${label} frontmatter field "${key}" contains unquoted ":" followed by space/EOL (breaks strict YAML parsers such as agy 1.3.5); quote it or use ">-"`,
    );
    assert.equal(
      /\s#/.test(rawVal),
      false,
      `${label} frontmatter field "${key}" contains unquoted " #" (treated as YAML comment); quote it or use ">-"`,
    );
  }
}

test("every skill folder has valid strict-YAML SKILL.md frontmatter, <=24KB, compatibility where required, IDE fallback for subagent skills, and valid local links across all markdown files", () => {
  const skillsDir = path.join(ROOT, "skills");
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  assert.ok(entries.length >= 11);
  let totalDescriptionChars = 0;
  let manualOnlyCount = 0;

  for (const entry of entries) {
    const skillDir = path.join(skillsDir, entry.name);
    const skillMd = path.join(skillDir, "SKILL.md");
    assert.equal(fs.existsSync(skillMd), true, `Missing SKILL.md in ${entry.name}`);
    const content = stripBom(fs.readFileSync(skillMd, "utf8"));
    assert.ok(Buffer.byteLength(content, "utf8") <= 24_000, `${entry.name}/SKILL.md exceeds 24KB limit`);

    const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
    assert.ok(fmMatch, `Missing or unclosed YAML frontmatter in ${entry.name}/SKILL.md`);
    const fm = fmMatch[1];
    assertStrictYamlFrontmatter(fm, `${entry.name}/SKILL.md`);

    const nameMatch = /^name:\s*(.+)$/m.exec(fm);
    assert.ok(nameMatch, `Missing frontmatter name in ${entry.name}/SKILL.md`);
    const parsedName = nameMatch[1]
      .trim()
      .replace(/^["']|["']$/g, "")
      .trim();
    assert.equal(parsedName, entry.name, `Frontmatter name mismatch in ${entry.name}/SKILL.md`);

    const fmLines = fm.split(/\r?\n/);
    let parsedDesc = "";
    for (let i = 0; i < fmLines.length; i += 1) {
      const m = /^description:\s*(.*)$/.exec(fmLines[i]);
      if (!m) continue;
      const val = m[1].trim();
      if (/^[>|][+-]?$/.test(val)) {
        const block = [];
        for (let j = i + 1; j < fmLines.length; j += 1) {
          if (/^\s+/.test(fmLines[j]) || fmLines[j].trim() === "") block.push(fmLines[j].trim());
          else break;
        }
        parsedDesc = block.join(" ").trim();
      } else {
        parsedDesc = val.replace(/^["']|["']$/g, "").trim();
      }
      break;
    }
    assert.ok(parsedDesc.length >= 20, `Missing or empty frontmatter description in ${entry.name}/SKILL.md`);
    const isManualOnly = /^disable-model-invocation:\s*true\b/m.test(fm);
    if (isManualOnly) {
      manualOnlyCount += 1;
    } else {
      totalDescriptionChars += parsedDesc.length;
    }

    const body = content.slice(fmMatch[0].length);
    if (fs.existsSync(path.join(skillDir, "references"))) {
      // #1643 resilience: keep core workflow instructions inside SKILL.md so skills stay usable if reading external references triggers out-of-workspace prompts
      assert.ok(
        body.trim().length >= 400,
        `Skill ${entry.name} has references/ but SKILL.md body is too thin (<400 chars) to stand alone`,
      );
    }
    if (EXTERNAL_TOOL_SIGNAL_RE.test(body)) {
      const compatMatch = /^compatibility:\s*(.+)$/m.exec(fm);
      assert.ok(compatMatch?.[1]?.trim(), `Missing compatibility frontmatter in ${entry.name}/SKILL.md`);
    }
    if (/\binvoke_subagent\b/.test(body)) {
      assert.match(
        body,
        /\b(?:fallback|standalone\s+IDE|inline)\b/i,
        `Skill ${entry.name} uses invoke_subagent without documenting a standalone IDE fallback`,
      );
    }

    // Verify all local relative Markdown file links exist on disk (SKILL.md + references/*.md)
    const linkRe = /(?<!!)\[[^\]]*\]\((?!https?:\/\/|mailto:|#)([^)\s#]+)(?:#[^)\s]*)?(?:\s+"[^"]*")?\)/g;
    for (const mdFile of walkMarkdownFiles(skillDir)) {
      const mdText = stripBom(fs.readFileSync(mdFile, "utf8"));
      let inFence = false;
      let fenceChar = "";
      for (const line of mdText.split(/\r?\n/)) {
        const fenceMatch = /^(`{3,}|~{3,})/.exec(line.trim());
        if (fenceMatch) {
          if (!inFence) {
            inFence = true;
            fenceChar = fenceMatch[1][0];
          } else if (fenceMatch[1][0] === fenceChar) {
            inFence = false;
            fenceChar = "";
          }
          continue;
        }
        if (inFence) continue;
        const cleanLine = stripInlineCode(line);
        linkRe.lastIndex = 0;
        for (let m = linkRe.exec(cleanLine); m !== null; m = linkRe.exec(cleanLine)) {
          const target = path.resolve(path.dirname(mdFile), m[1]);
          assert.equal(fs.existsSync(target), true, `Broken local link "${m[1]}" in ${path.relative(ROOT, mdFile)}`);
        }
      }
    }
  }
  assert.ok(manualOnlyCount >= 4, `Expected >= 4 manual-only slash-command skills, found ${manualOnlyCount}`);
  assert.ok(
    totalDescriptionChars <= 3_000,
    `Total Turn-1 active skill description footprint (${totalDescriptionChars} chars) exceeds 3,000-char budget`,
  );

  // Verify /repo-analyze contract: manual-only, longitudinal manifest + review-dd-mm-yyyy.jsonl, 10-axis matrix + V0-V4 ladder, 4-plane graph, runtime/ddia/hardcode/sota modes, repowise routing, /ce-help routing
  const analyzeRaw = stripBom(fs.readFileSync(path.join(skillsDir, "repo-analyze", "SKILL.md"), "utf8"));
  assert.match(analyzeRaw, /^disable-model-invocation:\s*true\b/m);
  assert.match(analyzeRaw, /read-only/i);
  assert.match(analyzeRaw, /10-Axis/i);
  assert.match(analyzeRaw, /score_max:\s*30/);
  assert.match(analyzeRaw, /verification_tier/);
  assert.match(analyzeRaw, /coverage_blind_spots/);
  assert.match(analyzeRaw, /proven_graph/);
  assert.match(analyzeRaw, /boundary_contract/);
  assert.match(analyzeRaw, /fitness_check/);
  assert.match(analyzeRaw, /\/ce-help/);
  assert.match(analyzeRaw, /UNVERIFIED/);
  assert.match(analyzeRaw, /\.compound-engineering\/artifacts\/explainers/);
  assert.match(analyzeRaw, /manifest\.json/);
  assert.match(analyzeRaw, /review-dd-mm-yyyy\.jsonl/);
  assert.match(analyzeRaw, /Previous Review/i);
  assert.match(analyzeRaw, /Slice D/i);
  assert.match(analyzeRaw, /Slice E/i);
  assert.match(analyzeRaw, /Slice F/i);
  assert.match(analyzeRaw, /Slice G/i);
  assert.match(analyzeRaw, /Default = Full Audit/i);
  assert.match(analyzeRaw, /`quick`\s*\/\s*`lite`/);
  assert.match(analyzeRaw, /\/ce-debug/);
  assert.match(analyzeRaw, /ddia-systems/);
  assert.match(analyzeRaw, /process_flow/);
  assert.match(analyzeRaw, /trace_gap/);
  assert.match(analyzeRaw, /db_blind_spot/);
  assert.match(analyzeRaw, /observed_in_logs/);
  assert.match(analyzeRaw, /bottleneck/);
  assert.match(analyzeRaw, /ddia_risk/);
  assert.match(analyzeRaw, /hardcode_cap/);
  assert.match(analyzeRaw, /reference_catalog/);
  assert.match(analyzeRaw, /silent_truncation/);
  assert.match(analyzeRaw, /sota_option/);
  assert.match(analyzeRaw, /repowise/i);
  assert.equal(
    fs.existsSync(path.join(skillsDir, "repo-analyze", "references", "concurrency-fsm-graph-audit.md")),
    true,
    "repo-analyze must ship references/concurrency-fsm-graph-audit.md",
  );
  assert.equal(
    fs.existsSync(path.join(skillsDir, "repo-analyze", "references", "log-and-db-trace-forensics.md")),
    true,
    "repo-analyze must ship references/log-and-db-trace-forensics.md",
  );
  assert.equal(
    fs.existsSync(path.join(skillsDir, "repo-analyze", "references", "ddia-audit-checklist.md")),
    true,
    "repo-analyze must ship references/ddia-audit-checklist.md",
  );
  assert.equal(
    fs.existsSync(path.join(skillsDir, "repo-analyze", "references", "hardcode-and-caps-audit.md")),
    true,
    "repo-analyze must ship references/hardcode-and-caps-audit.md",
  );
  assert.equal(
    fs.existsSync(path.join(skillsDir, "repo-analyze", "references", "boundaries-verification-integrity.md")),
    true,
    "repo-analyze must ship references/boundaries-verification-integrity.md",
  );
  assert.match(analyzeRaw, /hexagonal\/onion/i);
  assert.match(analyzeRaw, /pseudo-tests/i);
  assert.match(analyzeRaw, /Data\/KG structural link health/i);

  // Verify /repo-next supports proactive auto mode, hexagonal boundaries, AST wave pre-scheduling, holdout integrity, and repowise routing
  const nextRaw = stripBom(fs.readFileSync(path.join(skillsDir, "repo-next", "SKILL.md"), "utf8"));
  assert.match(nextRaw, /^disable-model-invocation:\s*true\b/m);
  assert.match(nextRaw, /Proactive `auto` mode/);
  assert.match(nextRaw, /repowise/i);
  assert.match(nextRaw, /Hexagonal\/onion boundaries/i);
  assert.match(nextRaw, /sdd-parallel/);
  assert.match(nextRaw, /NotificationTimeoutSeconds/);
  assert.match(nextRaw, /holdout/i);
});
