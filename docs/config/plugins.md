---
llms_description: "Lua plugins, since server 2.24.0, on by default: one file <name>.lua turns JSON or XML no built-in module knows (a webhook of Stripe, Grafana, GitHub, your own service) into an event card, event type plugin. File returns { api = 1 (required), takes = { format = \"json\" (default)|\"xml\"|\"any\", method, path (as in mock rules: {name}, trailing *), headers = {name = true|exact}, body = {[\"a.b\"] = true|exact text, number, false} }, match = function(req) → boolean (optional), parse = function(req) → { title, labels, blocks } (required) }; takes with at least one key, or match, or both; prefer takes. req: method, path, query, headers (small letters), project, body (null = nil, whole numbers over 64 bits = text; XML = its root element { name, attributes, text, children }). Helpers: string, table, math, utf8, json.encode, json.decode, xml.decode; no files, network, os, io, require, load, debug, print; nothing kept between events. History since 2.25.0: a card with series = \"shop\" and numbers = { { \"tests\", 120 }, { \"failed\", 2 } } (both or none) adds a run to the page Checks (/checks); failed, else errors, else a red label makes it red; series 100 chars, 10 numbers with names of 40; 500 runs a series, 10,000 in all; clearing events keeps them; GET /api/plugin-series, GET /api/plugin-series/runs?plugin=&series=, DELETE /api/plugin-series?plugin=&series=, WebSocket plugin.run. Blocks: text, labels, keyvalue, table, code; colors gray, blue, green, yellow, red. Agent over MCP (/mcp): plugins_list, plugin_get, plugin_try (dry run on a caught event, nothing stored), plugin_examples (ready plugins inside the server), plugin_save (source or example), plugin_switch (last two off with MCP_PLUGIN_WRITE=false or MCP_READ_ONLY=true). REST: GET /api/plugins, GET/DELETE /api/plugins/{name}, POST /api/plugins {name, source, overwrite} or {example}, GET /api/plugin-examples, POST /api/plugins/{name}/on|off, POST /api/plugins/try {source|name, event}. Folder: PLUGINS_DIR / plugins.dir, empty = plugins next to the database file, else the user's settings folder; in Docker without a volume lost with the container: -v ./plugins:/plugins -e PLUGINS_DIR=/plugins. PLUGINS_ENABLED=false turns off. A saved file works from the next request, no restart. A failed plugin loses nothing: the request stays an http-dump with plugin_error {plugin, message}. Limits: JSON body 1 MB (4 MB with format any, since 2.25.0), XML body 4 MB, 500 ms per event, 128 MB memory, title 300 chars, 20 labels of 100, 50 blocks, 500 rows, 20 columns, 512 KB text. Time, memory or crash failures in a row pause the plugin 5 s, 30 s, 2 min, 10 min, the fifth stops it. Only POST/PUT requests without a named type (http-dump@host is left alone). Answer to the sender: reply = { status, headers, body } in the card (default 200, application/json). A plugin with a TCP port of its own (listen; may stand beside takes, not match; text or binary messages, replies): /config/plugin-ports. Ready plugins: eslint, github-actions, grafana, redis, redis-answers, reports, smpp, stripe, syslog, since 2.25.0 also agent-report, coverage, gitlab, job, k6; reports of tests and linters: /config/test-reports."
---

# Plugins (Lua)

A plugin turns the JSON or XML of any service into a readable card. Example: Stripe sends a webhook with about a hundred lines of JSON, and
you see «charge.succeeded», the amount and the card.

