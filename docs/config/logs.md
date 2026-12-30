---
llms_description: "Logs screen (/logs, menu «Logs»), since server 2.14.0 for Monolog; since 2.21.0 one stream of Monolog records, Sentry logs and OpenTelemetry (OTLP) logs. Screen: search (every word, any order; «quoted» = one phrase; in the message and in values of context/extra/attributes, not keys; case-insensitive for Latin letters only), Source filter (Monolog, Sentry, OpenTelemetry, with counts), level chips trace/debug/info/warn/error/fatal with counts (Monolog WARNING→warn, NOTICE→info, CRITICAL/ALERT/EMERGENCY→fatal; old level names in links still work), one Channel / service picker, period (default 1h), chart error vs other, live, row shows time, level, source, channel or service, message; since 2.23.0 pause = key p or the last item of the menu (/config/navigation); «trace →» only for a stored trace; details: context/extra or attributes, «All lines of this request», Copy line. URL: ?q=&source=&level=&channel=&service=&window=&trace=. API: GET /api/logs (source, level comma lists, else 400; channel, service, trace_id, span_id — drops Monolog, search (same as the screen), project, from/to/window, page, limit 100 max 500) → {data:[{source,id,level,level_name,body,channel,service_name,trace_id,span_id,timestamp,project,attributes}],meta}; GET /api/logs/facets → {source,level,channel,service} counts, a facet ignores its own filter; GET /api/logs/histogram?bucket=60 → {bucket,data:[{t,total,error}]}, empty buckets left out, at most 1440. Live: Monolog as event.received, Sentry/OTel as sentry.stored kinds [log]. Monolog trace id from extra.trace_id or context.trace_id. Since 2.25.0 /api/logs also takes since=<cursor>, order=oldest (go on with meta.cursor while meta.has_more), match (regular expression, not with search), lines have time (unix seconds); GET /api/logs/wait: the same filters without the page, timeout 15s max 60s, count 1-100, 408 when nothing came. MCP logs_list (since 2.21.0, read-only): the same stream and filters, search, window 15m/1h/24h/7d, limit 50 max 200, newest first, total. Old Monolog-only API /api/events/preview?type=monolog&q= (every word, also channel and context/extra keys, first 4 KB) still works; MCP events_list query + trace (Monolog only)."
---

# Logs Screen

The Logs screen shows all your logs as one stream, like `tail -f` with search. Monolog records, Sentry logs and
OpenTelemetry logs land in the same list. Find the line you need, see how many errors came in the last minutes, and
open all lines of the same request.

> Available since server `2.14.0` for Monolog. Since server `2.21.0` the stream also holds Sentry and
> OpenTelemetry logs.

Open **Logs** in the menu, or go to `http://127.0.0.1:8000/logs`. Where the menu item sits depends on the
[menu layout](./navigation.md).

## Send logs

From any of these, or all of them:

| Source | Set up |
|---|---|
| **Monolog** | `SocketHandler` with the JSON formatter: [Monolog](./monolog.md) |
| **Sentry** | logs turned on in the SDK (JS `enableLogs`, Python `LoggingIntegration()` in 3.x, `enable_logs` in 2.x): [Sentry](./sentry.md) |
| **OpenTelemetry** | the OTLP logs exporter: over HTTP to `http://127.0.0.1:8000/v1/logs`, or over gRPC to `http://127.0.0.1:4317` (since server 2.23.0): [OpenTelemetry](./opentelemetry.md) |

## What is on the screen

- **Search.** Type words, and only lines that contain every word stay, in any order. Put words in double quotes to
  find them as one phrase. The search looks in the message and in the values of the line's data: `context` and
  `extra` for Monolog, attributes for Sentry and OpenTelemetry. It does not look in the keys. Examples:
  - `card declined` finds `Declined: card 4242` and `Card declined by bank`.
  - `"card declined"` finds `Card declined by bank`, but not `Declined: card 4242`.
  - `failed 1042` finds `Payment failed` when its context is `{"order_id": 1042}`: the key `order_id` is not searched, its value is.

  Upper or lower case does not matter for Latin letters: `Error` finds `error`, but `Ошибка` does not find `ошибка`.
