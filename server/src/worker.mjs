// The HTTP part. One address, POST /mcp, with the checks in a fixed order.
// Nothing here writes a log, keeps a record, or reads the caller's network address.

import { answer, notJson, serverError } from "./protocol.mjs";

const PATH = "/mcp";
const MAX_BYTES = 16384;
const NOT_A_PAGE = "This address is for MCP tools, not web pages.\n";

// Web pages that may call this server. None in this version. A caller that is
// not a web page normally sends no Origin header and is not affected.
const ALLOWED_ORIGINS = Object.freeze([]);

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch {
      return reply(serverError());
    }
  }
};

async function handle(request, env) {
  if (env?.PLAYBOOKS !== "on") return empty(503);

  const url = new URL(request.url);
  if (url.pathname !== PATH || url.href.includes("?")) return notAPage(404);

  const origin = request.headers.get("origin");
  if (origin !== null && !ALLOWED_ORIGINS.includes(origin)) return notAPage(403);

  if (request.method !== "POST") return notAPage(405, { Allow: "POST" });

  // The checks that need only the headers come before the limit, so a request
  // with the wrong headers doesn't use up the allowance everyone shares. A body
  // that isn't JSON does count, because we have to read it to know.
  if (!isPlainJson(request.headers)) return empty(415);
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return empty(413);

  if (env.LIMIT) {
    // One key for every caller, so no address is needed to count requests.
    const { success } = await env.LIMIT.limit({ key: "all" });
    if (!success) return empty(429, { "Retry-After": "60" });
  }

  const bytes = await readBody(request);
  if (bytes === null) return empty(413);

  let message;
  try {
    message = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return reply(notJson());
  }
  return reply(answer(message, request.headers));
}

function isPlainJson(headers) {
  const type = (headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const encoding = headers.get("content-encoding");
  return type === "application/json" && (encoding === null || encoding.toLowerCase() === "identity");
}

// Returns the body, or null as soon as it passes the cap. It counts for itself,
// because the length in the header can be missing or wrong.
async function readBody(request) {
  if (request.body === null) return new Uint8Array(0);

  const bytes = new Uint8Array(MAX_BYTES);
  const reader = request.body.getReader();
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return bytes.subarray(0, size);
    if (size + value.byteLength > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    bytes.set(value, size);
    size += value.byteLength;
  }
}

function empty(status, extra) {
  return new Response(null, { status, headers: headersFor(extra) });
}

// For someone who opens the address in a browser, or calls it from a web page.
function notAPage(status, extra) {
  return new Response(NOT_A_PAGE, { status, headers: headersFor({ "Content-Type": "text/plain; charset=utf-8", ...extra }) });
}

function reply({ status, body }) {
  if (body === undefined) return empty(status);
  return new Response(JSON.stringify(body), {
    status,
    headers: headersFor({ "Content-Type": "application/json" })
  });
}

function headersFor(extra) {
  return { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra };
}
