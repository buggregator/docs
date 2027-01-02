---
llms_description: "MCP (Model Context Protocol) server for AI agents. Since 2.24.0 on by default at /mcp of the main port, no setup: claude mcp add --transport http buggregator http://localhost:8000/mcp; codex mcp add buggregator --url http://localhost:8000/mcp; Cursor: url in ~/.cursor/mcp.json. MCP_ENABLED=false = no MCP; MCP_READ_ONLY=true = only look; MCP_AUTH_TOKEN = Bearer token (401 without); give the agent the name of a variable, not the token: claude mcp add ... --header 'Authorization: Bearer ${BUGGREGATOR_MCP_TOKEN}' (single quotes), codex --bearer-token-env-var BUGGREGATOR_MCP_TOKEN, Cursor ${env:BUGGREGATOR_MCP_TOKEN}; SSO on without a token: 403 mcp_token_required. Pages of other sites always get 403. State: GET /api/settings, key mcp {state on|off|token_required, path, auth none|token, read_only}. MCP_ENABLED=true also opens the old way: Unix socket (default, buggregator mcp) or MCP_TRANSPORT=http on MCP_ADDR :8001; before 2.24.0 these are the only ways and MCP is off by default. Available tools: events_list (feed filters host/env/user/channel/level/release/tag/trace/exclude_host), events_facets, event_get, event_delete, sentry_event, vardump_get, profiler_summary, profiler_top, profiler_call_graph; with the Xdebug proxy on, xdebug_sessions, xdebug_location, xdebug_stack, xdebug_variables, xdebug_property, xdebug_eval (allow_eval only), xdebug_breakpoints, and with allow_control (default true; a session without an IDE) xdebug_wait, xdebug_step, xdebug_continue, xdebug_stop, xdebug_breakpoint_set, xdebug_breakpoint_remove; mock server: mock_rules_list, mock_rule_get, mock_rule_preview, mock_requests_list, mock_template_helpers, and (mcp.mock_write, default true, env MCP_MOCK_WRITE) mock_rule_create, mock_rule_update, mock_rule_delete, mock_rule_from_request, mock_import_openapi, mock_group_delete, since 2.24.0 mock_services_list and mock_openapi_operations (popular services, see /config/mock-services); HTTP proxy (since 2.23.0): proxy_rules_list, http_dump_export, and with mcp.mock_write proxy_rule_create, proxy_rule_update, proxy_rule_delete, http_dump_replay (also needs http_replay not off). Read-only mode (since 2.15.0; mcp.read_only, env MCP_READ_ONLY, default false; everywhere): removes event_delete, the eight mock write tools (since 2.24.0; six before), smtp_rule_create/update/delete, proxy_rule_create/update/delete, http_dump_replay and xdebug_wait/step/continue/stop/breakpoint_set/breakpoint_remove/eval even when mock_write, allow_control or allow_eval are true; a call to a removed tool fails with unknown tool. Lua plugins (since 2.24.0, see /config/plugins): plugins_list, plugin_get, plugin_try (dry run on a caught event, or on text/hex/bytes for a plugin with a port, see /config/plugin-ports; its description holds the plugin format), and with mcp.plugin_write (default true, env MCP_PLUGIN_WRITE) plugin_save, plugin_switch; read-only mode removes these two. Queue jobs: queue_jobs. Sentry traces (since 2.17.0, read-only; since 2.21.0 also named traces_list and trace_get, Sentry + OpenTelemetry, span_count includes the root, error_count = failed spans + exceptions + error/fatal logs, row status = summary status, root_status = root's own, errors carry span_id, related_log_count from every source): sentry_traces_list (project, name = root transaction name contains, any case; min_duration_ms = root transaction; n_plus_one = only traces with N+1 groups, newest 1000 traces scanned; window 15m/1h/24h/7d; limit 20, max 100) and sentry_trace_get (trace_id required, project, max_spans 300 max 2000 cuts only the span tree; returns root transaction, span tree with op/description/start_offset_ms/duration_ms/error/origin, N+1 groups query/count/total_ms/origin/3 example span ids, errors with exception_value and frame {file,line,function} of the top in_app frame (else the last frame; full stack via sentry_event uuid=error id), queue job attempts, log count). Logs (since 2.21.0, read-only): logs_list — one stream of Monolog, Sentry and OpenTelemetry logs; source, level, channel, service, trace_id, span_id, search (every word in message or attribute values, «quoted» phrase), project, window, limit 50 max 200; returns data + total. Xdebug traces: xdebug_traces, xdebug_trace_summary, xdebug_trace_calls, xdebug_trace_call. Since 2.23.0, all read-only: smtp_list (to, from, subject_contains, since, project, limit 20 max 100; returns cursor), smtp_get (uuid, include_html, max_chars 8000 max 100000), smtp_wait (same filters, timeout_sec 20 max 30; found true/false; pass smtp_list's cursor as since), smtp_extract (uuid, code_pattern; links + codes), http_list (method, host, path_contains, status, min_status, is_proxy, project, since, limit), http_get (uuid, max_body_chars 8000 max 200000), ray_list (color, label, project, limit), sms_list (to, gateway, since, project, limit), service_map_get (project, window 15m/1h/24h/7d/all, default 1h), debug_correlate (exactly one of uuid, trace_id, request_id min 6 chars, at; window_sec 5 max 300, 0 = off; project; limit 100 max 300; returns timeline with matched_by anchor/trace/request_id/time, likely_cause, other_traces, omitted, truncated = a read hit its cap of 300 feed events or 200 rows per Sentry kind, failures kept first, counts too low: narrow window_sec or project; trace over 10 min: window goes around the uuid event, else the likely cause). Trace id on signals: Monolog extra.trace_id or context.trace_id; mail and HTTP calls: sentry-trace, traceparent or X-Trace-Id header. Resources with subscriptions (at most one notice per second each): buggregator://projects, buggregator://events/recent. SMTP mock rules: smtp_rules_list, and with mock_write smtp_rule_create, smtp_rule_update, smtp_rule_delete. LLM calls (since 2.23.0, read-only, module genai): genai_chats_list (calls that continue each other as one chat), genai_chat_get (id of the chat or of any call; offset, limit 50 max 200; per call link first|next|retry|fork, new_messages, output), genai_calls_list, genai_call_get, genai_stats. traces_wait (since 2.25.0, read-only): waits for traces that change after since and match; since = meta.cursor of traces_list (since 2.25.0) or of an earlier traces_wait, RFC 3339 or unix seconds, default the start of the call; trace_id, project, source, service, name (whole name, * wildcard; in traces_list a part), has_root, has_errors, n_plus_one, min_duration_ms (whole trace), min_spans, spans (list of span conditions), from, to, search, regex, count 1 max 100, timeout_sec 20 max 30; returns data, timed_out, meta.cursor, meta.has_more. Other MCP servers and MQTT (since 2.25.0, read-only): mcp_problems, mcp_calls, mcp_call, mcp_servers, mcp_wait (see /config/mcp-debugger), mqtt_messages, mqtt_connections, mqtt_topics (see /config/mqtt). Tool count since 2.25.0: 72 by default, 84 with the Xdebug proxy, 85 with allow_eval (2.24.0: 63, 75, 76) (2.23.0: 55, 67, 68). Integration with Claude Code, Cursor, and other MCP-compatible clients."
---