- **Source.** **All**, **Monolog**, **Sentry** or **OpenTelemetry**, each with its number of lines.
- **Levels.** One chip per level with the number of lines, for example `Error 12`. Click one to see only that level, and
  click more to add them. Levels are the same for all
  sources: Trace, Debug, Info, Warn, Error, Fatal. Monolog's `WARNING` is Warn, `NOTICE` is Info, and `CRITICAL`,
  `ALERT` and `EMERGENCY` are Fatal; the line keeps its own level name.
- **Channel / service.** One list with the Monolog channels (`payments`, `db`…) and the services of Sentry and
  OpenTelemetry logs (`checkout`…).
- **Time.** The last hour by default. Pick another period, up to **All time**.
- **Chart.** Lines per minute, errors apart from the rest (wider bars for long periods). A spike of error bars is a
  burst of errors.
- **Live stream.** New lines appear as they come. Press <kbd>p</kbd> to read in peace: see
  [Pause live updates](./navigation.md#pause-live-updates).
- **A line.** Its time, level, source, channel or service, and message. Click it to see its details: `context` and
  `extra` for Monolog, attributes for Sentry and OpenTelemetry. **Copy line** copies it.

The page address keeps the view, for example `/logs?q=order+failed&source=monolog&level=error&channel=payments&window=3h`.
Send it to a colleague, and they see the same lines.

## All lines of one request

A line with a trace id has two links:

- **All lines of this request**, in the line's details, shows only the lines with the same trace id, from every source, over all time.
- The **trace** link at the end of the line opens the request's [trace](./traces.md). It shows only when the trace is stored. There the
  [Request timeline](./request-timeline.md) shows the log next to the queries, mails and errors of the same request.

Sentry and OpenTelemetry logs carry the trace id by themselves. Monolog does not: Buggregator reads it from
`extra.trace_id` or `context.trace_id`, so add a processor in your app. With the Sentry PHP SDK and Monolog 3:

```php
use Monolog\LogRecord;
use Sentry\SentrySdk;

$logger->pushProcessor(function (LogRecord $record): LogRecord {
    $span = SentrySdk::getCurrentHub()->getSpan();
    if ($span !== null) {
        $record->extra['trace_id'] = (string) $span->getTraceId();
    }

    return $record;
});
```

Without a trace id, everything else on the screen works; the two links are just not there.

## API

Since server `2.21.0` the screen reads one stream API:

```bash
# errors and warnings from Monolog and OpenTelemetry with "timeout" in the message
curl 'http://127.0.0.1:8000/api/logs?source=monolog,otel&level=warn,error&search=timeout&window=1h'

# all logs of one request, every source
curl 'http://127.0.0.1:8000/api/logs?trace_id=771a43a4192642f0b136d5159a501700&window=all'

# counts per source, level, channel and service
curl 'http://127.0.0.1:8000/api/logs/facets?window=1h'

# lines per minute
curl 'http://127.0.0.1:8000/api/logs/histogram?bucket=60&window=1h'
# {"bucket":60,"data":[{"t":1795341600,"total":4,"error":1}]}
```

| Parameter | What it does |
|---|---|
| `source` | `monolog`, `sentry`, `otel`; several with commas. Another value → `400` |
| `level` | `trace`, `debug`, `info`, `warn`, `error`, `fatal`; several with commas. Another value → `400` |
| `channel` | a Monolog channel, exact |
| `service` | a service of Sentry and OpenTelemetry logs, exact |
| `trace_id` | lines of one trace |
| `span_id` | lines of one span. Monolog lines have no span, so they are left out |
| `search` | words that must all occur, in the message or in a value of `context`, `extra` or the attributes; `"quoted text"` is one phrase; case-insensitive for Latin letters |
| `project`, `from`, `to`, `window` | project and time, as elsewhere |
| `page`, `limit` | paging; `limit` is 100 by default, at most 500 (`/api/logs` only) |
| `match` | since 2.25.0: a regular expression over the texts `search` reads, in any case; not together with `search` (`/api/logs` only) |
| `since` | since 2.25.0: only lines that came after this [cursor](/guides/testing#the-cursor) or time (`/api/logs` only) |
| `order` | since 2.25.0: `oldest` lists the lines after `since` in the order they came, without `page` (`/api/logs` only) |

All three endpoints take the same filters.

- `/api/logs` returns `data` (newest first) and `meta` (`total`, `page`, `limit`). Each line has `source`, `level`,
  `level_name` (as sent), `body`, `channel`, `service_name`, `trace_id`, `span_id`, `timestamp` and `attributes`.
  A Monolog line has `{context, extra}` in `attributes`. Since 2.25.0 a line also has `time`, the same moment as
  `timestamp` in unix seconds, and `meta` has `cursor` and `has_more`. A `match` looks for up to 5 seconds. When it did
  not reach every line, `meta` has `"incomplete": true`: narrow the period or pass `since`.
- `/api/logs/facets` counts each facet without its own filter. So with `level=error`, the other levels still show
  their counts.
- `/api/logs/histogram` leaves out empty buckets; `error` counts `error` and `fatal`. It has at most 1,440 bars: for
  a long period the server makes each bar wider, so read `bucket` from the answer.

New lines over the WebSocket: a Monolog record comes as `event.received`; Sentry and OpenTelemetry logs come as a
`sentry.stored` notice with `"kinds": ["log"]`. Fetch the stream again then.

### Wait for a line

Since server `2.25.0`, `GET /api/logs/wait` holds the request until a line comes. It takes the filters of `/api/logs`,
without the page:

```bash
CURSOR=$(curl -s http://127.0.0.1:8000/api/events/cursor | jq -r .cursor)

# now your app does its work

curl -G http://127.0.0.1:8000/api/logs/wait --data-urlencode "since=$CURSOR" \
  -d level=error --data-urlencode 'match=payment.*not saved'
```

The answer is the line, or `408` when the time is up (`timeout`, 15 seconds by default, at most 60). With `count=2` it waits
for two lines and answers `{"data": […]}`. Without `since`, a stored line that matches comes back at once. More:
[End-to-End Testing](/guides/testing#wait-for-a-trace-or-a-log-line).

### The Monolog-only API

The feed API still serves Monolog records. Its search also takes every word, and it looks in the channel and in
the keys of `context` and `extra` too.

```bash
curl 'http://127.0.0.1:8000/api/events/preview?type=monolog&q=card+declined&level=error&level=warning'
curl 'http://127.0.0.1:8000/api/events/facets?type=monolog&q=card'
curl 'http://127.0.0.1:8000/api/events/histogram?type=monolog&bucket=60'
```

`level`, `channel` and `trace` work like the other [feed filters](./feed-filters.md).

## For AI assistants

The [MCP](./mcp.md) tool `logs_list` reads the same stream as the screen, with the same filters and search:
`source`, `level`, `channel`, `service`, `trace_id`, `span_id`, `search`, `project`, `window` (`15m`, `1h`, `24h`,
`7d`) and `limit` (50, at most 200). Newest first, with `total`, the number of all matches. Since server 2.21.0.

The older tool `events_list` reads Monolog records only. It takes the Monolog-only search as `query` and the trace id
as `trace`.

## Limits

- The search ignores case only for Latin letters. `ä` does not find `Ä`.
- The screen's search does not look in keys. To find lines by a key of `context` or `extra`, use the
  [Monolog-only API](#the-monolog-only-api).
- The Monolog-only API reads the first 4 KB of each line's text. Its search index adds about 500 bytes per Monolog
  line to the database. Example: 100,000 lines take about 92 MB instead of 42 MB.
