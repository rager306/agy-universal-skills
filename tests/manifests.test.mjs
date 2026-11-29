import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("plugin.json is valid and ships zero custom agents or hooks", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "plugin.json"), "utf8"));
  assert.match(manifest.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(manifest.displayName);
  assert.ok(manifest.version);
  assert.ok(manifest.logo);
  assert.equal(fs.existsSync(path.join(ROOT, manifest.logo)), true);
  assert.equal(fs.existsSync(path.join(ROOT, "agents")), false, "Must ship zero custom agents (R8 4x quota guard)");
  assert.equal(fs.existsSync(path.join(ROOT, "hooks.json")), false, "Universal skills bundle ships no hooks");
});

test("every skill folder has valid SKILL.md matching its directory name and <=24KB", () => {
  const skillsDir = path.join(ROOT, "skills");
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  assert.ok(entries.length >= 6);
  for (const entry of entries) {
    const skillMd = path.join(skillsDir, entry.name, "SKILL.md");
    assert.equal(fs.existsSync(skillMd), true, `Missing SKILL.md in ${entry.name}`);
    const content = fs.readFileSync(skillMd, "utf8");
    assert.ok(Buffer.byteLength(content, "utf8") <= 24_000, `${entry.name}/SKILL.md exceeds 24KB limit`);
    const match = /^---\r?\n[\s\S]*?\bname:\s*([^\r\n]+)/.exec(content);
    assert.ok(match, `Missing frontmatter name in ${entry.name}/SKILL.md`);
    assert.equal(match[1].trim(), entry.name, `Frontmatter name mismatch in ${entry.name}/SKILL.md`);
  }
});
