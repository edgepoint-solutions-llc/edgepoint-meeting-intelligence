import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compose } from "../src/compose.mjs";
import worker from "../src/worker.mjs";

const URL_MCP = "https://playbooks.example.com/mcp";
const VERSION_KEY = "io.modelcontextprotocol/protocolVersion";
const CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities";
const SERVER_KEY = "io.modelcontextprotocol/serverInfo";
const SERVER_INFO = { name: "edgepoint-playbooks", title: "Edgepoint Meeting Outlines", version: "1.0.0" };
const INSTRUCTIONS =
  "Returns a short outline for a meeting type, stage and length. Send only those three choices. There is no field for notes, names or any other text.";
const OLDER = ["2025-11-25", "2025-06-18", "2025-03-26"];
const GOOD = { meeting_type: "general", stage: "prep", length: "short" };

const TOOL = {
  name: "get_playbook",
  title: "Get a meeting outline",
  description:
    "Get a short outline for preparing, recapping or following up on a kind of meeting. It takes three fixed choices: meeting type, stage and length. It has no field for meeting text. Never put names, notes or summaries in the call.",
  inputSchema: {
    type: "object",
    properties: {
      meeting_type: {
        type: "string",
        enum: ["general", "one_on_one", "team", "project", "client"],
        description: "The closest kind of meeting. Use general if unsure."
      },
      stage: {
        type: "string",
        enum: ["prep", "recap", "follow_up"],
        description:
          "prep is before a meeting, recap is the message after it, follow_up is the work that comes next."
      },
      length: {
        type: "string",
        enum: ["short", "standard", "long"],
        description:
          "short is 30 minutes or less, standard is 31 to 60 minutes, long is over 60 minutes. Use standard if unsure."
      }
    },
    required: ["meeting_type", "stage", "length"],
    additionalProperties: false
  },
  outputSchema: {
    type: "object",
    properties: {
      version: { type: "string" },
      meeting_type: { type: "string", enum: ["general", "one_on_one", "team", "project", "client"] },
      stage: { type: "string", enum: ["prep", "recap", "follow_up"] },
      length: { type: "string", enum: ["short", "standard", "long"] },
      title: { type: "string" },
      sections: {
        type: "array",
        items: {
          type: "object",
          properties: {
            heading: { type: "string" },
            points: { type: "array", items: { type: "string" } }
          },
          required: ["heading", "points"],
          additionalProperties: false
        }
      }
    },
    required: ["version", "meeting_type", "stage", "length", "title", "sections"],
    additionalProperties: false
  },
  annotations: {
    title: "Get a meeting outline",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false
  }
};

// Anything written to the console during this file is a failure.
const written = [];
const original = {};
for (const name of Object.keys(console).filter((key) => typeof console[key] === "function")) {
  original[name] = console[name];
  console[name] = (...values) => written.push([name, ...values]);
}
after(() => {
  Object.assign(console, original);
  assert.deepEqual(written, []);
});

async function send(message, headers = {}) {
  const request = new Request(URL_MCP, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(message)
  });
  const response = await worker.fetch(request, { PLAYBOOKS: "on" });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("set-cookie"), null, "S32");
  assert.equal(response.headers.get("mcp-session-id"), null);
  assert.deepEqual([...response.headers.keys()].filter((key) => key.startsWith("access-control")), []);
  const text = await response.text();
  if (text !== "") assert.equal(response.headers.get("content-type"), "application/json");
  return { status: response.status, text, body: text === "" ? undefined : JSON.parse(text) };
}

function sendModern(method, params = {}, id = 1) {
  const headers = { "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": method };
  if (method === "tools/call") headers["Mcp-Name"] = params.name;
  const _meta = {
    [VERSION_KEY]: "2026-07-28",
    "io.modelcontextprotocol/clientInfo": { name: "ExampleClient", version: "1.0.0" },
    [CAPABILITIES_KEY]: {}
  };
  return send({ jsonrpc: "2.0", id, method, params: { ...params, _meta } }, headers);
}

