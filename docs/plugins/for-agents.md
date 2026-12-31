---
llms_description: "For AI agents: write a Lua plugin for Buggregator (server 2.24.0+) from start to end; needs no other page. Steps with checks: version, connect MCP or use curl, look for a ready plugin, catch a real request, read it, write the file, try it without saving (plugin_try, POST /api/plugins/try), save (plugin_save, POST /api/plugins), send again, check the card, tell the person. Has the whole format: takes, match, parse, req, card, series and numbers for a history of runs (2.25.0+), blocks, colors, reply, XML, listen with a TCP port; every cap; every reason of «not taken»; traps (null is nil, lists from 1, true means is there, long titles, no memory, Docker volume and ports)."
---

# Write a Plugin: Instructions for AI Agents

This page is for an AI agent (Claude Code, Codex, Cursor and others). Give it to yours:

```
Read https://docs.buggregator.dev/plugins/for-agents.md and write a Buggregator plugin for <what sends the data>.
```

The rest of the page is the agent's instructions.

---

Goal: data that some program sends comes to Buggregator as a readable card. You write one Lua file. Run the steps in order.
The address below is `http://127.0.0.1:8000`; use the person's own if it differs.

## 1. Check the server

```bash
curl -s http://127.0.0.1:8000/api/version
curl -s http://127.0.0.1:8000/api/plugins
```

| Answer | Do |
|--------|----|
| the version is `2.24.0` or newer, and `enabled` is `true` | go on |
| the version is `dev` | a build from source: look at `enabled` |
| the version is older, or `/api/plugins` is not JSON with `plugins` | the server has no plugins: ask the person to update |
| `enabled` is `false` | plugins are off: `PLUGINS_ENABLED=false` was set |
| `kept` is `false` | go on, and tell the person at the end: the plugins go away with the container. To keep them, start it with `-v ./plugins:/plugins -e PLUGINS_DIR=/plugins` |
| `401` | sign-in is on: ask the person for a token and send it as `X-Auth-Token` |
| no answer | Buggregator does not run: [set it up](/agent-setup) |

Two ways to work, both do the same. Use MCP when you have its tools.

| Step | MCP tool | HTTP |
|------|----------|------|
| find a request | `http_list` | `GET /api/events?type=http-dump` |
| read it | `http_get` | `GET /api/event/<uuid>` |
| ready plugins | `plugin_examples` | `GET /api/plugin-examples` |
| try | `plugin_try` | `POST /api/plugins/try` |
| save | `plugin_save` | `POST /api/plugins` |
| state, errors | `plugins_list` | `GET /api/plugins` |

To connect MCP: `claude mcp add --transport http buggregator http://127.0.0.1:8000/mcp`. The tools may appear only in a new
session; go on with HTTP until then.

## 2. Look for one that exists

- **Ready, inside the server:** `reports` (JUnit XML, Checkstyle XML, SARIF), `eslint`, `stripe`, `grafana`,
  `github-actions`, `syslog`, `smpp`, `redis`, `redis-answers`; since `2.25.0` also `job`, `agent-report`, `coverage` (Cobertura XML), `k6`,
  `gitlab`. Turn one on:
  `curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports"}'`. `about` in the list says how to send to it.
- **Texts to copy:** [the table of tasks](/plugins/). Take the nearest one and change it.
- **Saved already:** `GET /api/plugins`. Do not overwrite a plugin of the person without asking.

A test tool or a linter needs no new plugin when it can write JUnit XML, Checkstyle XML or SARIF: see
[commands by language](/plugins/languages).

## 3. Catch a real request

Let the program send to Buggregator: any path on port `8000`, `POST` or `PUT`. Choose a path that says what it is, for example
`/webhooks/orders`. If you cannot start the program, send an example yourself:

```bash
curl http://127.0.0.1:8000/webhooks/orders --json '{"event": "order.paid", "order": {"id": 1042, "total": 59.9}}'
```

An example you made up is not the real format: say so to the person.

Find it and read it:

