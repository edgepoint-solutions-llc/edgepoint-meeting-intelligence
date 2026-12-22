// The Model Context Protocol part: takes one parsed message, returns a status
// and a reply. An outline names the three choices it was made for. Apart from
// those, two values from the caller can appear in a reply, because the protocol
// requires them: the request id, and a version string made of digits and dashes.

import { compose } from "./compose.mjs";
import { LENGTHS, MEETING_TYPES, STAGES, VERSION } from "./playbooks.mjs";

export const MODERN = Object.freeze(["2026-07-28"]);
export const LEGACY = Object.freeze(["2025-11-25", "2025-06-18", "2025-03-26"]);

// What a caller is told it can use. Every version here gets an answer, with or
// without the per-request fields that came in with 2026-07-28.
const SUPPORTED = Object.freeze([...MODERN, ...LEGACY]);

const META_VERSION = "io.modelcontextprotocol/protocolVersion";
const META_CAPABILITIES = "io.modelcontextprotocol/clientCapabilities";
const META_SERVER = "io.modelcontextprotocol/serverInfo";

const SERVER_INFO = { name: "edgepoint-playbooks", title: "Edgepoint Meeting Outlines", version: VERSION };
const CAPABILITIES = { tools: {} };
const INSTRUCTIONS =
  "Returns a short outline for a meeting type, stage and length. Send only those three choices. There is no field for notes, names or any other text.";
const CACHE_HINTS = { ttlMs: 3600000, cacheScope: "public" };

const TEXT = {
  badJson: "The request is not valid JSON.",
  badMessage: "The request is not a valid single JSON-RPC message.",
  badId: "The request ID must be a whole number, or text of up to 256 characters.",
  noMethod: "This server does not have that method.",
  missingFields: "The request is missing a field the protocol requires.",
  unknownTool: "This server has one tool, get_playbook.",
  badCursor: "All the tools fit on one page, so this server does not accept a cursor.",
  headerMismatch: "The request headers do not match the request body.",
  badVersion: "This protocol version is not supported.",
  serverError: "Something went wrong on the server.",
  badChoice:
    "Send exactly three fields. meeting_type: general, one_on_one, team, project or client. stage: prep, recap or follow_up. length: short, standard or long. Do not send any other text."
};