# Configuration — MCP (Model Context Protocol)

Your AI agent (Claude Code, Codex, Cursor and others) can look into Buggregator itself: errors, mail, logs, dumps,
requests, profiles. You ask «why does the checkout fail?», and the agent reads the error instead of asking you to paste
it. It works over [MCP](https://modelcontextprotocol.io/), a common way to give agents tools.

## Connect an agent {#integration-with-ai-assistants}

Since server 2.24.0 there is nothing to turn on. The agent connects to `/mcp` at the address of the page. The command
is the same for the binary, Docker and Windows. The server needs no restart, so the events you caught stay.

An older server? See [Before 2.24.0](#before-2-24-0).

You want to see what your agent says to *other* MCP servers? That is the [MCP Debugger](/config/mcp-debugger).

The page has the line ready, with the address of your server: open a section, for example **Sentry**, press
the book icon (**How to connect**) at the top and scroll down to **Connect an agent**. In a section with no events the
**How to connect** button is in the middle. The home page with no events shows it too.

Since server 2.25.0 the log has the command too, right after the start:

```
level=INFO msg="open Buggregator in a browser" url=http://127.0.0.1:8000
level=INFO msg="connect an AI agent over MCP" command="claude mcp add --transport http buggregator http://127.0.0.1:8000/mcp"
```

In a container the server does not know which port you published. If it is not `8000`, put yours into the address. With a
[token](#token) set, the command has a place for it, never the token itself.

### Claude Code

```bash
claude mcp add --transport http buggregator http://localhost:8000/mcp
```

Run it in the folder of your app: it counts for that folder only. Add `--scope user` to have Buggregator in every
project. Then start a new session and ask: «Show me the latest errors in Buggregator».

To share the connection with your team, put it into `.mcp.json` in the project:

```json
{
  "mcpServers": {
    "buggregator": {
      "type": "http",
      "url": "http://localhost:8000/mcp"
    }
  }
}
```

### Codex

```bash
codex mcp add buggregator --url http://localhost:8000/mcp
```

It counts for every folder. Then start a new session.

### Cursor

Press **Add to Cursor** on the page: Cursor opens and asks before it adds the server. Or put it into
`~/.cursor/mcp.json` yourself (`.cursor/mcp.json` in a project for that project only):

```json
{
  "mcpServers": {
    "buggregator": {
      "url": "http://localhost:8000/mcp"
    }
  }
}
```

### Other clients

Any client that speaks MCP over HTTP (Streamable HTTP) takes the address `http://localhost:8000/mcp`.

### Which address to use

Take the address you open the page by and add `/mcp`. Examples: `http://localhost:8000/mcp`,
`http://192.168.1.20:8000/mcp`, `https://bugs.example.com/mcp`. In Docker the published port `8000` is enough, MCP
needs no port of its own.

## Who can use it

Whoever can open the page can connect an agent. An agent can do what the page can: read events, delete them, change mocks
and rules, send a captured request again. So MCP gives no new rights, but on a shared server you may want less:

| You want | Set |
|----------|-----|
| Agents only look | `MCP_READ_ONLY=true`, see [Read-only mode](#read-only-mode) |
| Agents need a token | `MCP_AUTH_TOKEN=my-secret-token`, see [Token](#token) |
| No MCP at all | `MCP_ENABLED=false` |

The same in `buggregator.yaml`:

```yaml
mcp:
  read_only: true
  auth_token: my-secret-token
  # enabled: false     # no MCP at all
```

A variable wins over the file. Restart the server after a change.

**Pages of other sites cannot use `/mcp`.** They get `403`, also when you list the site in `cors_origins` or set
`allowed_hosts` to `*`. Agents are not browsers: they connect by any host name, and you do not add it to `ALLOWED_HOSTS`.

### Token

With `MCP_AUTH_TOKEN` set, an agent must send the header `Authorization: Bearer <token>`. Without it the server answers
`401`. The page never shows the token, only a place for it.

Keep the token in an environment variable, and give the agent only the **name** of the variable. Then the token is not
in the agent's config. Set the variable where the agent runs, for example with this line in `~/.bashrc` or `~/.zshrc`
(then open a new terminal):

```bash
export BUGGREGATOR_MCP_TOKEN=my-secret-token
```

An app you start from the dock or the menu, such as Cursor, may not see this variable. Then start it from a terminal.

Claude Code:

```bash
claude mcp add --transport http buggregator http://localhost:8000/mcp \
  --header 'Authorization: Bearer ${BUGGREGATOR_MCP_TOKEN}'
```

Keep the single quotes. In double quotes the shell puts the token itself into the config.

To share the connection with your team, add `--scope project`: the command writes `.mcp.json`, with the name of the
variable and no token, and everyone sets the variable on their own machine. A server from `.mcp.json` shows
`Pending approval` until you run `claude` in that folder and approve it.

Codex:

```bash
codex mcp add buggregator --url http://localhost:8000/mcp --bearer-token-env-var BUGGREGATOR_MCP_TOKEN
```

Cursor:

```json
{
  "mcpServers": {
    "buggregator": {
      "url": "http://localhost:8000/mcp",
      "headers": { "Authorization": "Bearer ${env:BUGGREGATOR_MCP_TOKEN}" }
    }
  }
}
```

### With SSO on

With [SSO](/config/sso) on, `/mcp` is closed until you set `MCP_AUTH_TOKEN`: without a token MCP would be a way around the
sign-in. Until then it answers `403` with the code `mcp_token_required`.

There is one token for all agents. Give it only to people who may read and delete all events. In the [Helm chart](/config/helm-chart)
it is `mcp.authToken`.

## An agent does not connect

| What you see | Why | What to do |
|--------------|-----|------------|
| `Needs authentication`, or `401` | The server has a token, and the agent sent none or a wrong one | Add the [token](#token) |
| Claude Code: `Server rejected the configured Authorization header (HTTP 401)` | The token is wrong, or the variable is not set. If it is not set, `claude mcp list` also warns `Missing environment variables: BUGGREGATOR_MCP_TOKEN` | Set the [variable](#token) where Claude Code runs, then start it again |
| Claude Code: `Pending approval` | The server comes from `.mcp.json` of the project, and you have not approved it yet | Run `claude` in that folder and approve it |
| `Needs authentication`, or `403` with `mcp_token_required` | SSO is on and no token is set on the server | Set `MCP_AUTH_TOKEN`, then add the token to the agent |
| `Failed to connect`, and a request to `/mcp` shows up among the HTTP dumps | MCP is off (`MCP_ENABLED=false`), or the server is older than 2.24.0 | Remove the setting, or update |
| The same, and the address ends with `/mcp/` | The path is exactly `/mcp` | Remove the last slash |

`GET /api/settings` says how `/mcp` stands:

```json
{"mcp": {"state": "on", "path": "/mcp", "auth": "none", "read_only": false}}
```

- `state`: `on`, `off`, or `token_required` (SSO is on and no token is set);
- `auth`: `none` or `token`.

Since server 2.24.0 a request to `/mcp` is no longer captured as an [HTTP dump](/config/http-dumps), unless MCP is off.

## Socket and a port of its own

You need this only for an old setup. `MCP_ENABLED=true` opens one more way in,
beside `/mcp`. `MCP_TRANSPORT` picks which one. Without `MCP_ENABLED=true` neither is open.

| Variable | Default | Description |
|----------|---------|-------------|
| `MCP_ENABLED` | not set | Not set: `/mcp` only. `true`: also the socket or the port below. `false`: no MCP at all |
| `MCP_TRANSPORT` | `socket` | `socket` or `http` |
| `MCP_SOCKET_PATH` | `/tmp/buggregator-mcp.sock` | The socket file, for `socket` |
| `MCP_ADDR` | `:8001` | The address, for `http`. `:8001` means all network interfaces |

The [token](#token) works on the port too. The socket asks for no token: keep it on your machine. Read-only mode works
everywhere.

**Socket.** The agent starts `buggregator mcp`, which connects to the socket of the running server. Not on Windows.

```bash
MCP_ENABLED=true buggregator
claude mcp add buggregator -- buggregator mcp
```

`buggregator` must be on your `PATH`; else give the full path.

**Port.** The address for the agent is then `http://localhost:8001/mcp`:

```yaml
mcp:
  enabled: true
  transport: http
  addr: 127.0.0.1:8001
  auth_token: my-secret-token
```

### Before 2.24.0

On an older server MCP is off, and there is no `/mcp` on port `8000`. Turn on the socket or the port as above. In Docker
use the port:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:2.23.1
    ports:
      - 127.0.0.1:8000:8000
      - 127.0.0.1:8001:8001    # MCP
    environment:
      MCP_ENABLED: "true"
      MCP_TRANSPORT: http
```

```bash
claude mcp add --transport http buggregator http://localhost:8001/mcp
```

These connections keep working after an update to 2.24.0.

## Read-only mode

Since server v2.15.0. Read-only mode lets an AI agent look at your events but not change anything. The agent can
read errors, dumps, profiles, mock rules and paused debug sessions. It cannot delete events, edit mock rules or step
through code.

Use it when you give Buggregator to an agent that should only investigate. Example: a harnsy agent that reaches
Buggregator as an MCP connection.

```yaml
mcp:
  read_only: true
```

| Variable | Default | Description |
|----------|---------|-------------|
| `MCP_READ_ONLY` | `false` | `true` removes every tool that changes data or drives a debug session |

It works on `/mcp`, the socket and the port. These tools are removed:

| Area | Removed tools |
|------|---------------|
| Events | `event_delete` |
| HTTP proxy | `proxy_rule_create`, `proxy_rule_update`, `proxy_rule_delete`, `http_dump_replay` |
| Mock server | `mock_rule_create`, `mock_rule_update`, `mock_rule_delete`, `mock_rule_from_request`, `mock_services_list`, `mock_openapi_operations`, `mock_import_openapi`, `mock_group_delete` |
| SMTP mock rules | `smtp_rule_create`, `smtp_rule_update`, `smtp_rule_delete` |
| Plugins | `plugin_save`, `plugin_switch` |
| Xdebug | `xdebug_wait`, `xdebug_step`, `xdebug_continue`, `xdebug_stop`, `xdebug_breakpoint_set`, `xdebug_breakpoint_remove`, `xdebug_eval` |

A removed tool is not in the tool list. A call to it fails with `unknown tool`. All other tools stay, including
`mock_rule_preview` (it runs a rule on a sample request and saves nothing) and the Xdebug tools that read a paused
session.

Read-only mode wins over the other switches. With `read_only: true` the tools above are gone even when
`mcp.mock_write`, `xdebug.allow_control` or `xdebug.allow_eval` is `true`.

When others can reach the server, add a [token](#token) too.

## Available Tools

MCP clients can use the following tools to query Buggregator data. Since server 2.25.0 there are 72 by default, 84 with
the [Xdebug proxy](#xdebug) on and 85 with `xdebug.allow_eval` too.

### Event Management

| Tool | Description |
|------|-------------|
| `events_list` | List events with optional filtering by type and project. Returns metadata (uuid, type, timestamp, project) without payloads. Supports `limit` parameter (default 20, max 100). |
| `events_facets` | List the values events can be filtered by (machines, environments, users, channels, levels, releases, tags) with counts. `events_list` takes them as `host`, `env`, `user`, `channel`, `level`, `release`, `tag`, `trace` and `exclude_host`: see [Feed Filters](./feed-filters.md). |
| `event_get` | Get a complete event by UUID, including the full payload. |
| `event_delete` | Delete an event by UUID. Since server 2.24.0 an unknown UUID is an error, `event not found: <uuid>`, and a deleted event leaves the open pages at once. Removed in [read-only mode](#read-only-mode). |

### Sentry

| Tool | Description |
|------|-------------|
| `sentry_event` | Get structured details of a Sentry error: message, severity, exception chain with stack traces, environment, platform. Returns clean, AI-friendly data. |
| `queue_jobs` | [Queue jobs](./queues.md) seen through Sentry tracing. Without `id`: jobs, newest first, filtered by `queue`, `job`, `status` (`ok`, `failed`, `retried`), `window`, `project`, `limit` (50, max 500). With `id`: one job's attempts, the error of each failed attempt and the request that dispatched it. Each error has a `frame`: `file`, `line` and `function` of the top frame in your own code (`in_app`; with no `in_app` frames, the last frame); for the full stack call `sentry_event` with the error's id as `uuid`. |
| `sentry_traces_list` | Sentry [traces](./request-timeline.md), newest first, one row per trace: root transaction name, op, status, duration of the whole trace, span and error counts, services, `n_plus_one_groups`. Filters: `project`, `name` (the root transaction name contains it, any case), `min_duration_ms` (the root transaction took at least this long), `n_plus_one` (only traces with an N+1 query group; looks at the newest 1000 traces), `window` (`15m`, `1h`, `24h`, `7d`), `limit` (20, max 100). Since server 2.17.0. |
| `sentry_trace_get` | One trace by `trace_id` (required): the root transaction, the span tree (op, description, `start_offset_ms`, `duration_ms`, error, `origin` file:line when the SDK sent it), N+1 groups (query, count, `total_ms`, origin, 3 example span ids), the errors of the trace (each with `exception_value`, the message, and a `frame`: `file`, `line`, `function` of the top frame in your own code, else the last frame; full stack: `sentry_event` with the error's id as `uuid`), the queue job attempts in it, the number of logs. `project` keeps only that project's part of a distributed trace; `max_spans` (300, max 2000) cuts only the span tree. Since server 2.17.0. |
| `traces_list`, `trace_get` | The same tools as `sentry_traces_list` and `sentry_trace_get`, under neutral names: they read [traces](./traces.md) from the Sentry SDK and OpenTelemetry. Since server 2.21.0. |
| `traces_wait` | Waits until a trace arrives that fits, see [Wait for a trace](#wait-for-a-trace). Read-only. Since server 2.25.0. |

Since server 2.21.0 the trace tools count spans and errors the same way as the [Traces](./traces.md#one-summary-everywhere)
page. `span_count` now includes the root transaction, and `error_count` adds failed spans, exceptions and
`error`/`fatal` logs of the trace. A list row has `status` (the summary status, `error` when there are errors) and
`root_status` (the root transaction's own status). Each error of `trace_get` has its `span_id`. `related_log_count` counts the trace's logs from every source: Monolog, Sentry and OpenTelemetry.

#### Wait for a trace

Since server 2.25.0 an assistant can run your code and wait for the trace it leaves, instead of asking for the list again
and again:

1. `traces_list`, and keep `meta.cursor` of its answer.
2. Run the code.
3. `traces_wait` with that cursor as `since`:

```json
{
  "since": "2026-12-30T20:53:42.712432Z~ef653367.2.9.9",
  "name": "POST /checkout",
  "has_root": true,
  "spans": [{ "op": "db*", "attributes": { "db.system": "mysql" } }]
}
```

A trace comes in parts, and it counts once all of the filter fits. So the filter is what to wait for: `has_root: true`
means that the request is done.

The filters are those of [`/api/traces/find`](./traces.md#find-traces), with one value each for `trace_id`, `project` and
`service`. `name` is the whole name here, with `*` for any characters; in `traces_list` it is a part of the name. `count`
is 1, at most 100. `timeout_sec` is 20, at most 30.

The answer has the traces in `data`, and `meta.cursor` to go on from. When the time is up, `timed_out` is `true`, and
`data` has what came. To wait longer, call again with the new cursor. Then read a trace with `trace_get`.

### Logs

| Tool | Description |
|------|-------------|
| `logs_list` | All [logs](./logs.md) in one stream, newest first: Monolog records, Sentry logs and OpenTelemetry logs. Each row has `source`, `level` (`trace`, `debug`, `info`, `warn`, `error`, `fatal`; Monolog's own name in `level_name`), `body`, `channel` or `service_name`, `trace_id` and `span_id` when known, `timestamp`, `attributes`. Filters: `source`, `level` (comma lists), `channel`, `service`, `trace_id` (all logs of one request), `span_id`, `search` (every word, in the message or a value of the attributes; `"quoted text"` is one phrase), `project`, `window` (`15m`, `1h`, `24h`, `7d`), `limit` (50, max 200). Returns `data` and `total`. Read-only. Since server 2.21.0. |

### Mail

The mail Buggregator's [SMTP server](./smtp.md) caught. Read-only. Since server 2.23.0.

| Tool | Description |
|------|-------------|
| `smtp_list` | Caught mail, newest first, without bodies: `uuid`, `time`, `from`, `to`, `subject`. Filters: `to`, `from` (address or name contains the text, any case), `subject_contains` (case matters), `since`, `project`, `limit` (20, max 100). Also returns `cursor`, the server's time now: pass it as `since` later to see only newer mail. |
| `smtp_get` | One mail by `uuid`: addresses, subject, text and the attachment list. A mail with no text version gets text made from its HTML (`text_from_html: true`). `include_html` adds the HTML source. `max_chars` cuts the text and the HTML, each to this many bytes (8000, max 100000). |
| `smtp_wait` | Waits until a matching mail arrives. Same filters as `smtp_list`, without `limit`. `timeout_sec`: 20, max 30. Returns `found: true` with the `message`, or `found: false` when the time is up. |
| `smtp_extract` | All links and codes of one mail by `uuid`. A code is 4 to 8 digits in a row; for other codes pass `code_pattern`, a [Go regular expression](https://pkg.go.dev/regexp/syntax). |

Example: [test a mail](#example-test-a-mail).

### HTTP requests

Requests Buggregator captured: [HTTP dumps](./http-dumps.md), calls your app made through the
[HTTP proxy](./http-proxy.md) and requests to the [mock server](./mock-server.md). Read-only. Since server 2.23.0.

| Tool | Description |
|------|-------------|
| `http_list` | Requests, newest first, without headers and bodies: `method`, `host`, `path`, and when known `status`, `duration_ms`, `error`, `trace_id`. Filters: `method`, `host` and `path_contains` (contain the text, any case), `status`, `min_status` (`400` = every call answered with an error; a call that got no answer has `error` and no `status`, so this filter skips it: find it with `is_proxy: true`), `is_proxy` (`true` = only proxied calls, `false` = the rest), `project`, `since`, `limit` (20, max 100). |
| `http_get` | One request by `uuid`: headers, query, body and files. A proxied call also has its `response`; the mock server's answer is under `mock`. `max_body_chars` cuts each body to this many bytes (8000, max 200000); `body_total_bytes` then gives the full size. |

### Ray and SMS

Read-only. Since server 2.23.0.

| Tool | Description |
|------|-------------|
| `ray_list` | [Ray](./ray.md) dumps, newest first: `label`, `color`, `origin` (file:line) and the dumped values as plain text, long ones cut. Filters: `color`, `label` (contains the text, any case), `project`, `limit` (20, max 100). Full payload: `event_get`. |
| `sms_list` | [SMS](./sms.md) your app sent, newest first, with the whole text. `warnings` lists fields the gateway would have refused. Filters: `to` (the number contains the text), `gateway` (for example `twilio`), `since`, `project`, `limit` (20, max 100). Returns `cursor`, like `smtp_list`. |

### LLM calls

Calls your app made to OpenAI, Anthropic, Gemini, Ollama and compatible servers: [LLM Inspector](./llm-inspector.md).
Read-only. Since server 2.23.0.

| Tool | Description |
|------|-------------|
| `genai_chats_list` | [Chats](./llm-inspector.md#chats), the last active first: how each began, its last answer, number of calls and errors, models, tokens, cost and time. The filters of `genai_calls_list`. A chat is listed when one of its calls matches: `matched_calls` says how many do. |
| `genai_chat_get` | One chat by `id` (its own or that of any of its calls) as a conversation, oldest call first. Each call has only what is new in it, and `link`: `first`, `next`, `retry` or `fork`. `offset` and `limit` (50, max 200) count calls; `meta.total` is how many there are. |
| `genai_calls_list` | Calls, newest first: model, start of the prompt and of the answer, tokens, `cost_usd`, `duration_ms`, `ttft_ms` (time to the first token), number of tool calls, error. Filters: `project`, `provider`, `model`, `trace_id`, `conversation_id`, `chat_id`, `service`, `window` (`15m`, `1h`, `24h`, `7d`), `errors` (`true` = only failed calls), `query` (text in the conversation or the error), `limit` (20, max 500). `null` tokens or cost: not known. |
| `genai_call_get` | One call by `id`, with its whole conversation: messages, tool definitions, request settings, the answer with its reasoning and tool calls. |
| `genai_stats` | Totals, overall and by model: calls, errors, tokens, cost, p50 and p95 of the duration and of the time to the first token. The filters of `genai_calls_list`, without `query` and `limit`. With `trace_id`: what one request cost. |

### Other MCP servers

Calls of agents to the MCP servers you connected to the [MCP debugger](./mcp-debugger.md). Read-only. Since server 2.25.0.

| Tool | Description |
|------|-------------|
| `mcp_problems` | What went wrong: servers that did not start, failed calls counted together, open and slow calls, guesses. Start here. Filters: `server`, `since`, `project`, `limit` (20, max 100). |
| `mcp_calls` | Calls, newest first: server, tool, state, error, time, the beginnings of the arguments and the answer. Filters: `server`, `tool`, `state`, `query`, `run`, `since`, `project`, `limit` (20, max 100). Returns `cursor` for `mcp_wait`. |
| `mcp_call` | One call by `id`: arguments, answer, and `inside`, what the server sent to Buggregator during the call. |
| `mcp_servers` | The servers with their state. With `server`: its tools and, for a program, its last starts with stderr. With `tool` too: the input schema. |
| `mcp_wait` | Waits until a call is over: `server`, `tool`, `state`, `since` (the `cursor` of `mcp_calls`), `timeout_sec` (15, max 60). |

### MQTT

What went between your apps and the [MQTT](./mqtt.md) broker, Buggregator itself or your own. Read-only. Since server 2.25.0.

| Tool | Description |
|------|-------------|
| `mqtt_messages` | Messages, newest first: who published each, what the broker answered, who got it. Start here when a message did not arrive. Filters: `topic` (also with `+` and `#`), `client`, `query`, `since`, `project`, `limit` (20, max 100). With `id`: one message whole. |
| `mqtt_connections` | Clients, those with trouble first, with their subscriptions. With `client`: why its connections broke, what was refused, and its talk with the broker. |
| `mqtt_topics` | Topics with the last message and the number of connected clients that listen. |

### Service map

| Tool | Description |
|------|-------------|
| `service_map_get` | Which services call which, from Sentry and OpenTelemetry [traces](./traces.md). `nodes` are services, databases, caches, queues and external hosts; `edges` are the calls between them. Both have request and error counts, `error_rate`, average and p95 duration. Each edge has up to three example traces, failed ones first: open one with `trace_get`. Inputs: `project`, `window` (`15m`, `1h`, `24h`, `7d`, `all`; default `1h`). Read-only. Since server 2.23.0. |

### One failure, all signals

| Tool | Description |
|------|-------------|
| `debug_correlate` | What else happened around one failure, as one timeline: exceptions, failed spans, requests, logs, HTTP calls, mail, SMS, variable dumps, Ray dumps and profiles. Read-only. Since server 2.23.0. |

Give it exactly one starting point:

| Input | Start from |
|-------|------------|
| `uuid` | an event of any type |
| `trace_id` | a trace |
| `request_id` | an id your app puts into its signals: an `X-Request-Id` header, a log context field, a Sentry tag. At least 6 characters |
| `at` | a moment, when you have no id: RFC 3339 or unix seconds |

These inputs are optional:

| Input | Default | Meaning |
|-------|---------|---------|
| `window_sec` | `5`, max `300` | Also take what happened this many seconds before and after. `0` = only what is tied by an id |
| `project` | — | Only this project. Without it, items tied by an id come from every project. Items matched by time come from the projects of the tied ones plus `default`; when you start from `at`, or all tied items are in `default`, from every project |
| `limit` | `100`, max `300` | Timeline items to return. `omitted` says how many were left out |

Each item of the `timeline` has `matched_by`, which says how sure the link is:

| `matched_by` | Meaning |
|--------------|---------|
| `anchor` | the event you started from |
| `trace` | same trace id: the same request |
| `request_id` | the id was found in it: the same request |
| `time` | only happened close in time; it may be unrelated |

When a trace is known, items of other traces are left out; `other_traces` counts them. `likely_cause` is the earliest
failure among the best matches. It is a starting point, not a verdict.

When too much happened, the answer has `truncated: true`. One read takes at most 300 events of the feed. It also takes,
per trace, 200 each of exceptions, requests, failed spans and logs, and from the time window 200 requests and 200 logs.
Failures are kept first. `counts` are then too low: narrow `window_sec` or `project`.

In a long trace, over 10 minutes, `window_sec` does not cover the whole trace. It is counted from the event you started
from (`uuid`). With `trace_id` or `request_id` it is counted from the likely cause, or from the start of the trace when
nothing failed.

`request_id` is a text search. It looks through the newest 5,000 events, 2,000 transactions and 5,000 logs.

Example: [one failed request](#example-one-failed-request).

#### Send the trace id

Buggregator can tie a signal to a request only when the signal carries the trace id. Errors, spans and logs from the
Sentry SDK or OpenTelemetry have it when tracing is on. For the rest your app must send it:

| Signal | Where to put the trace id |
|--------|---------------------------|
| Monolog logs | `extra.trace_id` or `context.trace_id` ([processor example](./logs.md#all-lines-of-one-request)) |
| Mail, HTTP calls | a `sentry-trace`, `traceparent` or `X-Trace-Id` header |

`X-Trace-Id` holds the trace id alone, 32 hex digits. Example: `X-Trace-Id: 771a43a4192642f0b136d5159a501700`.

Without the id, a mail or a log can still appear on the timeline, but only with `matched_by: time`. The exceptions: you
start from it, or from a `request_id` it carries.

### VarDumper

| Tool | Description |
|------|-------------|
| `vardump_get` | Get a variable dump with HTML stripped for clean AI consumption. Returns variable type, label, and plain text representation. |

### Profiler

| Tool | Description |
|------|-------------|
| `profiler_summary` | Quick overview: total CPU/wall time/memory, slowest function, biggest memory consumer, most called function. |
| `profiler_top` | Top functions sorted by metric (cpu, wt, mu, pmu, ct, and their exclusive variants). Returns inclusive and exclusive metrics with percentages. |
| `profiler_call_graph` | Filtered call graph showing function relationships. Use `threshold` and `percentage` to control which nodes are shown. |

### HTTP proxy

Rules of the [HTTP proxy](/config/http-proxy#proxy-rules-fake-answers-delays-broken-connections), and
[replay and export](/config/http-dumps#send-a-request-again) of captured requests. Since server 2.23.0.

| Tool | Description |
|------|-------------|
| `proxy_rules_list` | The rules in matching order: config rules first (read-only), then stored ones. |
| `http_dump_export` | Captured requests (`uuids`, up to 100) as `format` `curl`, `http` or `har`. Captured credentials are included. |
| `proxy_rule_create` | Makes the proxy answer, delay or break matching calls. The rule works at once and stays until deleted. |
| `proxy_rule_update` | Changes a stored rule; only the given fields change. |
| `proxy_rule_delete` | Deletes a stored rule. |
| `http_dump_replay` | Sends a captured request again, as it was or with another `url`, `method`, `headers` or `body`. A real request with the captured credentials: a `POST` may charge or delete something again. |

The last four are on by default. `mcp.mock_write: false` and [read-only mode](#read-only-mode) remove them.
`http_replay: off` removes `http_dump_replay` alone.

Example: ask the agent "Make Stripe answer 429 and check that checkout tries again". It calls `proxy_rule_create`:

```json
{ "host": "api.stripe.com", "path": "/v1/*", "status": 429, "headers": { "Retry-After": "30" } }
```

### Mock server

Tools for the [mock server](/config/mock-server) rules. Details and an example flow:
[Response templates → MCP tools](/config/mock-templates#mcp-tools-for-ai-agents).

| Tool | Description |
|------|-------------|
| `mock_rules_list` | The rules in matching order: config rules first (read-only), then stored ones. |
| `mock_rule_get` | One rule with its full body. |
| `mock_rule_preview` | Runs a rule against a sample request without saving it: status, headers, body, `matched`, `error`. |
| `mock_requests_list` | Requests the mock server got, newest first, with the rule that answered. |
| `mock_template_helpers` | Template helpers and fake data generators with their parameters. |
| `mock_rule_create` | Creates a rule. |
| `mock_rule_update` | Changes a stored rule; only the given fields change. |
| `mock_rule_delete` | Deletes a stored rule. |
| `mock_rule_from_request` | Creates a rule from a captured request (e.g. one that got `404`). |
| `mock_services_list` | [Popular services](/config/mock-services) (Stripe, OpenAI, PayPal…) that can be imported by id (since 2.24.0). |
| `mock_openapi_operations` | Lists the operations of a spec or a service, to choose from; stores nothing (since 2.24.0). |
| `mock_import_openapi` | Imports an OpenAPI 3.0/3.1 spec or a popular service: one rule per operation, in one group. |
| `mock_group_delete` | Deletes all stored rules of a group. |

The last eight change rules or prepare an import. They are on by default; `mcp.mock_write: false` (env `MCP_MOCK_WRITE=false`) leaves
only the first five. [Read-only mode](#read-only-mode) removes them too.

```yaml
mcp:
  enabled: true
  mock_write: false
```

The [SMTP mock rules](./smtp-mock-rules.md#mcp) have their own tools: `smtp_rules_list`, and with `mcp.mock_write` on
`smtp_rule_create`, `smtp_rule_update` and `smtp_rule_delete`.

### Plugins

[Plugins](/config/plugins) are small Lua files that turn JSON or XML of any service into event cards. Since server 2.24.0.

| Tool | Description |
|------|-------------|
| `plugins_list` | The plugins with their state, what each one takes, counters and the last error. |
| `plugin_get` | One plugin with its text and earlier versions. |
| `plugin_try` | Runs a plugin's text on a caught request, or on bytes for a plugin [with a port](/config/plugin-ports): the card and the reply, or why there is none. Stores nothing. Its description holds the plugin format. |
| `plugin_examples` | The [ready plugins](/config/plugins#ready-plugins) inside the server, for example for [test and linter reports](/config/test-reports), and how to send to each. |
| `plugin_save` | Saves a plugin, a text or a ready one (`example`). It works from the next request, its port opens at once. |
| `plugin_switch` | Turns a plugin on or off. |

`mcp.plugin_write: false` (env `MCP_PLUGIN_WRITE=false`) and [read-only mode](#read-only-mode) remove the last two of these. With
`plugins.enabled: false` there are none of them.

Example: ask the agent "Look at the last webhook in Buggregator and write a plugin that shows it as a card".

### Xdebug

With the [Xdebug proxy](/config/xdebug) on (`xdebug.enabled: true`), MCP clients also get these tools. The first
six read a paused session, `xdebug_breakpoints` lists breakpoints; only `xdebug_eval` (off unless `xdebug.allow_eval: true`) runs code. While an IDE drives
the session, stepping and continuing stay in the IDE.

| Tool | Description |
|------|-------------|
| `xdebug_sessions` | List debug sessions, including ones closed in the last 10 minutes. A session can be read only while it is paused (state `break`). |
| `xdebug_location` | Current file and line, the function it is in, and the source lines around it. |
| `xdebug_stack` | The call stack, one frame per level; `0` is the current frame. |
| `xdebug_variables` | Variables of a frame: locals by default (`context_id` `1` = superglobals, `2` = constants). Arrays and objects show their first level. |
| `xdebug_property` | One variable or property by its full name (`$user`, `$user->address`, `$items[0]`) with its children. Long strings up to 64 KB. |
| `xdebug_eval` | The value of a PHP expression in the current frame. Present only with `xdebug.allow_eval: true`: the code really runs inside the debugged request. |
| `xdebug_wait` | Waits until a session pauses (up to 60 s). |
| `xdebug_step` | One step (`mode` `over`, `into`, `out`); waits for the next pause and returns where the script stopped. |
| `xdebug_continue` | Runs to the next breakpoint or `xdebug_break()`; same answer as `xdebug_step`. |
| `xdebug_stop` | `mode` `detach` (default, the script runs to the end) or `stop` (ends the request now). |
| `xdebug_breakpoints` | The saved breakpoints; with `session_id`, their state and hit count in that session. |
| `xdebug_breakpoint_set` | Saves a breakpoint: `file` + `line`, or `exception`; `condition` only with `allow_eval`. |
| `xdebug_breakpoint_remove` | Removes a saved breakpoint by `id`. |

`xdebug_wait`, `xdebug_step`, `xdebug_continue`, `xdebug_stop`, `xdebug_breakpoint_set` and
`xdebug_breakpoint_remove` drive a session that has no IDE ([Debug without an IDE](/config/xdebug#debug-without-an-ide)).
They are left out with `xdebug.allow_control: false`; stepping is refused while an IDE drives.
[Read-only mode](#read-only-mode) removes them and `xdebug_eval`.

`session_id` can be left out when exactly one session is paused. More in [Xdebug → MCP tools](/config/xdebug#mcp-tools).

### Xdebug Trace

Uploaded function traces ([Xdebug Trace](/config/xdebug-trace)). Since server v2.8.0.

| Tool | Arguments | Returns |
|------|-----------|---------|
| `xdebug_traces` | `project`, `limit` (20, max 100) | Traces, newest first: `uuid`, project, name, url, script, duration (s), peak memory (bytes), calls, depth, `truncated` |
| `xdebug_trace_summary` | `uuid` | Totals, the 20 functions with the most self time, the 20 slowest calls with their `offset` |
| `xdebug_trace_calls` | `uuid`, `parent`, `from`, `query`, `limit` (50, max 200) | No `parent`: top-level calls. `parent=<offset>`: its direct callees. A non-null `next`: call again with `from=next` and the same `parent`. `query`: calls whose function or file contains the text (case ignored), each with `path` (callers, top-down) |
| `xdebug_trace_call` | `uuid`, `offset` | One call (arguments, return value, incl/self time, memory change) and its first 50 direct callees. A non-null `from`: get the rest with `xdebug_trace_calls` and the `parent` and `from` of this answer |

### Example: test a mail

The agent checks that "Forgot password" sends a working link and code:

1. `smtp_list` with `limit: 1`. Keep the `cursor`, for example `2026-12-22T20:29:15.027484Z`.
2. Trigger the action: submit the "Forgot password" form for `alice@example.com`.
3. `smtp_wait` with that cursor as `since`:

   ```json
   { "since": "2026-12-22T20:29:15.027484Z", "to": "alice@example.com", "timeout_sec": 30 }
   ```

   Without `since`, an older mail that matches comes back at once. On `found: false`, call it again with the same
   `since`.
4. `smtp_extract` with the `uuid` of the message:

   ```json
   {
     "codes": ["482913"],
     "links": [
       { "url": "https://shop.example.com/reset?token=abc&user=7", "text": "Reset", "source": "html" }
     ],
     "subject": "Reset your password",
     "uuid": "df3cb196-5b90-4647-80dc-13e71920e8bb"
   }
   ```

### Example: one failed request

A checkout failed and you have its trace id. Call `debug_correlate`:

```json
{ "trace_id": "771a43a4192642f0b136d5159a501700" }
```

The answer, shortened:

```json
{
  "likely_cause": {
    "kind": "exception",
    "title": "RuntimeException: Payment gateway timeout",
    "matched_by": "trace"
  },
  "timeline": [
    { "offset_ms": 0, "kind": "transaction", "title": "http.server POST /checkout", "is_error": true, "matched_by": "trace" },
    { "offset_ms": 996, "kind": "mail", "title": "Reset your password → alice@example.com", "matched_by": "trace" },
    { "offset_ms": 1000, "kind": "exception", "title": "RuntimeException: Payment gateway timeout", "is_error": true, "matched_by": "trace" },
    { "offset_ms": 1002, "kind": "sms", "title": "+5678: code 1234", "matched_by": "time" }
  ]
}
```

The mail belongs to the failed request. The SMS only came at the same moment.

To read an item in full, use the tool for its `kind`:

| `kind` | Tool |
|--------|------|
| `exception` | `sentry_event` |
| `transaction`, `span` | `trace_get` with the item's `trace_id` |
| `log` | `logs_list` |
| `http` | `http_get` |
| `mail` | `smtp_get` |
| `dump` | `vardump_get` |
| `profile` | `profiler_top` |
| others | `event_get` |

### Example Usage in Claude Code

Once connected, you can ask your AI assistant things like:

- "Show me the latest Sentry errors"
- "What's the stack trace for this exception?"
- "Analyze the profiling data and find the slowest functions"
- "What value was dumped in the last VarDumper event?"
- "Request the password reset, wait for the mail and open its link"
- "What else happened around this error?"

## Resources

Since server 2.23.0. MCP resources are read-only pages that a client can read without calling a tool:

| Resource | Content |
|----------|---------|
| `buggregator://projects` | Projects with the number of stored events, in total and per type |
| `buggregator://events/recent` | The 20 newest events: `uuid`, `type`, `time`, `project`. Read one with `event_get` |

A client can subscribe to both. Buggregator then sends a notice (`notifications/resources/updated`) when events are
stored or deleted, at most one per second for each resource. The notice has no data: read the resource again.
