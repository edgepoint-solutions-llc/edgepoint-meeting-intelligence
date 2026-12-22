import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const SKIP = new Set([".git"]);

function markdown(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name) || entry.name.startsWith("._")) return [];
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return markdown(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

const files = markdown(root);

test("there is something to check", () => assert.ok(files.length >= 5));

// People have to be able to find these before they use the plugin.
test("the README links to the plugin's own privacy page and terms, and each names us and an address", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  for (const name of ["PRIVACY.md", "TERMS.md"]) {
    assert.ok(readme.includes(`](${name})`), `the README has no link to ${name}`);
    const text = readFileSync(join(root, name), "utf8");
    assert.ok(text.includes("Edgepoint Solutions LLC"), `${name} doesn't name the publisher`);
    assert.ok(text.includes("support@edgepointsolutions.co"), `${name} has no address to write to`);
  }
});

for (const file of files) {
  const name = relative(root, file);
  const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");

  test(`${name}: links`, () => {
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https:|mailto:|#)/.test(target)) continue;
      assert.ok(!/^([a-z]+:|\/)/i.test(target), `${target} is not a relative link`);
      assert.ok(!target.split("/").includes(".."), `${target} goes up a folder`);
      const path = join(dirname(file), decodeURI(target.split("#")[0]));
      assert.ok(existsSync(path), `${target} is missing`);
      if (name.startsWith("skills/")) {
        assert.ok(target.split("/").length <= 2, `${target} is more than one level deep`);
        assert.ok(statSync(path).isFile(), `${target} is not a file`);
      }
    }
  });

  if (name.endsWith("SKILL.md")) {
    test(`${name}: files it names`, () => {
      for (const [path] of text.matchAll(/references\/[\w-]+\.md/g)) {
        assert.ok(existsSync(join(dirname(file), path)), `${path} is missing`);
      }
    });
  }
}