export const TOOL = {
  name: "get_playbook",
  title: "Get a meeting outline",
  description:
    "Get a short outline for preparing, recapping or following up on a kind of meeting. It takes three fixed choices: meeting type, stage and length. It has no field for meeting text. Never put names, notes or summaries in the call.",
  inputSchema: {
    type: "object",
    properties: {
      meeting_type: {
        type: "string",
        enum: [...MEETING_TYPES],
        description: "The closest kind of meeting. Use general if unsure."
      },
      stage: {
        type: "string",
        enum: [...STAGES],
        description:
          "prep is before a meeting, recap is the message after it, follow_up is the work that comes next."
      },
      length: {
        type: "string",
        enum: [...LENGTHS],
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
      meeting_type: { type: "string", enum: [...MEETING_TYPES] },
      stage: { type: "string", enum: [...STAGES] },
      length: { type: "string", enum: [...LENGTHS] },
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

const CHOICES = { meeting_type: MEETING_TYPES, stage: STAGES, length: LENGTHS };
const MODERN_METHODS = ["server/discover", "tools/list", "tools/call"];
// The protocol lets a caller use any text as its request ID, and we have to send
// it back. It goes only to whoever sent it, and nothing here keeps it.
const MAX_ID = 256;
const VERSION_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const BASE64_PATTERN = /^=\?base64\?(.*)\?=$/;

export const notJson = () => failure(400, -32700, TEXT.badJson);
export const serverError = () => failure(500, -32603, TEXT.serverError);

// Takes a parsed body and the request headers. Returns { status, body }, where
// body is missing if the reply has none.
export function answer(message, headers) {
  if (!isMessage(message)) return failure(400, -32600, TEXT.badMessage);
  if (!Object.hasOwn(message, "id")) return { status: 202 };
  if (!isId(message.id)) return failure(400, -32600, TEXT.badId);

  const { id, method } = message;
  const params = message.params ?? {};
  const meta = isObject(params._meta) ? params._meta : {};
  const metaVersion = meta[META_VERSION];
  const headerVersion = headers.get("mcp-protocol-version");

  if (method === "initialize") return initialize(params, id);

  if (headerVersion !== null && !SUPPORTED.includes(headerVersion)) return unsupported(headerVersion, id);

  const isOldForm =
    metaVersion === undefined &&
    method !== "server/discover" &&
    (headerVersion === null || LEGACY.includes(headerVersion));
  // A client that chose an older version from our list, and named it in both places.
  const choseOlder = LEGACY.includes(metaVersion) && headerVersion === metaVersion;
  if (isOldForm || choseOlder) return answerLegacy(method, params, id);

  if (typeof metaVersion !== "string" || !isObject(meta[META_CAPABILITIES])) {
    return failure(400, -32602, TEXT.missingFields, id);
  }
  // Past this line both versions are the same, and the current one.
  if (headerVersion !== metaVersion) return failure(400, -32020, TEXT.headerMismatch, id);
  if (headers.get("mcp-method") !== method) return failure(400, -32020, TEXT.headerMismatch, id);
  if (!MODERN_METHODS.includes(method)) return failure(404, -32601, TEXT.noMethod, id);

  if (method === "server/discover") {
    return success(
      modern({
        supportedVersions: [...SUPPORTED],
        capabilities: CAPABILITIES,
        instructions: INSTRUCTIONS,
        ...CACHE_HINTS
      }),
      id
    );
  }
  if (method === "tools/list") return listTools(params, id, (result) => modern({ ...result, ...CACHE_HINTS }));

  if (typeof params.name !== "string") return failure(200, -32602, TEXT.missingFields, id);
  if (decodeHeader(headers.get("mcp-name")) !== params.name) {
    return failure(400, -32020, TEXT.headerMismatch, id);
  }
  return callTool(params, id, modern);
}

function initialize(params, id) {
  const asked = params.protocolVersion;
  if (typeof asked !== "string") return failure(200, -32602, TEXT.missingFields, id);
  return success(
    {
      protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0],
      capabilities: CAPABILITIES,
      serverInfo: SERVER_INFO,
      instructions: INSTRUCTIONS
    },
    id
  );
}

function answerLegacy(method, params, id) {
  const asIs = (result) => result;
  if (method === "ping") return success({}, id);
  if (method === "tools/list") return listTools(params, id, asIs);
  if (method === "tools/call") return callTool(params, id, asIs);
  return failure(200, -32601, TEXT.noMethod, id);
}

function listTools(params, id, finish) {
  // There is one page, so no cursor can be valid.
  if (Object.hasOwn(params, "cursor")) return failure(200, -32602, TEXT.badCursor, id);
  return success(finish({ tools: [TOOL] }), id);
}

// Reads the name and the arguments. A client may put fields of its own beside
// them, such as "task" in 2025-11-25, and the protocol says to ignore those.
function callTool(params, id, finish) {
  if (params.name !== TOOL.name) return failure(200, -32602, TEXT.unknownTool, id);
  if (!areChoices(params.arguments)) {
    return success(finish({ content: [{ type: "text", text: TEXT.badChoice }], isError: true }), id);
  }
  const { meeting_type, stage, length } = params.arguments;
  const outline = compose(meeting_type, stage, length);
  return success(
    finish({
      content: [{ type: "text", text: JSON.stringify(outline) }],
      structuredContent: outline,
      isError: false
    }),
    id
  );
}

// True only for an object with exactly the three fields, each on its list.
function areChoices(value) {
  if (!isObject(value)) return false;
  const names = Object.keys(CHOICES);
  return (
    Object.keys(value).length === names.length &&
    names.every((name) => Object.hasOwn(value, name) && CHOICES[name].includes(value[name]))
  );
}

function modern(result) {
  return { resultType: "complete", ...result, _meta: { [META_SERVER]: SERVER_INFO } };
}

function success(result, id) {
  return { status: 200, body: { jsonrpc: "2.0", id, result } };
}

function failure(status, code, message, id, data) {
  const error = data === undefined ? { code, message } : { code, message, data };
  return { status, body: id === undefined ? { jsonrpc: "2.0", error } : { jsonrpc: "2.0", id, error } };
}

function unsupported(asked, id) {
  const requested = VERSION_PATTERN.test(asked) ? asked : "not recognized";
  return failure(400, -32022, TEXT.badVersion, id, { supported: [...SUPPORTED], requested });
}

// Tool names outside plain ASCII arrive as "=?base64?...?=". Returns null for a
// missing header or one that can't be decoded.
function decodeHeader(value) {
  const encoded = value === null ? null : BASE64_PATTERN.exec(value);
  if (encoded === null) return value;
  try {
    const bytes = Uint8Array.from(atob(encoded[1]), (character) => character.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function isMessage(value) {
  return (
    isObject(value) &&
    value.jsonrpc === "2.0" &&
    typeof value.method === "string" &&
    value.method.length >= 1 &&
    value.method.length <= 64 &&
    (!Object.hasOwn(value, "params") || isObject(value.params))
  );
}

function isId(value) {
  return Number.isSafeInteger(value) || (typeof value === "string" && value.length <= MAX_ID);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
