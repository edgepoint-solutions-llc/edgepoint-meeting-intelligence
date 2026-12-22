import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const json = (path) => JSON.parse(read(path).toString("utf8"));
const files = (folder = "") => readdirSync(new URL(folder || "./", root), { withFileTypes: true }).flatMap((entry) => {
  if ([".git", ".DS_Store"].includes(entry.name) || entry.name.startsWith("._")) return [];
  return entry.isDirectory() ? files(`${folder}${entry.name}/`) : [`${folder}${entry.name}`];
});

const editor = json(".cursor-plugin/plugin.json");
const open = json("plugin.json");
const address = Object.values(json("mcp.json").mcpServers)[0].url;

test("both manifests say the same thing", () => {
  for (const key of ["name", "version", "description", "license", "homepage", "repository", "keywords"]) {
    assert.ok(open[key], `plugin.json has no ${key}`);
    assert.deepEqual(editor[key], open[key], `${key} differs`);
  }
  assert.equal(editor.author.name, open.author.name);
  assert.equal(editor.author.email, open.author.email);
});

test("the open manifest has only fields its schema allows", () => {
  assert.equal(open.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
  const allowed = [
    "$schema", "name", "version", "description", "author",
    "homepage", "repository", "license", "keywords", "extensions"
  ];
  assert.deepEqual(Object.keys(open).filter((key) => !allowed.includes(key)), []);
  assert.deepEqual(Object.keys(open.author).filter((key) => !["name", "email", "url"].includes(key)), []);
});

test("the name and version have the right form", () => {
  assert.match(open.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(open.name.length <= 64);
  assert.match(open.version, /^\d+\.\d+\.\d+$/);
  assert.equal(open.license, "MIT");
});

test("the logo is a 512 by 512 PNG", () => {
  const png = read(editor.logo);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 512);
  assert.equal(png.readUInt32BE(20), 512);
});

// The current docs say a plugin's server is declared in mcp.json at the root.
// Both formats find that file by themselves, so neither manifest names it.
test("mcp.json names one remote server, in the documented form, with no key or sign-in", () => {
  assert.deepEqual(json("mcp.json"), {
    $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    mcpServers: { guide: { type: "streamable-http", url: address } }
  });
  const url = new URL(address);
  assert.equal(url.protocol, "https:");
  assert.equal(url.pathname, "/mcp");
  assert.equal(url.search + url.username + url.port, "");
  assert.ok(!("mcpServers" in open) && !("mcpServers" in editor));
});

test("the server has the plugin's version", async () => {
  const { VERSION } = await import(new URL("server/src/playbooks.mjs", root));
  assert.equal(VERSION, open.version);
});

test("the plugin holds text, one picture and the server, and no code anywhere else", () => {
  const top = [".cursor-plugin", ".gitignore", "CHANGELOG.md", "LICENSE", "PRIVACY.md", "README.md", "SECURITY.md", "TERMS.md", "assets", "examples", "mcp.json", "plugin.json", "server", "skills", "tests"];
  assert.deepEqual([...new Set(files().map((name) => name.split("/")[0]))].sort(), [...top].sort());
  for (const name of files().filter((path) => !/^(tests\/|server\/|LICENSE$|\.gitignore$)/.test(path))) {
    assert.match(name, /\.(md|txt)$|^assets\/icon\.png$|^mcp\.json$|^(\.cursor-plugin\/)?plugin\.json$/, `${name} is not expected here`);
  }
  for (const name of files("server/")) {
    assert.match(name, /^server\/(README\.md|package\.json|wrangler\.json|(src|scripts|test)\/[a-z.-]+\.mjs)$/, `${name} is not expected here`);
  }
  const keys = ["name", "displayName", "version", "description", "author", "homepage", "repository", "license", "keywords", "logo"];
  assert.deepEqual(Object.keys(editor).filter((key) => !keys.includes(key)), []);
});

const publicText = files().filter((name) => !/\.png$|^tests\/|^server\/test\//.test(name)).map((name) => [name, read(name).toString("utf8")]);

test("the server's address is the same everywhere it appears", () => {
  assert.equal(`https://${json("server/wrangler.json").routes[0].pattern}/mcp`, address);
  const named = publicText.flatMap(([name, text]) => (text.match(/https?:\/\/[^\s`"')<>]+\/mcp(?!\.schema)\b/g) ?? []).map((found) => [name, found]));
  for (const [name, found] of named) assert.equal(found, address, name);
  assert.deepEqual(named.map(([name]) => name).sort(), ["README.md", "mcp.json"]);
});

const OURS = [/^https:\/\/edgepointsolutions\.co\//, /^https:\/\/agent-plugins\.org\/schemas\/1\.0\.0\/(plugin|mcp)\.schema\.json$/];
const HOST_POLICY = "https://www.cloudflare.com/privacypolicy/";
test("no other web address, except the host's own privacy policy on the privacy page", () => {
  for (const [name, text] of publicText) {
    for (const [found] of text.matchAll(/https?:\/\/[^\s`"')<>]+/g)) {
      if (name === "PRIVACY.md" && found === HOST_POLICY) continue;
      assert.ok([open.repository, address].includes(found) || OURS.some((site) => site.test(found)), `${name}: ${found}`);
    }
  }
});

test("the README and the privacy page say what a request holds, and who hosts the server", () => {
  for (const name of ["README.md", "PRIVACY.md"]) {
    const text = read(name).toString("utf8");
    assert.match(text, /three choices from fixed lists/, name);
    assert.match(text, /no field for meeting text/, name);
    assert.match(text, /[Ww]e don't store (or log )?(these )?requests/, name);
    assert.match(text, /Cloudflare hosts the server|\*\*Cloudflare\*\* hosts the server/, name);
    assert.match(text, /details of some requests/, name);
  }
});