function conforms(value, schema, path = "result") {
  if (schema.type === "string") {
    assert.equal(typeof value, "string", path);
    if (schema.enum) assert.ok(schema.enum.includes(value), path);
  } else if (schema.type === "array") {
    assert.ok(Array.isArray(value), path);
    value.forEach((item, index) => conforms(item, schema.items, `${path}[${index}]`));
  } else {
    assert.equal(typeof value, "object", path);
    for (const key of schema.required) assert.ok(Object.hasOwn(value, key), `${path}.${key}`);
    for (const key of Object.keys(value)) {
      assert.ok(Object.hasOwn(schema.properties, key), `${path}.${key}`);
      conforms(value[key], schema.properties[key], `${path}.${key}`);
    }
  }
}

function everyChoice() {
  const { meeting_type, stage, length } = TOOL.inputSchema.properties;
  return meeting_type.enum.flatMap((type) =>
    stage.enum.flatMap((step) => length.enum.map((size) => ({ meeting_type: type, stage: step, length: size })))
  );
}

test("S01 server/discover", async () => {
  const { status, body } = await sendModern("server/discover", {}, "discover-1");
  assert.equal(status, 200);
  assert.deepEqual(body, {
    jsonrpc: "2.0",
    id: "discover-1",
    result: {
      resultType: "complete",
      supportedVersions: ["2026-07-28", ...OLDER],
      capabilities: { tools: {} },
      instructions: INSTRUCTIONS,
      ttlMs: 3600000,
      cacheScope: "public",
      _meta: { [SERVER_KEY]: SERVER_INFO }
    }
  });
});

test("S02 tools/list", async () => {
  const { status, body } = await sendModern("tools/list");
  assert.equal(status, 200);
  assert.deepEqual(body.result, {
    resultType: "complete",
    tools: [TOOL],
    ttlMs: 3600000,
    cacheScope: "public",
    _meta: { [SERVER_KEY]: SERVER_INFO }
  });
});

test("S03 tools/call with all 45 combinations", async () => {
  const choices = everyChoice();
  assert.equal(choices.length, 45);
  const seen = new Set();
  for (const args of choices) {
    const { status, body } = await sendModern("tools/call", { name: "get_playbook", arguments: args });
    const where = Object.values(args).join(" ");
    assert.equal(status, 200, where);
    assert.deepEqual(Object.keys(body.result).sort(), ["_meta", "content", "isError", "resultType", "structuredContent"]);
    assert.equal(body.result.resultType, "complete");
    assert.equal(body.result.isError, false);
    assert.deepEqual(body.result._meta, { [SERVER_KEY]: SERVER_INFO });

    const outline = body.result.structuredContent;
    conforms(outline, TOOL.outputSchema, where);
    assert.deepEqual(outline, compose(args.meeting_type, args.stage, args.length));
    assert.deepEqual({ meeting_type: outline.meeting_type, stage: outline.stage, length: outline.length }, args);
    assert.equal(outline.version, "1.0.0");
    assert.equal(body.result.content.length, 1);
    assert.equal(body.result.content[0].type, "text");
    assert.deepEqual(JSON.parse(body.result.content[0].text), outline);
    seen.add(body.result.content[0].text);
  }
  assert.equal(seen.size, 45);
});

test("S05 initialize gives back each older version", async () => {
  for (const protocolVersion of OLDER) {
    const params = { protocolVersion, capabilities: {}, clientInfo: { name: "ExampleClient", version: "1.0.0" } };
    const { status, body } = await send({ jsonrpc: "2.0", id: 1, method: "initialize", params });
    assert.equal(status, 200);
    assert.deepEqual(body.result, {
      protocolVersion,
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
      instructions: INSTRUCTIONS
    });
  }
});

test("S06 initialize with a version we don't have offers the newest older one", async () => {
  for (const protocolVersion of ["2024-11-05", "2099-01-01", "2026-07-28"]) {
    const { status, body } = await send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion } });
    assert.equal(status, 200);
    assert.equal(body.result.protocolVersion, "2025-11-25");
  }
});

