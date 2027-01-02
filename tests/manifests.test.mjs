import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXTERNAL_TOOL_SIGNAL_RE = /\b(?:ast-grep|codebase-memory-mcp|npx\s+skills)\b/i;
const LOCAL_MD_LINK_RE = /(?<!!)\[[^\]]*\]\((?!https?:\/\/|mailto:|#)([^)\s#]+)(?:#[^)\s]*)?(?:\s+"[^"]*")?\)/g;

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function readJson(relPath) {
  return JSON.parse(stripBom(fs.readFileSync(path.join(ROOT, relPath), "utf8")));
}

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

function advanceFence(trimmedLine, fenceChar) {
  const m = /^(`{3,}|~{3,})/.exec(trimmedLine);
  if (!m) return { toggled: false, fenceChar };
  if (!fenceChar) return { toggled: true, fenceChar: m[1][0] };
  if (m[1][0] === fenceChar) return { toggled: true, fenceChar: "" };
  return { toggled: false, fenceChar };
}

function extractLocalLinks(mdText) {
  const links = [];
  let fenceChar = "";
  for (const line of mdText.split(/\r?\n/)) {
    const state = advanceFence(line.trim(), fenceChar);
    fenceChar = state.fenceChar;
    if (state.toggled || fenceChar) continue;
    const cleanLine = stripInlineCode(line);
    LOCAL_MD_LINK_RE.lastIndex = 0;
    for (let m = LOCAL_MD_LINK_RE.exec(cleanLine); m !== null; m = LOCAL_MD_LINK_RE.exec(cleanLine)) {
      links.push(m[1]);
    }
  }
  return links;
}

function stripFencedAndInlineCode(text) {
  const out = [];
  let fenceChar = "";
  for (const line of text.split(/\r?\n/)) {
    const state = advanceFence(line.trim(), fenceChar);
    fenceChar = state.fenceChar;
    if (!state.toggled && !fenceChar) out.push(stripInlineCode(line));
  }
  return out.join("\n");
}

function isQuotedScalar(rawVal) {
  const doubleQuoted = rawVal.startsWith('"') && rawVal.endsWith('"') && rawVal.length >= 2;
  const singleQuoted = rawVal.startsWith("'") && rawVal.endsWith("'") && rawVal.length >= 2;
  return doubleQuoted || singleQuoted;
}

function isBlockScalarHeader(rawVal) {
  return /^[>|][+-]?\d*$/.test(rawVal) || /^[>|]\d+[+-]?$/.test(rawVal);
}

function assertYamlScalarSafe(key, rawVal, label) {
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

function assertStrictYamlFrontmatter(frontmatter, label) {
  let blockIndent = -1;
  for (const line of frontmatter.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    if (blockIndent >= 0 && indent > blockIndent) continue;
    blockIndent = -1;
    const kv = /^([ \t]*)([A-Za-z0-9_-]+):(?:[ \t]+(.*)|[ \t]*)$/.exec(line);
    if (!kv) continue;
    const rawVal = (kv[3] ?? "").trim();
    if (!rawVal || isQuotedScalar(rawVal)) continue;
    if (isBlockScalarHeader(rawVal)) {
      blockIndent = kv[1].length;
      continue;
    }
    assertYamlScalarSafe(kv[2], rawVal, label);
  }
}

function parseFrontmatterDescription(fm) {
  const fmLines = fm.split(/\r?\n/);
  for (let i = 0; i < fmLines.length; i += 1) {
    const m = /^description:\s*(.*)$/.exec(fmLines[i]);
    if (!m) continue;
    const val = m[1].trim();
    if (!isBlockScalarHeader(val)) return val.replace(/^["']|["']$/g, "").trim();
    const block = [];
    for (let j = i + 1; j < fmLines.length; j += 1) {
      if (/^\s+/.test(fmLines[j]) || fmLines[j].trim() === "") block.push(fmLines[j].trim());
      else break;
    }
    return block.join(" ").trim();
  }
  return "";
}

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/ /g, "-");
}

function collectHeadingSlugs(mdText) {
  const slugs = new Set();
  const counts = new Map();
  let fenceChar = "";
  for (const line of mdText.split(/\r?\n/)) {
    const state = advanceFence(line.trim(), fenceChar);
    fenceChar = state.fenceChar;
    if (state.toggled || fenceChar) continue;
    const m = /^#{1,6}\s+(.+?)\s*#*$/.exec(line);
    if (!m) continue;
    const base = slugifyHeading(m[1]);
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    slugs.add(n === 0 ? base : `${base}-${n}`);
  }
  return slugs;
}

function assertTocAnchorsResolve(refText, relFromRoot) {
  const slugs = collectHeadingSlugs(refText);
  const top = refText.split(/\r?\n/).slice(0, 35).join("\n");
  for (const m of top.matchAll(/\[[^\]]+\]\(#([^)\s]+)\)/g)) {
    assert.equal(slugs.has(m[1]), true, `Broken TOC anchor "#${m[1]}" in ${relFromRoot}`);
  }
}

function hasReferenceToc(refLines) {
  const top = refLines.slice(0, 35).join("\n");
  if (/^##\s*(?:table of contents|contents|toc)\b/im.test(top)) return true;
  return (top.match(/\[[^\]]+\]\(#/g) || []).length >= 3;
}

function assertReferencesProgressiveDisclosure(skillName, skillDir, skillLinks) {
  const refsDir = path.join(skillDir, "references");
  if (!fs.existsSync(refsDir)) return;
  const linkedTargets = new Set(skillLinks.map((l) => path.resolve(skillDir, l)));
  for (const refFile of walkMarkdownFiles(refsDir)) {
    const relFromRoot = path.relative(ROOT, refFile);
    assert.equal(
      linkedTargets.has(path.resolve(refFile)),
      true,
      `Orphan reference file ${relFromRoot} is not linked from ${skillName}/SKILL.md`,
    );
    const refText = stripBom(fs.readFileSync(refFile, "utf8"));
    const refLines = refText.split(/\r?\n/);
    if (refLines.length > 100) {
      assert.equal(
        hasReferenceToc(refLines),
        true,
        `Reference ${relFromRoot} (${refLines.length} lines > 100) must include a TOC near the top`,
      );
      assertTocAnchorsResolve(refText, relFromRoot);
    }
    const nestedLinks = extractLocalLinks(refText);
    assert.equal(
      nestedLinks.length,
      0,
      `Reference ${relFromRoot} must stay 1 level deep from SKILL.md (found nested link(s): ${nestedLinks.join(", ")})`,
    );
  }
}

function assertSkillFrontmatter(skillName, fm) {
  assertStrictYamlFrontmatter(fm, `${skillName}/SKILL.md`);
  const nameMatch = /^name:\s*(.+)$/m.exec(fm);
  assert.ok(nameMatch, `Missing frontmatter name in ${skillName}/SKILL.md`);
  const parsedName = nameMatch[1]
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim();
  assert.equal(parsedName, skillName, `Frontmatter name mismatch in ${skillName}/SKILL.md`);

  const parsedDesc = parseFrontmatterDescription(fm);
  assert.ok(parsedDesc.length >= 20, `Missing or empty frontmatter description in ${skillName}/SKILL.md`);
  assert.ok(
    parsedDesc.length <= 1_024,
    `Frontmatter description in ${skillName}/SKILL.md exceeds 1,024 chars (${parsedDesc.length})`,
  );
  assert.equal(
    /[<>]/.test(parsedDesc),
    false,
    `Frontmatter description in ${skillName}/SKILL.md contains "<" or ">" (escaped as HTML entities in Claude Code)`,
  );
  assert.match(fm, /^license:\s*\S+/m, `Missing frontmatter license in ${skillName}/SKILL.md`);
  return { parsedDesc, isManualOnly: /^disable-model-invocation:\s*true\b/m.test(fm) };
}

function assertSkillLinks(skillName, skillDir, content) {
  const skillLinks = extractLocalLinks(content);
  for (const relLink of skillLinks) {
    assert.equal(
      relLink.startsWith("../") || relLink.includes("/../"),
      false,
      `Cross-skill relative link "${relLink}" in ${skillName}/SKILL.md breaks standalone and OMP skill:// resolution`,
    );
    const target = path.resolve(skillDir, relLink);
    assert.equal(fs.existsSync(target), true, `Broken local link "${relLink}" in ${skillName}/SKILL.md`);
  }
  assertReferencesProgressiveDisclosure(skillName, skillDir, skillLinks);
}

function assertSkillBody(ctx) {
  const { skillName, skillDir, fm, body, isManualOnly } = ctx;
  const trimmedBody = body.trim();
  const bodyLines = trimmedBody.split(/\r?\n/).length;
  const estBodyTokens = Math.round(Buffer.byteLength(trimmedBody, "utf8") / 3.8);
  assert.ok(bodyLines <= 500, `${skillName}/SKILL.md body exceeds 500-line limit (${bodyLines})`);
  assert.ok(estBodyTokens <= 5_000, `${skillName}/SKILL.md body exceeds 5,000-token budget (~${estBodyTokens} tokens)`);
  assert.equal(
    /(?<!\\)\$\d+\b/.test(stripFencedAndInlineCode(body)),
    false,
    `${skillName}/SKILL.md contains unescaped "$N" positional token in prose (expanded as argument in Claude Code)`,
  );
  if (fs.existsSync(path.join(skillDir, "references"))) {
    assert.ok(
      trimmedBody.length >= 400,
      `Skill ${skillName} has references/ but SKILL.md body is too thin (<400 chars) to stand alone`,
    );
  }
  if (EXTERNAL_TOOL_SIGNAL_RE.test(body)) {
    const compatMatch = /^compatibility:\s*(.+)$/m.exec(fm);
    assert.ok(compatMatch?.[1]?.trim(), `Missing compatibility frontmatter in ${skillName}/SKILL.md`);
  }
  if (/\binvoke_subagent\b/.test(body)) {
    assert.match(
      body,
      /\b(?:fallback|standalone\s+IDE|inline)\b/i,
      `Skill ${skillName} uses invoke_subagent without documenting a standalone IDE fallback`,
    );
  }
  if (isManualOnly && skillName.startsWith("repo-")) {
    assert.match(
      body,
      new RegExp(`/skill:${skillName}\\b`),
      `Manual skill ${skillName}/SKILL.md must document OMP /skill:${skillName} invocation syntax`,
    );
  }
}

function validateSkillDirectory(skillsDir, skillName) {
  const skillDir = path.join(skillsDir, skillName);
  const skillMd = path.join(skillDir, "SKILL.md");
  assert.equal(fs.existsSync(skillMd), true, `Missing SKILL.md in ${skillName}`);
  const content = stripBom(fs.readFileSync(skillMd, "utf8"));
  assert.ok(Buffer.byteLength(content, "utf8") <= 24_000, `${skillName}/SKILL.md exceeds 24KB limit`);

  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  assert.ok(fmMatch, `Missing or unclosed YAML frontmatter in ${skillName}/SKILL.md`);
  const fm = fmMatch[1];
  const { parsedDesc, isManualOnly } = assertSkillFrontmatter(skillName, fm);
  assertSkillBody({ skillName, skillDir, fm, body: content.slice(fmMatch[0].length), isManualOnly });
  assertSkillLinks(skillName, skillDir, content);
  return { parsedDesc, isManualOnly };
}

test("plugin.json is valid and ships zero custom agents or hooks", () => {
  const manifest = readJson("plugin.json");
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
  assert.equal(fs.existsSync(path.join(ROOT, "hooks", "hooks.json")), false, "Must ship no nested hooks");
  assert.equal(fs.existsSync(path.join(ROOT, "rules")), false, "Universal skills bundle ships no always_on rules");
  assert.equal(
    String(manifest.$schema || "").includes("agent-plugins.org"),
    false,
    "plugin.json must not declare agent-plugins.org $schema (breaks disable-model-invocation in OMP >= 17.3)",
  );

  const pkg = readJson("package.json");
  assert.equal(pkg.version, manifest.version, "package.json version must match plugin.json");
  assert.deepEqual(pkg.omp?.skills, ["./skills"]);
  assert.deepEqual(pkg.pi?.skills, ["./skills"]);

  const marketplace = readJson(path.join(".omp-plugin", "marketplace.json"));
  assert.equal(marketplace.plugins?.[0]?.name, manifest.name);
  assert.equal(marketplace.plugins?.[0]?.version, manifest.version);
  assert.equal(marketplace.plugins?.[0]?.source, "./");

  const biome = readJson("biome.json");
  assert.ok(Array.isArray(biome.files?.includes));
  assert.equal(
    biome.files.includes.some((pattern) => pattern.endsWith(".md")),
    false,
    "Biome must not format SKILL.md or Markdown files",
  );
});

test("every skill meets AGY, OMP, and Claude Code progressive-disclosure invariants", () => {
  const skillsDir = path.join(ROOT, "skills");
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  assert.ok(entries.length >= 11);

  let totalDescriptionChars = 0;
  let manualOnlyCount = 0;
  for (const entry of entries) {
    const { parsedDesc, isManualOnly } = validateSkillDirectory(skillsDir, entry.name);
    if (isManualOnly) manualOnlyCount += 1;
    else totalDescriptionChars += parsedDesc.length;
  }

  assert.ok(manualOnlyCount >= 4, `Expected >= 4 manual-only slash-command skills, found ${manualOnlyCount}`);
  assert.ok(
    totalDescriptionChars <= 3_000,
    `Total Turn-1 active skill description footprint (${totalDescriptionChars} chars) exceeds 3,000-char budget`,
  );
});

test("repo-analyze and repo-next preserve required contracts, references, and validator script", () => {
  const skillsDir = path.join(ROOT, "skills");
  const analyzeRaw = stripBom(fs.readFileSync(path.join(skillsDir, "repo-analyze", "SKILL.md"), "utf8"));
  const analyzePatterns = [
    /^disable-model-invocation:\s*true\b/m,
    /read-only/i,
    /10-Axis/i,
    /score_max:\s*30/,
    /verification_tier/,
    /coverage_blind_spots/,
    /proven_graph/,
    /boundary_contract/,
    /fitness_check/,
    /\/ce-help/,
    /UNVERIFIED/,
    /\.compound-engineering\/artifacts\/explainers/,
    /manifest\.json/,
    /review-dd-mm-yyyy\.jsonl/,
    /Previous Review/i,
    /Slice D/i,
    /Slice E/i,
    /Slice F/i,
    /Slice G/i,
    /Slice H/i,
    /Slice I/i,
    /Slice J/i,
    /Default = Full Audit/i,
    /`quick`\s*\/\s*`lite`/,
    /\/ce-debug/,
    /\/ce-simplify-code/,
    /\/ce-optimize/,
    /Read-Only Audit Receipt/,
    /ddia-systems/,
    /process_flow/,
    /trace_gap/,
    /db_blind_spot/,
    /stderr_bypass/,
    /context_drift/,
    /payload_truncation/,
    /timing_overlap/,
    /indistinguishable_outcome/,
    /observed_in_logs/,
    /bottleneck/,
    /ddia_risk/,
    /hardcode_cap/,
    /reference_catalog/,
    /generic_engine_profile/,
    /bespoke_variant/,
    /registry_bypass/,
    /domain_core_leak/,
    /unsafe_externalization/,
    /silent_truncation/,
    /system_design_risk/,
    /simplification_target/,
    /optimization_reserve/,
    /sota_option/,
    /repowise/i,
    /scripts\/validate-review\.mjs/,
    /scripts\/graph-probes\.mjs/,
    /scripts\/telemetry-probes\.mjs/,
    /hexagonal\/onion/i,
    /pseudo-tests/i,
    /Data\/KG structural link health/i,
  ];
  for (const re of analyzePatterns) {
    assert.match(analyzeRaw, re);
  }

  const requiredRefs = [
    "concurrency-fsm-graph-audit.md",
    "log-and-db-trace-forensics.md",
    "ddia-audit-checklist.md",
    "hardcode-and-caps-audit.md",
    "boundaries-verification-integrity.md",
    "longitudinal-schema.md",
    "system-design-audit.md",
    "simplification-elegance-audit.md",
    "optimization-reserves-audit.md",
  ];
  for (const refFile of requiredRefs) {
    assert.equal(fs.existsSync(path.join(skillsDir, "repo-analyze", "references", refFile)), true);
  }
  assert.equal(fs.existsSync(path.join(skillsDir, "repo-analyze", "scripts", "validate-review.mjs")), true);
  assert.equal(fs.existsSync(path.join(skillsDir, "repo-analyze", "scripts", "graph-probes.mjs")), true);
  assert.equal(fs.existsSync(path.join(skillsDir, "repo-analyze", "scripts", "telemetry-probes.mjs")), true);

  const nextRaw = stripBom(fs.readFileSync(path.join(skillsDir, "repo-next", "SKILL.md"), "utf8"));
  for (const re of [
    /^disable-model-invocation:\s*true\b/m,
    /Proactive `auto` mode/,
    /Multi-Wave `auto` Loop Contract/,
    /max_waves/,
    /compact-seam/,
    /250K/,
    /repowise/i,
    /Hexagonal\/onion boundaries/i,
    /data-driven generalization/i,
    /sdd-parallel/,
    /NotificationTimeoutSeconds/,
    /holdout/i,
  ]) {
    assert.match(nextRaw, re);
  }
});
