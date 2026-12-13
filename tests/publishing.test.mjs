import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
test("draft exclusions, publishing and missing issuer evidence", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "afripulse-"));
  try {
    fs.cpSync("content", path.join(root, "content"), { recursive: true });
    fs.cpSync("public/logos", path.join(root, "public/logos"), { recursive: true });
    const tmp = path.join(root, "content/briefs/test.json"),
      b = JSON.parse(
        fs.readFileSync("content/briefs/nigeria-telecom-tariff-review.json"),
      );
    b.id = "test-case";
    b.draft = true;
    const run = () =>
      spawnSync(process.execPath, [path.resolve("scripts/build-content.mjs")], {
        cwd: root,
      });
    const output = () =>
      JSON.parse(fs.readFileSync(path.join(root, "src/generated.json"))).briefs;
    fs.writeFileSync(tmp, JSON.stringify(b));
    assert.equal(run().status, 0);
    assert(!output().some((x) => x.id === b.id));
    b.draft = false;
    fs.writeFileSync(tmp, JSON.stringify(b));
    assert.equal(run().status, 0);
    assert(output().some((x) => x.id === b.id));
    b.paths[0].evidence.url = "https://example.org/made-up";
    fs.writeFileSync(tmp, JSON.stringify(b));
    assert.notEqual(run().status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