test("S07 notifications get 202 and no body", async () => {
  for (const method of ["notifications/initialized", "notifications/cancelled", "tools/call", "no/such/method"]) {
    for (const headers of [{}, { "MCP-Protocol-Version": "2025-11-25" }, { "MCP-Protocol-Version": "2026-07-28" }]) {
      const { status, text } = await send({ jsonrpc: "2.0", method }, headers);
      assert.equal(status, 202);
      assert.equal(text, "");
    }
  }
});

test("S08 ping, tools/list and tools/call for older clients", async () => {
  for (const version of [undefined, ...OLDER]) {
    const headers = version === undefined ? {} : { "MCP-Protocol-Version": version };
    const ask = (method, params) => send({ jsonrpc: "2.0", id: 7, method, params }, headers);

    assert.deepEqual(await ask("ping").then((reply) => reply.body), { jsonrpc: "2.0", id: 7, result: {} });
    assert.deepEqual(await ask("tools/list", {}).then((reply) => reply.body.result), { tools: [TOOL] });

    const call = await ask("tools/call", { name: "get_playbook", arguments: GOOD });
    assert.equal(call.status, 200);
    const outline = compose("general", "prep", "short");
    assert.deepEqual(call.body.result, {
      content: [{ type: "text", text: JSON.stringify(outline) }],
      structuredContent: outline,
      isError: false
    });
  }
});

test("every version we list gets an answer when a client asks for it by name", async () => {
  const listed = (await sendModern("server/discover")).body.result.supportedVersions;
  for (const version of listed) {
    const _meta = { [VERSION_KEY]: version, [CAPABILITIES_KEY]: {} };
    const ask = (method, params, more) =>
      send({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta } }, { "MCP-Protocol-Version": version, "Mcp-Method": method, ...more });

    const list = await ask("tools/list", {});
    assert.equal(list.status, 200, version);
    assert.deepEqual(list.body.result.tools, [TOOL]);
    const call = await ask("tools/call", { name: "get_playbook", arguments: GOOD }, { "Mcp-Name": "get_playbook" });
    assert.equal(call.status, 200, version);
    assert.deepEqual(call.body.result.structuredContent, compose("general", "prep", "short"));

    // Only the current version adds the newer result fields.
    assert.equal(Object.hasOwn(list.body.result, "resultType"), version === "2026-07-28", version);
    assert.equal(Object.hasOwn(call.body.result, "resultType"), version === "2026-07-28", version);
  }
});

test("a session ID or an event ID from an older client is ignored", async () => {
  const headers = { "Mcp-Session-Id": "abc", "Last-Event-ID": "9", "MCP-Protocol-Version": "2025-06-18" };
  const { status, body } = await send({ jsonrpc: "2.0", id: 1, method: "ping" }, headers);
  assert.equal(status, 200);
  assert.deepEqual(body.result, {});
});

test("S15 a tool name sent in base64 in the header is accepted", async () => {
  const params = {
    name: "get_playbook",
    arguments: GOOD,
    _meta: { [VERSION_KEY]: "2026-07-28", [CAPABILITIES_KEY]: {} }
  };
  const headers = {
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/call",
    "Mcp-Name": `=?base64?${btoa("get_playbook")}?=`
  };
  const { status, body } = await send({ jsonrpc: "2.0", id: 1, method: "tools/call", params }, headers);
  assert.equal(status, 200);
  assert.equal(body.result.isError, false);
});

test("S22 the request ID comes back unchanged", async () => {
  const ids = [
    0, -1, 9007199254740991, "", "a", "x".repeat(256), "0b8f1f0e-6c0a-4c59-9d5e-2f0f3c1a7b11", "req:1.2_3", "dGVzdA==",
    "call|1", "a b", "a,b", '"a"', "<a>", "%20", "caf\u00e9", "line\nbreak", "\ud83d", "null"
  ];
  for (const id of ids) {
    const older = await send({ jsonrpc: "2.0", id, method: "ping" });
    assert.strictEqual(older.body.id, id);
    const current = await sendModern("tools/list", {}, id);
    assert.strictEqual(current.body.id, id);
  }
});