```bash
curl -s 'http://127.0.0.1:8000/api/events?type=http-dump' | jq -r '.data[:5][] | .uuid + " " + .payload.request.uri'
curl -s http://127.0.0.1:8000/api/event/<uuid> | jq '.payload.request | {method, uri, headers, body}'
```

`body` is the text as it was sent. The body may hold tokens and personal data: do not copy it into other places.

**The request is not there?** A `GET` is not stored. With Basic Auth in the address, or the header `X-Buggregator-Event`, the
sender names the type itself and plugins are not asked. If the event has another type than `http-dump`, a built-in module took
it, and a plugin cannot get it.

## 4. Write the file

```lua
return {
  api = 1, -- required

  takes = { -- which requests; every condition must hold
    method = "POST",
    path = "/webhooks/orders",
    body = { ["order.id"] = true },
  },

  parse = function(req) -- required: returns the card
    local order = req.body.order
    return {
      title = "Order #" .. order.id,
      labels = { { text = req.body.event or "order", color = "green" } },
      blocks = {
        { type = "keyvalue", items = { { "Total", order.total }, { "Customer", order.customer } } },
        { type = "code", title = "Everything", language = "json", code = json.encode(req.body) },
      },
    }
  end,
}
```

### `takes`

At least one key. `match`, a function that gets `req` and returns `true` or `false`, can stand beside it or in place of it, for
what `takes` cannot say. Prefer `takes`: the server checks it without starting Lua.

| Key | Value |
|-----|-------|
| `format` | `"json"` (default), `"xml"`, `"any"` |
| `method` | `"POST"` |
| `path` | exact, or `{name}` for one segment, or `*` at the end for the rest: `"/hooks/{shop}/*"` |
| `headers` | small-letter name: exact text, or `true` = is there: `{ ["x-gitlab-event"] = true }` |
| `body` | place in the data, dots between keys, lists from `0`: `{ ["items.0.id"] = true, type = "order" }`. `true` = is there and not `null`. An exact text, number or `false` also works |

### `req`

| Field | Holds |
|-------|-------|
| `method`, `path` | `"POST"`, `"/webhooks/orders"` |
| `query`, `headers` | first value of each; header names in small letters |
| `project` | `"default"`, or the value of the header `X-Buggregator-Project` |
| `body` | the JSON as a table; for XML the outer element |

An XML element is `{ name = "order", attributes = { id = "7" }, text = "…", children = { … } }`. Names have no namespace prefix,
attribute values are text.

You have `string`, `table`, `math`, `utf8`, `json.encode(value)`, `json.decode(text)`, `xml.decode(text)`. The two `decode`
functions give `nil` and a message on bad text. `pcall`, `error`, `pairs`, `ipairs`, `tostring`, `tonumber` and `type` work as
usual. There are no files, network, clock, `os`, `io`, `require`, `load`, `debug`
or `print`.

### The card