One plugin is one small file in [Lua](https://www.lua.org/), a simple scripting language. You do not have to know it: an
[AI agent](#let-an-ai-agent-write-it) can write the plugin for you.

Available since server `2.24.0`. There is nothing to turn on.

Looking for ideas? [What to do with plugins](/plugins/) has a page for each task, with a text to copy.

Want to see your test runs? A [ready plugin](/config/test-reports) shows them and keeps their history.

The data does not come over HTTP? A plugin can have [a port of its own](/config/plugin-ports).

## Let an AI agent write it

1. [Connect your agent](/config/mcp) to Buggregator, once:

   ```bash
   claude mcp add --transport http buggregator http://localhost:8000/mcp
   ```

2. Send the webhook to Buggregator: any path on port `8000` will do, for example `http://localhost:8000/webhooks/orders`.
   It shows up as an [HTTP dump](/config/http-dumps).
3. Open the request and press **Make a card**. Copy the sentence and give it to your agent.

No MCP? The agent can do the same with `curl`: give it [the instructions for agents](/plugins/for-agents).

The agent reads the request, writes the plugin, tries it on that request and saves it. The next webhook of this kind
comes as a card. The one you started from stays as it is.

You can also ask in your own words: «Look at the last request to `/webhooks/orders` in Buggregator and write a plugin
that shows the order number, the customer and the items».

## Write one by hand

Say your shop sends this:

```bash
curl -X POST http://localhost:8000/webhooks/orders \
  -H 'Content-Type: application/json' \
  -d '{
    "event": "order.paid",
    "order": {
      "id": 1042, "customer": "Anna", "total": 59.9, "currency": "EUR",
      "items": [{"name": "T-shirt", "qty": 2}, {"name": "Mug", "qty": 1}]
    }
  }'
```

This plugin makes a card of it:

```lua
return {
  api = 1,

  -- Which requests are mine?
  takes = {
    method = "POST",
    path = "/webhooks/orders",
    body = { ["order.id"] = true },
  },

  -- What to show?
  parse = function(req)
    local order = req.body.order

    local rows = {}
    for i, item in ipairs(order.items or {}) do
      rows[i] = { item.name, item.qty }
    end

    return {
      title = "Order #" .. order.id,
      labels = { { text = req.body.event, color = "green" } },
      blocks = {
        { type = "keyvalue", title = "Order", items = {
          { "Customer", order.customer },
          { "Total", string.format("%.2f %s", order.total, order.currency) },
        } },
        { type = "table", title = "Items", columns = { "Item", "Qty" }, rows = rows },
      },
    }
  end,
}
```

There are two ways to save it:

- **In the UI.** Open the request, press **Make a card**, then **By hand**. You get a small working plugin for this
  request, and the card changes while you type. Press **Save**.
- **As a file.** Put `orders.lua` into the [plugins folder](#where-plugins-are-kept).

It works from the next request, without a restart.

### Ready plugins

Some plugins are already inside the server. On the page **Plugins** they are under **Ready plugins**: press **Turn on**.

| Name | What it shows |
|------|---------------|
| `reports`, `eslint` | [runs of tests and linters](/config/test-reports), [security scanners](/plugins/security-scanners) |
| `job` | [how a cron job, a migration or a deploy ended](/plugins/job-result) |
| `agent-report` | [what an AI agent did](/plugins/agent-report) |
| `coverage` | [test coverage](/plugins/coverage) |
| `k6` | [a k6 load test](/plugins/load-test) |
| `gitlab` | [GitLab webhooks](/plugins/webhooks) |
| `stripe` | Stripe webhooks |
| `grafana` | Grafana alerts |
| `github-actions` | GitHub webhooks `workflow_run` |
| `syslog`, `redis`, `redis-answers`, `smpp` | what comes over [a port of their own](/config/plugin-ports#ready-examples) |

`job`, `agent-report`, `coverage`, `k6` and `gitlab` are there since server `2.25.0`.

From a terminal:

```bash
curl http://localhost:8000/api/plugins --json '{"example": "stripe"}'
```

From then on it is an ordinary file in your [plugins folder](#where-plugins-are-kept): change it, turn it off or delete it. An update
of the server does not change it. To take the text of the new server, send the same with `"overwrite": true`. This replaces your own
changes too; the old text stays among the versions. The
texts are also in [`examples/plugins`](https://github.com/buggregator/server/tree/master/examples/plugins) of the server
repository.

## The plugin file

The file name is the plugin's name: `orders.lua` is the plugin `orders`. Use small letters, digits, `-` and `_`, at most 64
characters, and begin with a letter or a digit. The name `try` is reserved.

The file returns a table:

| Key | Required | Meaning |
|-----|----------|---------|
| `api` | yes | The version of the plugin format. Write `1` |
| `takes` | this or `match` | Which requests are for this plugin |
| `match` | this or `takes` | A function for what `takes` cannot say. It gets the request and returns `true` or `false` |
| `parse` | yes | A function that gets the request and returns the card |

A plugin with [a port of its own](/config/plugin-ports) has `listen`. It may have `takes` too, but not `match`.

### `takes`: which requests

Every condition you write must hold.

| Key | Value | Example |
|-----|-------|---------|
| `format` | the format of the body: `"json"` (the default), `"xml"`, or `"any"` for both | `"xml"` |
| `method` | one method | `"POST"` |
| `path` | the path, as in [mock rules](/config/mock-server): `{name}` stands for one segment, `*` at the end for the rest | `"/webhooks/{shop}"` |
| `headers` | a header and its exact value, or `true`: the header is there | `{ ["x-github-event"] = "workflow_run" }` |
| `body` | a place in the JSON and its exact value, or `true`: it is there and not `null` | `{ object = "event", ["items.0.id"] = true }` |

`true` always means «is there». So `body = { livemode = true }` also takes `"livemode": false`. To take only the value
`true`, use `match`:

```lua
match = function(req) return req.body.livemode == true end,
```

When a plugin has both, `match` runs only if `takes` holds.

::: tip Prefer `takes`
Buggregator checks `takes` itself and does not start the plugin for other requests. A plugin with only `match` is asked
about every JSON request, and never about XML.
:::

Plugins are asked in the order of their names. The first one that takes the request makes the card.

### `req`: what the plugin gets

| Field | Meaning |
|-------|---------|
| `req.method`, `req.path` | `"POST"`, `"/webhooks/orders"` |
| `req.query` | query parameters, the first value of each |
| `req.headers` | headers, the first value of each. Names are in small letters: `req.headers["x-github-event"]` |
| `req.project` | the [project](/config/projects), `"default"` when the sender named none |
| `req.body` | the JSON as a Lua table. `null` is `nil`. A whole number too big for 64 bits is text. For XML see [below](#xml) |

Lua counts lists from 1: the first item is `req.body.items[1]`. In `takes` it is `items.0`.

You can use Lua's `string`, `table`, `math` and `utf8`, and three more functions:

- `json.encode(value)` gives JSON text with indents;
- `json.decode(text)` gives the value, or `nil` and a message when the text is not JSON;
- `xml.decode(text)` gives the outer element, or `nil` and a message when the text is not one XML document.

### XML

A plugin gets XML only when it asks for it with `format`. An element is a table:

| Field | Meaning |
|-------|---------|
| `name` | the name, without a namespace prefix |
| `attributes` | `{ id = "1042" }`, all values are text |
| `text` | the text directly inside |
| `children` | the list of elements inside |

`req.body` is the outer element. This plugin takes `<order id="1042"><item qty="2">T-shirt</item></order>`:

```lua
return {
  api = 1,
  takes = { format = "xml", method = "POST", path = "/orders", body = { name = "order" } },
  parse = function(req)
    local order = req.body
    local rows = {}
    for i, item in ipairs(order.children) do
      rows[i] = { item.text, item.attributes.qty }
    end
    return {
      title = "Order #" .. order.attributes.id,
      blocks = { { type = "table", title = "Items", columns = { "Item", "Qty" }, rows = rows } },
    }
  end,
}
```

Only UTF-8 is read, and nothing is loaded from outside the document. The limits are 100,000 elements and 200 levels.

### The card

| Field | Meaning |
|-------|---------|
| `title` | text. Without it the card has the plugin's name |
| `labels` | a list. Each one is a text, or `{ text = "live", color = "green" }` |
| `blocks` | a list of blocks, shown one under another |

Colors: `gray` (the default), `blue`, `green`, `yellow`, `red`.

| Block `type` | Fields |
|--------------|--------|
| `text` | `text` |
| `labels` | `labels`, as above |
| `keyvalue` | `items`: a list of `{ "Customer", "Anna" }` |
| `table` | `columns`: a list of names; `rows`: a list of rows, each a list of cells |
| `code` | `code`; `language`, for example `"json"` |

Every block can have a `title`. A text field also takes a number, `true`, `false` or `nil` (empty). Everything is shown as
plain text, HTML too.

To show a part of the JSON as it is:

```lua
{ type = "code", title = "Full order", language = "json", code = json.encode(req.body.order) }
```

### History

Since server `2.25.0`. One card says how one run went. To see many runs side by side, give the card two more fields:

```lua
return {
  title = "Import: 3 of 1200 rows failed",
  series = "Import",
  numbers = { { "rows", 1200 }, { "failed", 3 }, { "seconds", 8.5 } },
}
```

Each such card adds one run to «Import» on the page [**Checks**](/config/test-reports#history-of-runs), with a chart.

| Field | Meaning |
|-------|---------|
| `series` | the name of the thing you run again and again, at most 100 characters. `"shop: Import"` puts «Import» into the group «shop» |
| `numbers` | 1 to 10 pairs of a name and a number, in the order you want to see them. A name has at most 40 characters and is there once |

Write both or none. A card with only one of them is an error, and so is a number given as text: use `tonumber`.

Some names have a meaning:

| Name | Meaning |
|------|---------|
| `failed`, or without it `errors` | the run is red unless this is 0 |
| `warnings`, `problems` | above 0, they make a run yellow when `failed` or `errors` is there and 0 |
| `tests`, `skipped` | the page says «2 of 120 tests failed», «118 tests passed, 2 skipped» |
| `seconds` | a time |
| `percent` | shown with `%` |
| `p95` | a time in milliseconds |

Any other name is a plain number. Without `failed` and `errors` the color of the labels decides: a red label makes the run red.

- **Give every run the same names,** with 0 where there is nothing. A name that is left out is a gap in the chart.
- **A name in `series` that changes each time,** such as a date or an order number, makes a new history each time.
- Series of two plugins or two [projects](/config/projects) are separate, also when they have the same name.
- The newest 500 runs of a series are kept, and 10,000 runs in all. [More about that](/config/test-reports#how-long-it-is-kept).

Of the ready plugins, `reports`, `eslint`, `coverage`, `k6` and `job` do this. Server `2.24` knows neither field: the card comes as
usual, and `warnings` names them.

### Answer the sender

The sender of a caught request gets `{"status":true}`. To answer something else, add `reply` to the card:

```lua
return {
  title = "Order #" .. req.body.order.id,
  reply = {
    status = 201,
    headers = { ["X-Order"] = "accepted" },
    body = json.encode({ accepted = true }),
  },
}
```

All three are optional. `status` is 200 to 599, by default `200`. `body` is text, at most 1 MB. `Content-Type` is
`application/json` unless you name another. `Set-Cookie`, `Content-Length`, `Transfer-Encoding` and `Connection` are not
allowed. When the plugin fails, the sender gets `{"status":true}`.

## Where to see it

- **The cards** are in the feed with your other events, and in the menu under **Dumps › Plugins**. An open card also has the
  request as it was sent.
- **The plugins** are on the page **Plugins** (`/plugins`): what works and what does not, what each one takes, how many cards
  it made. There you can edit a plugin, turn it off, delete it, or go back to an earlier version. The last 10 texts of
  each plugin are kept.

## When a plugin fails

No request is lost. When a plugin fails on a request, the request is stored as an [HTTP dump](/config/http-dumps), and the
dump says which plugin failed and why. Here an order came without `total`:

```json
"plugin_error": {
  "plugin": "orders",
  "message": "orders.lua:26: bad argument #2 to format (number expected, got nil)"
}
```

The page **Plugins** shows the last error too, with **Copy for your AI agent**: a sentence that asks your agent to fix it.

**A slow plugin does not hold up the others.** Each plugin runs in a process of its own and has half a second for one
event. When it runs longer, takes too much memory or crashes, it is paused: for 5 seconds, then 30 seconds, 2 minutes and
10 minutes. After the fifth such failure in a row it is stopped. Its requests stay HTTP dumps meanwhile. To start it again,
change the file, turn the plugin on, or restart the server.

An ordinary mistake in the code, such as a missing field, does not pause the plugin.

### No card, and no error

| What you see | Why |
|--------------|-----|
| The request is an HTTP dump without `plugin_error` | No plugin took it. [Try](#try-a-plugin) the plugin on this request: the answer names the condition that did not hold |
| The same, and the address has `http-dump@` or the request has `X-Buggregator-Event` | The sender named the type itself. Plugins are not asked about such requests |
| The request is another type of event | A built-in module took it first. Plugins get only what no module knows |
| The request is not there at all | It was a `GET`: without a type, Buggregator stores only `POST` and `PUT` |
| The same, and the sender signs in with a user name and password (Basic Auth) | Buggregator reads the user name as the type of the event. Turn the sign-in off for this webhook. With the user name `http-dump` the request is stored, but as an HTTP dump: plugins are not asked |

## Where plugins are kept

Plugins are plain files in one folder, so you can keep them in git. The page **Plugins** names the folder.

| How the server runs | Folder |
|---------------------|--------|
| With a [database file](/config/database) | `plugins` next to it: `/data/plugins` for `/data/buggregator.db` |
| Without one, Linux | `~/.config/buggregator/plugins` |
| Without one, macOS | `~/Library/Application Support/buggregator/plugins` |
| Without one, Windows | `%AppData%\buggregator\plugins` |

To use your own folder:

```yaml
plugins:
  dir: ./buggregator-plugins   # or env PLUGINS_DIR
```

In the folder, `orders.lua` is on and `orders.lua.off` is off. Earlier versions are in `.history/`.

### Docker

::: warning Without a volume, plugins go away with the container
They survive `docker restart`, but not `docker rm`, a new image or a recreated Compose service.
:::

Mount a folder:

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -v ./plugins:/plugins -e PLUGINS_DIR=/plugins \
  ghcr.io/buggregator/server:latest
```

The same in Compose:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - 127.0.0.1:8000:8000
    environment:
      PLUGINS_DIR: /plugins
    volumes:
      - ./plugins:/plugins
```

If your database is already on a volume, you need nothing more: the plugins are next to it. The same goes for the
[Helm chart](/config/helm-chart) with its default storage.

You can mount the folder read-only (`./plugins:/plugins:ro`). The plugins work, but nobody can save or switch them.

## Who can change plugins

Whoever can open the page can save a plugin, and so can their AI agent.

A plugin cannot read files, use the network or start programs. Lua's `os`, `io`, `require`, `load`, `debug` and `print` are not
there. It sees one request at a time and keeps nothing between requests. A plugin can ask Buggregator to
[open a port](/config/plugin-ports#who-can-connect) for it.

| You want | Set |
|----------|-----|
| Agents only read and try plugins | `MCP_PLUGIN_WRITE=false` (`mcp.plugin_write`), or [read-only mode](/config/mcp#read-only-mode) |
| Nobody can change plugins | mount the folder read-only |
| No plugins at all | `PLUGINS_ENABLED=false` (`plugins.enabled`) |

The first line is for agents only: the page and the API can still save. With [SSO](/config/sso) on, they need a sign-in.

## Limits

| What | Limit |
|------|-------|
| Request | a JSON object or list, at most 1 MB (4 MB for a plugin with `format = "any"`, since `2.25.0`); [XML](#xml), at most 4 MB |
| Time for one event | 500 ms |
| Memory of a plugin | 128 MB |
| Events waiting for one plugin | 100, each at most 500 ms |
| Title | 300 characters |
| Labels | 20 in a list, 100 characters each |
| Blocks | 50 |
| Rows or items in a block | 500 |
| Columns | 20 |
| Text in one card | 512 KB |
| [History](#history) | name of a series 100 characters, 10 numbers; the newest 500 runs of a series and 10,000 in all |

A card over a limit is an error, nothing is cut without a word. Cut long texts yourself: `string.sub(text, 1, 200)`.

A plugin's process starts with the first request and ends after 5 minutes without one.

## MCP tools

| Tool | What it does |
|------|--------------|
| `plugins_list` | the plugins with their state, counters and last error |
| `plugin_get` | one plugin with its text and earlier versions |
| `plugin_try` | runs a plugin on a caught request, or on [bytes for a port](/config/plugin-ports#try-it-before-you-save-it), and returns the card, the reply or the error. Stores nothing |
| `plugin_examples` | the [ready plugins](#ready-plugins) and how to send to each |
| `plugin_save` | saves a plugin, your text or a ready one (`example`); it works from the next request, its port opens at once |
| `plugin_switch` | turns a plugin on or off |

The description of `plugin_try` holds the whole plugin format, so your agent needs no other instructions. No tool
deletes a plugin: do it on the page.

## API

| Call | What it does |
|------|--------------|
| `GET /api/plugins` | the list, the folder, and `kept`: `false` when the plugins go away with the container. A plugin with a port has [`listen`](/config/plugin-ports#api). `newer: true` (since `2.25.0`): a ready plugin with an unchanged text of an earlier server, which has a newer one now |
| `GET /api/plugins/{name}` | one plugin with `source` and `versions`; `?version=<id>` for an earlier text |
| `POST /api/plugins` | saves: `name`, `source`, `overwrite`. With `example` in place of `source` it saves a [ready plugin](#ready-plugins), `name` is then optional |
| `GET /api/plugin-examples` | the ready plugins: `name`, `title`, `about`, `source`, `added` |
| `POST /api/plugins/{name}/on`, `…/off` | turns it on or off |
| `DELETE /api/plugins/{name}` | deletes it; its text stays among the versions |
| `POST /api/plugins/try` | runs a plugin on a caught request or on [bytes for a port](/config/plugin-ports#try-it-before-you-save-it), stores nothing |

Save a file (with [jq](https://jqlang.org/)):

```bash
jq -n --rawfile source orders.lua '{name: "orders", source: $source, overwrite: true}' \
  | curl -X POST http://localhost:8000/api/plugins -H 'Content-Type: application/json' -d @-
```

A file that does not load is refused with `422`, and the old one goes on working. Without `overwrite` a name that is taken
gets `409`.

### Try a plugin

`<uuid>` is the id of a caught request, `name` is a saved plugin. Give `source` instead of `name` to try a text you have not
saved.

```bash
curl -X POST http://localhost:8000/api/plugins/try \
  -H 'Content-Type: application/json' \
  -d '{"name": "orders", "event": "<uuid>"}'
```

When the plugin does not take the request, `why` says what did not hold (`format`: the body is XML and the plugin takes JSON, or the other way round):

```json
{"taken": false, "why": "body.order.id", "card": null, "error": "", "warnings": [], "duration_ms": 0}
```

### Events

`GET /api/events?type=plugin` lists the cards. The `payload` has `plugin`, `title`, `labels`, `blocks` and `request`; a card with a
[history](#history) also `series` and `numbers`, here as `[{"name": "failed", "value": 3}]`.

### History {#history-api}

Since server `2.25.0`.

| Call | What it does |
|------|--------------|
| `GET /api/plugin-series` | all series, the one with the newest run first. `?project=` for one project |
| `GET /api/plugin-series/runs?plugin=&series=` | the runs of a series, newest first. `limit`: 100 by default, at most 500. A series that is not there gives an empty list |
| `DELETE /api/plugin-series?plugin=&series=` | deletes the history of a series, the events stay. `204`, or `404` when there is none |

The last two take `project` too; without it they mean `default`. A parameter that is unknown, empty or given twice is an error
`400`, and nothing is deleted.

```bash
curl -G http://localhost:8000/api/plugin-series/runs \
  -d plugin=reports --data-urlencode 'series=shop: PHPStan' -d limit=1
```

```json
{"runs": [{
  "event": "4f642499-a6e7-4d0a-841c-4176e4428fbe", "stored": true, "at": 1798709089812,
  "title": "PHPStan: 1 problem in 1 file", "labels": [{"text": "1 error", "color": "red"}, …],
  "numbers": [{"name": "problems", "value": 1}, {"name": "errors", "value": 1}, …]
}]}
```

`event` is the id of the card, and `stored` is `false` when that card is gone. `at` is in unix milliseconds. In the list of series each
one has `project`, `plugin`, `series`, `runs` (how many are kept) and `last`, its newest 30 runs in the same form.

**Over the WebSocket** the message `plugin.run` comes on the channel `events.project.<key>` when a run is stored, after the
`event.received` of the card:

```json
{"project": "default", "plugin": "reports", "series": "shop: PHPStan", "event": "4f642499-a6e7-4d0a-841c-4176e4428fbe"}
```

## A newer Buggregator

A plugin with `api = 1` goes on working after an update. Later versions may add new blocks, colors or fields. An older server
says so when it meets something it does not know:

- an unknown key in `takes`, block type or color is an error;
- any other unknown field does nothing and is listed in `warnings`.
