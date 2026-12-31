---
llms_description: "Traces section (/traces, menu «Traces»), since server 2.21.0: one list of traces from the Sentry SDK and OpenTelemetry (OTLP); trace page stays /sentry/traces/<id>. Filters in the URL (UI: Source, Status «Failed» = errors=1, Slower than, Service, Sort, Period): source=sentry|otel, q (route or transaction name), slower=100|500|1000|2000 ms, errors=1, sort=duration, service (the period is not in the URL). Views List | Map (service map). A row since 2.24.0: time, request, services, spans, duration, failed. Pause = key p or the last item of the menu (since 2.23.0, /config/navigation). One summary everywhere (list, trace page, exception header, MCP): span_count = spans + the root transaction; error_count = failed spans/transactions + exceptions + error/fatal logs of the trace; status error when error_count > 0. Waterfall axis runs to the latest span end, dashed mark «request ended at N ms», header Request 3.0 s. Trace views since 2.24.0: Request, Waterfall, Flame, Services (was Call graph), Sequence, Errors, Logs. Waterfall: click a row → span details (Overview, Attributes; OTel: Events, Links, Resource; self_time) with «Also about this span»: its errors, «N logs in this span» inline, Profile on the root. Event pages show «Same request» (tied by trace id) and «Around the same time» (a guess by time). API: GET /api/traces (= /api/sentry/traces; + has_errors=1, sort=recent|duration, page, limit 50 max 500; row status is now the summary status, the root's own status is root_status), GET /api/traces/{id} (+ summary), GET /api/traces/{id}/related (exceptions + logs of all sources, at most 200, logs_total; project; span_id narrows only the logs). List Duration (duration_ms) = the whole trace, first start to last span end; min_duration, «Slower than» and sort=duration go by the root transaction's duration, which can be shorter, GET /api/traces/known?ids= (max 200). Since 2.24.0: GET /api/traces?ids=a,b (rows of up to 100 given traces) and GET /api/related?uuid=|trace_id= (everything of one request: items tied by an id, nearby = only close in time to the start or the end of one of items and not from another host; each item has host when known; other_hosts, other_traces = left out; project, window_sec 2 max 300, limit 100 max 300). Since 2.25.0: since=<cursor> on /api/traces; GET /api/traces/wait (filters of the list, timeout, count); GET /api/traces/find (since, trace_id, project, service, source, name = whole root name with *, has_errors, n_plus_one, has_root, min_duration_ms, min_spans, spans = JSON {op,description,service_name,source,peer_type,is_error,attributes}, search, regex, from, to = time of the last change, order oldest|newest, limit 20 max 100; go on with meta.cursor while meta.has_more) and /api/traces/find/wait (without since only changes from now on); GET /api/traces/{id}/text (max_length 50000) and /spans (max_spans 300 max 2000), also without a root. MCP traces_list / trace_get (aliases of sentry_traces_list / sentry_trace_get)."
---

# Traces

A trace is the story of one request: which parts of your app it went through and how long each part took. Each part
is a **span**. Example: `POST /checkout` took 420 ms; 300 ms of it was one SQL query.

The **Traces** section shows the traces from the Sentry SDK and from OpenTelemetry in one list. Find the slow request
or the one that failed, and open it.

> Available since server `2.21.0`. Before, traces were a tab on the [Sentry](./sentry.md) page.

## Send traces

From either source, or both:

- **Sentry SDK.** Set the trace sample rate to `1.0`, or traces are sampled away. Laravel, `.env`:

  ```dotenv
  SENTRY_LARAVEL_DSN=http://sentry@127.0.0.1:8000/1
  SENTRY_TRACES_SAMPLE_RATE=1.0
  ```

  Other frameworks and languages: [Sentry](./sentry.md#configuration).

- **OpenTelemetry.** Point the OTLP exporter at Buggregator:

  ```dotenv
  OTEL_SERVICE_NAME=checkout
  OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:8000
  OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
  ```

  gRPC on port `4317` works too, since server 2.23.0. gRPC, the Collector and projects: [OpenTelemetry](./opentelemetry.md).

Open **Traces** in the menu, or go to `http://127.0.0.1:8000/traces`. While the list is empty, it shows the guide **Send your first
trace** with the setup for the OTel SDK, the OTel Collector and the Sentry SDKs, filled in with your host and port. Where the menu item sits depends on the
[menu layout](./navigation.md).

## The list

One row per trace. Example: `01:21:45 · POST /checkout · checkout, payments · 3 spans · 118 ms · 2 failed`. From left to
right:

- when it started;
- the request: the method and the route;
- the services the trace went through;
- how many spans it has;
- how long the whole trace took, from its first start to the end of its last span.
  [Work after the response](#work-after-the-response) counts too;
- how many errors it has, when there are any.

**List** and **Map** at the top switch between this list and a map of your services. On a wide screen, **Show a trace beside
the list** opens the trace you click in a [panel](./navigation.md) on the right.

Search and filters are in one line above the list:

- **Search**: a part of the route or the transaction name.
- **Source**: All, Sentry or OTel.
- **Failed**: only traces with a failed span, an exception or an error log.
- **Slower than**: 100 ms, 500 ms, 1 s or 2 s. It looks at the request (the root transaction), not at the whole trace.
- **Service**: only the traces this service took part in. Pick one from the list or type its name.
- **Period**: the last hour, the last 24 hours, … all time.

**Sort** puts the newest or the slowest request first.

Example: a request took 1 s, and its queued job ended 2 s later. The row shows 3 s. **Slower than** 2 s leaves the
trace out, and **Slowest first** places it by 1 s.

New traces come in by themselves. Press <kbd>p</kbd> to hold the list still: see
[Pause live updates](./navigation.md#pause-live-updates).

The page address keeps the filters, for example `/traces?source=otel&slower=500&errors=1&sort=duration`. Send it to a
colleague, and their list has the same filters. The period is not part of the address.

## One summary everywhere

The span and error counts are the same in the list, on the trace page and in [MCP](#for-ai-assistants):

- **Spans**: every span of the trace, the root transaction included.
- **Errors**: failed spans and transactions, plus exceptions with this trace id, plus logs of level `error` or
  `fatal` with this trace id.
- **Status**: `error` when there is at least one error. Otherwise the status of the root transaction.

Example: a request with 12 spans, one failed SQL span and one exception shows `12 spans` and `2 errors`.

## The trace page

Click a row. The trace opens on the [Request timeline](./request-timeline.md): everything the request did on one time
scale. The other views:

| View | What it shows |
|---|---|
| **Waterfall** | the spans one under another, each as a bar on the time scale |
| **Flame** | the spans as stacked bars: the wider, the longer |
| **Services** | which service called which, and where the time went, by service and by operation |
| **Sequence** | the calls between services in order |
| **Errors**, **Logs** | the trace's errors and its logs from every source |

Before server 2.24.0, **Flame** was called **Flame graph** and **Services** was **Call graph**.

### Work after the response

Some spans end after the response went out: a queued job, a mail sent at shutdown. The waterfall then runs to the
end of the last span. A dashed line marks where the request ended, and the note under the waterfall says when.

### Span details

In the **Waterfall**, click a row. The details of the span open under it. A click in **Services** and **Show in waterfall** in
**Flame** lead to the same place.

- **Overview**: ids, kind, status, start, duration and **self time** (the span's own time, without its children).
- **Attributes**: everything the SDK sent with the span. OpenTelemetry spans also have **Events**, **Links** and
  **Resource**.
- **Also about this span**: the span's own errors, and its own logs: **N logs in this span** opens them right there. The
  root span links to its [profile](./sentry-profiles.md), if there is one.

## The same request on other pages

Since server 2.24.0, every event page shows on its right side what belongs together:

- **Same request**: the trace, errors, logs, mail and HTTP calls that carry the same trace id. Example: an error on checkout
  lists the mail «Your payment did not go through» that the same request sent.
- **Around the same time**: what only came in at about the same moment. It is a guess, and the page says so.

With tracing on, errors, traces and the logs of Sentry and OpenTelemetry have a trace id by themselves. Mail and Monolog lines have
one only when your app adds it. An HTTP call needs it in a header; Laravel's `Http::` client adds that by itself when Sentry
tracing is on. How to add it:

- to a mail: [Request timeline](./request-timeline.md#logs-mails-and-http-dumps);
- to a Monolog line: [Logs](./logs.md#all-lines-of-one-request);
- where the id goes for each signal: [Send the trace id](./mcp.md#send-the-trace-id).

The same data over HTTP: [`GET /api/related`](#everything-about-one-request).

## Logs and errors of a trace

All logs of a trace, from Monolog, Sentry and OpenTelemetry, are on the [Logs](./logs.md) page:
`/logs?trace=<trace id>&window=all`. A log line with a stored trace has a link back to it.

## API

The same data over HTTP. `/api/traces` and `/api/sentry/traces` are the same calls.

```bash
# slowest traces with errors from OpenTelemetry, last 24 hours
curl 'http://127.0.0.1:8000/api/traces?source=otel&has_errors=1&sort=duration&window=24h'

# one trace with its spans and its summary
curl 'http://127.0.0.1:8000/api/traces/5b8efff798038103d269b633813fc60c'

# the trace's exceptions and its logs from every source
curl 'http://127.0.0.1:8000/api/traces/5b8efff798038103d269b633813fc60c/related'
```

| Endpoint | What it does |
|---|---|
| `GET /api/traces` | Traces, one row per trace. Filters: `project`, `environment`, `release`, `source` (`sentry` or `otel`), `service` (any span of the trace), `name` (the root transaction name contains it, any case), `min_duration` (ms, of the root transaction), `has_errors=1`, `sort` (`recent` or `duration`, of the root transaction), `from`, `to`, `window`, `page`, `limit` (50, at most 500) |
| `GET /api/traces/{id}` | One trace: its root transaction, spans, errors, N+1 findings and `summary` |
| `GET /api/traces/{id}/related` | `exceptions` and `logs` of the trace; logs from Monolog, Sentry and OpenTelemetry, newest first, at most 200; `logs_total` counts them all. Filters: `project`; `span_id` keeps only the logs of one span (exceptions stay those of the whole trace) |
| `GET /api/traces/known?ids=a,b` | Which of the given trace ids have a stored trace, at most 200 ids: `{"known": ["a"]}` |

Since server 2.24.0, `GET /api/traces?ids=a,b` lists only the given traces, at most 100. An id that is not stored has no
row. The other filters still apply.

Since server 2.24.0, each row and the single trace have `has_root`: `true` once the root transaction (the one without a
parent span) has arrived. While it is `false`, the request may still be running. It stays `false` when whatever started
the trace does not send its own spans to Buggregator, and goes back to `false` when retention deletes the root before the
rest of the trace.

Each row and each `summary` has `span_count`, `error_count`, `failed_spans`, `exceptions`, `error_logs` and `status`.

::: warning Changed in 2.21.0
In a list row, `status` is now the summary status (`error` when the trace has errors). The root transaction's own
status moved to `root_status`.
:::

Since server 2.25.0, `/api/traces` takes `since` with a [cursor](/guides/testing#the-cursor): only traces that got a span, a
transaction or an error after it. `GET /api/traces/wait` waits for such a trace. It takes the filters of the list, without
its page and sort, and `timeout` and `count` as [the wait for events](/guides/testing#wait-for-an-event).

### Find traces

Since server 2.25.0. `GET /api/traces/find` looks deeper than the list: into the spans, for repeated queries, and at traces
whose root transaction has not arrived. Example: every checkout that asked MySQL:

```bash
curl -G http://127.0.0.1:8000/api/traces/find \
  --data-urlencode "name=POST /checkout*" \
  --data-urlencode 'spans={"op":"db*","attributes":{"db.system":"mysql"}}'
```

```json
{
  "data": [
    {
      "trace_id": "5b8efff798038103d269b633813fc60c",
      "transaction_name": "POST /checkout",
      "status": "error",
      "duration_ms": 600,
      "services": ["shop"],
      "span_count": 7,
      "error_count": 2,
      "n_plus_one_count": 1,
      "…": "…"
    }
  ],
  "meta": {"cursor": "2026-12-30T20:53:44.336685Z~ef653367.9.9.9", "has_more": false}
}
```

| Parameter | What it does |
|---|---|
| `since` | Only traces that changed after this cursor or time |
| `trace_id`, `project` | Exact. Repeated: any of them |
| `service` | A service that took part, `*` for any characters. Repeated: any of them |
| `source` | `sentry` or `otel` |
| `name` | The whole name of the root transaction, in any case, `*` for any characters. On `/api/traces` it is a part of the name |
| `has_errors`, `n_plus_one` | `true`: only traces with errors, only traces with a repeated query |
| `has_root` | `true`: the root transaction has arrived. `false`: not yet |
| `min_duration_ms`, `min_spans` | The whole trace took at least this long, has at least this many spans |
| `spans` | JSON, an object or a list of them. Each object must fit one span of the trace: `op`, `description`, `service_name`, `source`, `peer_type`, `is_error`, `attributes` |
| `search` | Words in the names, status messages, attributes and events of the spans. With `regex=true` it is a regular expression |
| `from`, `to` | When the trace last changed: unix seconds, ISO 8601, or back from now (`5m`, `1w`). `to=2026-12-31` takes in the whole day, in UTC |
| `order`, `limit` | `oldest` (the default) starts with the trace that changed least recently, `newest` with the latest. `limit` is 20, at most 100 |

While `meta.has_more` is `true`, pass `meta.cursor` as the next `since`. One call looks for up to 5 seconds. So on a large
database `has_more` can come with few rows, or with none: go on the same way.

`GET /api/traces/find/wait` takes the same filters, without `order` and `limit`, and waits until `count` traces fit (1 by
default). Without `since` it sees only what changes from now on. `/api/traces/wait` without `since` answers with a stored
trace at once.

### Read one trace

Since server 2.25.0, for a trace with or without a root transaction:

```bash
# text to read: repeated queries, errors, then the tree of spans
curl http://127.0.0.1:8000/api/traces/5b8efff798038103d269b633813fc60c/text

# an object for code, with a flat list of spans
curl http://127.0.0.1:8000/api/traces/5b8efff798038103d269b633813fc60c/spans
```

The text starts with what matters most:

```text
trace 5b8efff798038103d269b633813fc60c, 7 spans, service shop, source otel, project default, status error, updated at 2026-12-30T20:53:43.261Z

findings, the heaviest first:
- n_plus_one: 6 spans, 120.00 ms in total, in transaction "POST /checkout", from /app/Cart.php:42, first id:0000000000000001
  SELECT * FROM items WHERE id = ?

errors, the newest first:
- RuntimeException: Payment failed, event a4368d5df88c44759c8311e6aee2eb80
```

`/text` is cut after 50,000 characters (`max_length`). `/spans` gives the 300 earliest spans (`max_spans`, at most 2000), and
`spans_omitted` says when there were more. Both take `project`.

### Everything about one request

Since server 2.24.0. One call finds everything that belongs to one request: exceptions, transactions, failed spans, logs,
HTTP calls, mail, SMS, dumps and profiles. Start from any event or from a trace:

```bash
curl 'http://127.0.0.1:8000/api/related?uuid=<event uuid>'
curl 'http://127.0.0.1:8000/api/related?trace_id=5b8efff798038103d269b633813fc60c'
```

The answer has two lists, each sorted by time:

- `items` belong to the request: they carry its trace id.
- `nearby` only happened at about the same time: within two seconds of the start or the end of one of `items`. They may
  be unrelated. What came from another machine or belongs to another trace is left out and counted in `other_hosts` and
  `other_traces`. A request that began over an hour before that time is not listed, even if it was still running.

```json
{
  "trace_ids": ["5b8efff798038103d269b633813fc60c"],
  "items": [
    {"kind": "transaction", "id": "…", "title": "http.server POST /checkout", "matched_by": "trace", "offset_ms": -800, "…": "…"},
    {"kind": "exception", "type": "sentry", "id": "…", "title": "CheckoutFailed: payment not saved", "is_error": true, "matched_by": "anchor", "offset_ms": 0, "…": "…"}
  ],
  "nearby": [
    {"kind": "dump", "type": "var-dump", "id": "…", "title": "cart", "matched_by": "time", "offset_ms": -200, "…": "…"}
  ],
  "counts": {"transaction": 1, "exception": 1},
  "nearby_counts": {"dump": 1},
  "…": "…"
}
```

An item with `type` is a stored event, and `id` is its uuid. `host` is the machine the item came from. Mail, HTTP calls
and variable dumps do not say it.

| Parameter | What it does |
|---|---|
| `uuid` or `trace_id` | Where to start. Give exactly one |
| `project` | Read only this project. Without it `items` come from every project the trace went through, and `nearby` from the same projects |
| `window_sec` | How many seconds before and after each of `items` to look for `nearby`: 2 by default, at most 300. `0` turns `nearby` off |
| `limit` | Most items in both lists together: 100 by default, at most 300 |

When a request took longer than 10 minutes, `nearby` is looked for around one moment only: the event you started from, or
the likely cause of the failure.

An unknown uuid or trace gives `404`. Mail, Monolog lines and HTTP calls carry a trace id only when your app or its
HTTP client sends it: see [Send the trace id](./mcp.md#send-the-trace-id).

## For AI assistants

The [MCP](./mcp.md) tools `traces_list` and `trace_get` read traces from both sources. They are the same tools as
`sentry_traces_list` and `sentry_trace_get`, under shorter names. Their span and error counts follow the
[summary](#one-summary-everywhere) above. To read the logs of a trace, call `logs_list` with its `trace_id`: see
[Logs › For AI assistants](./logs.md#for-ai-assistants).

Since server 2.25.0 `traces_wait` waits until a trace arrives. It takes the filters of [Find traces](#find-traces): see
[MCP](./mcp.md#wait-for-a-trace).

Since server 2.23.0 `service_map_get` returns the service map, and `debug_correlate` puts a trace, its logs, mail, HTTP
calls and dumps on one timeline: see [MCP](./mcp.md#one-failure-all-signals).

## Limits

- Trace links in the feed and on log lines show only when the trace is stored. An error arrives before its
  transaction; the link shows up once the transaction is in.
- OTLP over gRPC needs server 2.23.0 or newer; older servers take OTLP over HTTP only.