| Field | Value |
|-------|-------|
| `title` | text. Put the outcome here: «Order #1042: paid» |
| `labels` | a list of texts or `{ text = "paid", color = "green" }`; colors `gray`, `blue`, `green`, `yellow`, `red` |
| `blocks` | a list, shown one under another |
| `series`, `numbers` | optional, since `2.25.0`: one run in the history on the page `/checks`, [see below](#a-history-of-runs) |
| `reply` | optional answer to the sender: `{ status = 201, headers = { ["X-Id"] = "7" }, body = json.encode({ ok = true }) }`. Without it the sender gets `200` and `{"status":true}` |

| Block | Fields |
|-------|--------|
| `text` | `text` |
| `keyvalue` | `items = { { "Customer", "Anna" }, … }` |
| `table` | `columns = { "Item", "Qty" }`, `rows = { { "Mug", 1 }, … }` |
| `code` | `code`, `language` such as `"json"` |
| `labels` | `labels`, as above |

Every block can have a `title`. A text field takes text, a number, `true`, `false` or `nil` (empty), not a table. Links, HTML
and Markdown are shown as plain text.

#### A history of runs

For something that runs again and again (tests, an import, a benchmark) add both fields, never one:

```lua
series = "shop: Import", -- "group: name"; the same text in every run, no date, no id
numbers = { { "rows", 1200 }, { "failed", 3 }, { "seconds", 8.5 } }, -- numbers, not text
```

- Red: `failed` above 0; without `failed`, `errors` above 0; without both, a red label. Other names with a meaning: `warnings`, `problems`,
  `skipped`, `tests`, `seconds`, `percent`, `p95` (milliseconds).
- The same names in every run, `0` where there is nothing.
- Clearing events keeps the runs. Read them: `GET /api/plugin-series`.
- Leave both out for single events, such as a webhook. Server `2.24` ignores them with a warning.

A good card: the outcome in the title, one colored label for good or bad, then the few facts a person needs, the long rest last.

## 5. Traps

- **`null` is `nil`,** and a missing field too. `order.customer.name` fails when there is no `customer`. Write
  `order.customer and order.customer.name`, and `ipairs(order.items or {})` for lists.
- **Joining text with `nil` fails:** `"#" .. nil`. Use `tostring(v)` or `(v or "?")`.
- **Lists begin at 1 in Lua,** but at `0` in `takes.body`.
- **`true` in `takes` means «is there».** `{ ok = true }` also takes `"ok": false`. In `parse` compare: `req.body.ok == true`.
  In Lua `0` and `""` count as true.
- **`pairs` has no fixed order.** Sort what you show from it.
- **Over a cap the whole card fails,** nothing is cut for you. Cut long texts, and never in the middle of a letter:

  ```lua
  local function cut(s, limit)
    return (utf8.len(s) or 0) > limit and string.sub(s, 1, utf8.offset(s, limit + 1) - 1) .. "…" or s
  end
  ```

  It is for valid text, as in JSON. In bytes from a port replace the others first: `string.gsub(s, "[^\32-\126]", "?")`.
- **`json.encode` fails on data over 512 KB of text.** Leave the whole JSON out of the card when requests can be that large.
- **Patterns are slow on long texts.** `string.match` or `string.gsub` over hundreds of KB can take longer than the 500 ms. Check
  `#s` first.
- **Over the time or the memory cap the plugin is paused,** for 5 seconds, then 30 seconds, 2 minutes, 10 minutes. The fifth time in a
  row it stops until you change its file or turn it on. While it is paused, good requests stay HTTP dumps too. A large XML reaches these caps long
  before 100,000 elements: try your plugin on the largest document you expect.
- **Nothing is kept between events.** No counters, no comparison with the last run, no current time. To compare runs, give the card
  [`series` and `numbers`](#a-history-of-runs): the page `/checks` does it.
- **The first plugin by name that takes a request makes the card.** Keep `takes` narrow: two plugins must not want the same
  request.

| Cap | |
|-----|-|
| request | JSON object or list 1 MB (4 MB with `format = "any"`, since `2.25.0`), XML 4 MB and 100,000 elements |
| one run | 500 ms, 128 MB of memory |
| title, label | 300 and 100 characters |
| labels, blocks | 20, 50 |
| rows or items in a block, columns | 500, 20 |
| text of a card, file of a plugin | 512 KB, 1 MB |
| `series`, `numbers` | 100 characters; 10 numbers, names of 40; the newest 500 runs of a series are kept, 10,000 in all |

## 6. Try it

Trying stores nothing. Do it before you save, with the caught request:

```bash
jq -n --rawfile source orders.lua --arg event '<uuid>' '{source: $source, event: $event}' \
  | curl -s --json @- http://127.0.0.1:8000/api/plugins/try
```

| In the answer | Means |
|---------------|-------|
| `card` is there, `error` is empty | it works. Read the card as the person would |
| `taken` is `false` | `why` names the condition that did not hold: `format`, `method`, `path`, `headers.<name>`, `body.<place>` or `match` |
| `error` | the message with the line of your file, or a cap: `card: title is over 300 characters` |
| `warnings` | a field the server does not know and does not use, often a typing mistake |

Then try a request with a missing optional field, a failure and a long text. These break a plugin later. A try-out takes only a
caught request, so send your variants to the same path before you save the plugin. Each becomes an HTTP dump; try its `uuid`.

## 7. Save and check

```bash
jq -n --rawfile source orders.lua '{name: "orders", source: $source}' \
  | curl -s --json @- http://127.0.0.1:8000/api/plugins
```

The name: small letters, digits, `-` and `_`, at most 64 characters, not `try`. `409`: the name is taken; add
`"overwrite": true` only if it is your own plugin. `422`: the file does not load, the answer says why. Then no old plugin was
changed.

No tool `plugin_save`, or saving is refused? Agents may not save here: give the person the file to put into `dir` of
`GET /api/plugins`.

It works from the next request, without a restart. The caught request stays an HTTP dump, so send it again and look:

```bash
curl -s 'http://127.0.0.1:8000/api/events?type=plugin' | jq '.data[0].payload | {plugin, title, labels}'
```

No card? The request is an HTTP dump, and `payload.plugin_error` has the plugin and the message.

## 8. Tell the person

Say in plain words: the name of the plugin, which address the program must send to, what the card shows, what you tried it on
(real data or your own example), and the `note` of the save, if there was one.

A program in a container cannot reach `127.0.0.1` of the host: it needs the service name, for example
`http://buggregator:8000/webhooks/orders`. A service on the internet needs a tunnel to the person's machine: ask before you
open one.

## Data that does not come over HTTP

A plugin can listen on a TCP port. It has `listen`; `match` is not allowed.

```lua
return {
  api = 1,
  listen = { port = 4020, message = "line" },
  parse = function(msg)
    local room, degrees = string.match(msg.bytes, "^(%S+) (%S+)$")
    if not room then error("expected a room and a number") end
    return { title = room .. ": " .. degrees .. " °C", reply = "OK\n" }
  end,
}
```

| `message` | One message is |
|-----------|----------------|
| `"line"` | a line, without its end (`\n` or `\r\n`) |
| `"close"` | all until the client closes its sending side |
| `{ length = 2, skip = 0, add = 0, little = false }` | a number of 1, 2, 4 or 8 bytes after `skip` bytes, and as many bytes as it says; `add` is added to it: `-2` when a 2-byte number counts itself |
| `function(bytes)` | what the function says: it returns the length of the first message, or `nil` when it cannot tell yet |

- `msg` has `bytes` (with a length: all of the message, the number too), `number` (`1` for the first of the connection), `state`,
  `remote`, `port`, `project`.
- `parse` returns a card, and if needed `reply` (bytes, not a table), `state` (kept for the next message of this connection, 64 KB),
  `close = true`, `card = false` (no card). `nil`: no card and no reply.
- When `parse` fails with `error(…)`, the sender gets nothing, the connection stays open, and the event has the error and the bytes.
  The sender waits for a refusal? Do not fail: return a red card with `reply = "NAK\n"`.
- Read bytes with `string.unpack(">I2 I4", msg.bytes)`, write them with `string.pack`. `>` = the high byte comes first.
- Try it without opening the port. Give the bytes in `hex`, or `text` for text. The answer has one entry in `messages` for each, with `card`,
  `error` and, in base64, `bytes` and `reply` (`plugin_try` gives them as text):

  ```bash
  jq -n --rawfile source tracker.lua '{source: $source, hex: "00 04 70 69 6e 67"}' \
    | curl -s --json @- http://127.0.0.1:8000/api/plugins/try
  ```

- Limits: TCP only, no UDP, no TLS, the server never speaks first, 1 MB a message, 64 connections.
- Ready plugins use the ports 2775, 4010, 5140, 6390 and 6391. Take another one.
- After saving, `listen.open` in `GET /api/plugins` must be `true`. If not, `error` says why, often a taken port.
- **In Docker** the port must be published when the container starts: `-p 127.0.0.1:4020:4020`. A running container cannot get
  a new port. Tell the person. `port` in the file is the port inside the container. With `-p 127.0.0.1:5000:4020` programs
  outside connect to `5000`.

[More about ports](/config/plugin-ports).
