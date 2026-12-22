# Outline server

A small, read-only MCP server with one tool, `get_playbook`. It returns a short outline for a kind of meeting. This is where the plugin's outlines live. The skills keep a copy of the general ones only, and use those when they don't need the server or can't reach it.

The server has no field for meeting text.

## What a call holds

| Field | Choices |
|---|---|
| `meeting_type` | `general`, `one_on_one`, `team`, `project`, `client` |
| `stage` | `prep`, `recap`, `follow_up` |
| `length` | `short` (30 minutes or less), `standard` (31 to 60), `long` (over 60) |

All three are required. Any other choice gets a fixed message that lists the right ones. That message never repeats what was sent.

## What the server does with a request

- It has no sign-in, key, database or cookie, and it makes no calls to other services.
- A client may add technical fields of its own, such as an ID for the conversation or the call. The server ignores them and doesn't store them.
- One limit covers all callers together: 600 requests a minute at each Cloudflare location. It counts requests, not who sent them.
- Someone could still put text in a request. The server drops it and doesn't log it.
- An outline names the three choices it was made for. Apart from those, a reply repeats only two things from a request, because the protocol requires them: the request ID, and a protocol version if it looks like a date.
- Logging is switched off in `wrangler.json`, and a test checks that.
- Cloudflare hosts the server and handles network addresses to deliver and protect it. The code here never reads one.
- Cloudflare also keeps details of some requests for about a month, such as the time and network address. Someone signed in to the hosting account can see those, and can watch requests as they arrive. The live view isn't stored.

## The address

`POST /mcp`, JSON in and JSON out. The server answers protocol version 2026-07-28, and 2025-11-25, 2025-06-18 and 2025-03-26 for older clients. It keeps no sessions, sends no streams and takes one message at a time. That last part leaves out batches, which only 2025-03-26 had. It refuses requests from web pages, and shows one plain sentence to anyone who opens it in a browser.

The address is set in two files, `wrangler.json` here and `mcp.json` in the plugin, and named in the plugin's README. To run your own copy, change all three. The tests fail if they differ.

## Run the tests

Node 22 or later. Nothing to install, and no network needed.

```
node --test "test/**/*.test.mjs"
```

## Change an outline

1. Edit `src/playbooks.mjs`.
2. Run `node scripts/write-outlines.mjs`. It copies the general outlines into the skills.
3. Run the tests. They fail if a copy is out of date.

## Switch it off

Set the variable `PLAYBOOKS` to anything but `on`. Every request then gets a 503, and the skills use the general outline.

## Files

| File | What it does |
|---|---|
| `src/worker.mjs` | HTTP checks |
| `src/protocol.mjs` | Protocol messages and the tool |
| `src/compose.mjs` | Picks the sections for a length |
| `src/playbooks.mjs` | The outline text |
| `scripts/write-outlines.mjs` | Copies the general outlines into the skills |
