import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const wrangler = JSON.parse(read("wrangler.json"));
const sources = readdirSync(new URL("../src/", import.meta.url), { recursive: true })
  .map(String)
  .filter((name) => !name.startsWith("._"))
  .sort();

function everyKey(value) {
  if (value === null || typeof value !== "object") return [];
  const own = Array.isArray(value) ? [] : Object.keys(value);
  return [...own, ...Object.values(value).flatMap(everyKey)];
}

test("S33 every logging switch is written out and off", () => {
  assert.deepEqual(wrangler.observability, {
    enabled: false,
    logs: { enabled: false, invocation_logs: false },
    traces: { enabled: false },
    issues: { enabled: false }
  });
  assert.equal(wrangler.logpush, false);
  assert.equal(wrangler.send_metrics, false);
});

test("S33 the config has nowhere to send or keep anything", () => {
  const banned = [
    "tail_consumers",
    "streaming_tail_consumers",
    "destinations",
    "kv_namespaces",
    "d1_databases",
    "r2_buckets",
    "durable_objects",
    "queues",
    "analytics_engine_datasets",
    "ai",
    "services",
    "env"
  ];
  const keys = everyKey(wrangler);
  for (const key of banned) assert.ok(!keys.includes(key), key);
  assert.deepEqual(Object.keys(wrangler).sort(), [
    "compatibility_date",
    "logpush",
    "main",
    "name",
    "observability",
    "preview_urls",
    "ratelimits",
    "routes",
    "send_metrics",
    "vars",
    "workers_dev"
  ]);
});

test("the server has one address, one switch and one limit", () => {
  assert.equal(wrangler.main, "src/worker.mjs");
  assert.equal(wrangler.workers_dev, false);
  assert.equal(wrangler.preview_urls, false);
  assert.equal(wrangler.routes.length, 1);
  assert.equal(wrangler.routes[0].custom_domain, true);
  assert.deepEqual(wrangler.vars, { PLAYBOOKS: "on" });
  assert.deepEqual(wrangler.ratelimits, [
    { name: "LIMIT", namespace_id: "5301", simple: { limit: 600, period: 60 } }
  ]);
});

test("the plugin points at the address this server is set up for", (t) => {
  let plugin;
  try {
    plugin = JSON.parse(read("../mcp.json"));
  } catch (error) {
    if (error.code === "ENOENT") return t.skip("mcp.json is not in this copy");
    throw error;
  }
  assert.deepEqual(plugin, {
    $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    mcpServers: { guide: { type: "streamable-http", url: `https://${wrangler.routes[0].pattern}/mcp` } }
  });
});

test("S34 the source has no way to log, call out, keep data or read an address", () => {
  assert.deepEqual(sources, ["compose.mjs", "playbooks.mjs", "protocol.mjs", "worker.mjs"]);
  const banned = [
    /console/i,
    /cf-connecting-ip/i,
    /true-client-ip/i,
    /x-real-ip/i,
    /x-forwarded-for/i,
    /\.cf\b/,
    /\bcaches\b/,
    /\bprocess\b/,
    /globalThis/,
    /set-cookie/i,
    /access-control/i,
    /waitUntil/,
    /WebSocket/,
    /\beval\b/,
    /\bimport\s*\(/
  ];
  for (const name of sources) {
    const text = read(`src/${name}`);
    for (const pattern of banned) assert.doesNotMatch(text, pattern, name);

    const calls = text.match(/fetch\s*\(/g) ?? [];
    assert.equal(calls.length, name === "worker.mjs" ? 1 : 0, name);
    if (name === "worker.mjs") assert.match(text, /async fetch\(request, env\) \{/);

    const imports = [...text.matchAll(/^\s*(?:import|export)\b[^;]*?\bfrom\s+"([^"]+)"/gm)];
    const statements = text.match(/^\s*import\b/gm) ?? [];
    assert.equal(imports.length, statements.length, name);
    for (const [, path] of imports) assert.match(path, /^\.\/[a-z]+\.mjs$/, name);
  }
});

test("S35 the package has no dependencies", () => {
  const pack = JSON.parse(read("package.json"));
  assert.deepEqual(Object.keys(pack).filter((key) => /dependenc/i.test(key)), []);
  assert.equal(pack.private, true);
  assert.equal(pack.type, "module");
  assert.equal(pack.version, "1.0.0");
});
