---
llms_description: "OpenTelemetry (OTLP) ingestion: traces and logs over HTTP since server 2.12.0; metrics, gRPC :4317 and OTLP/HTTP :4318 since 2.23.0. gRPC without TLS on :4317 (gzip, zstd); OTLP/HTTP on :4318 (only POST /v1/traces, /v1/logs, /v1/metrics) and on the main port 8000 (the same paths, also /api/<project>/integration/otlp/v1/traces|logs|metrics, not on 4318). HTTP body: protobuf (default) or JSON (Content-Type application/json), gzip ok. OTel SDK: OTEL_EXPORTER_OTLP_ENDPOINT=http://buggregator:4317 + OTEL_EXPORTER_OTLP_PROTOCOL=grpc, or http://buggregator:4318 + http/protobuf|http/json; servers before 2.23.0: http://buggregator:8000 + http/protobuf. Project: OTEL_EXPORTER_OTLP_HEADERS=x-buggregator-project=<key> (HTTP and gRPC). Ports: otlp.grpc_addr / OTLP_GRPC_ADDR / -otlp-grpc-addr (default :4317), otlp.http_addr / OTLP_HTTP_ADDR / -otlp-http-addr (default :4318), off = none; a taken port is a warning in the log, the server still starts (docker run fails instead: drop that -p line). Docker: publish 127.0.0.1:4317:4317 and 127.0.0.1:4318:4318. Metrics: Sentry > Metrics, GET /api/sentry/metrics?source=otel&service=; Counter -> counter, Gauge and UpDownCounter -> gauge, Histogram/ExponentialHistogram/Summary -> distribution (value = average; no sum sent: middle of min and max, or 0, told by otel.value; otel.count, otel.sum, otel.min, otel.max, buckets in attributes); UI: a chart per metric by service (counter = bars of what each step added, gauge = line, distribution = p50/p95/p99), a click opens a panel with split by attribute, traces and values; view Values = rows; GET /api/sentry/metrics/names and /api/sentry/metrics/series?name= (by=<attribute>, step, limit) give the charts' data; one row per data point per export, counters stored as sent (otel.temporality cumulative = running total); fewer rows: OTEL_METRIC_EXPORT_INTERVAL (ms) or RETENTION_MAX_AGE. Collector (any version): exporter otlphttp (otlp_http in new versions) endpoint http://buggregator:8000, optional headers X-Buggregator-Project, add to traces, logs and metrics pipelines; replaces the old sentry exporter dsn config; the new sentry exporter (url/org_slug/auth_token) is not supported. Project order: path segment > X-Buggregator-Event detection > X-Buggregator-Project header > Sentry DSN key; only existing projects, else default. Shown in Traces (/traces, since 2.21.0) and Logs (/logs, one stream with Monolog and Sentry, source=otel) and on the Sentry page: Traces (source label OTel, the trace's services chain; Service column in the span waterfall; filters ?source=otel|sentry and ?service=) and Logs (?source=); logs link to their trace; no cards in the main event feed. Mapping: service.name -> service, service.version -> release, deployment.environment(.name) -> environment, span status ERROR -> error, severity -> log level. Needs the sentry event type enabled."
---

# OpenTelemetry — Traces, logs and metrics

Your app already uses [OpenTelemetry](https://opentelemetry.io/) (OTel), the open standard for traces, logs and
metrics. You want to see them locally, without Jaeger, Grafana or a cloud account. Buggregator accepts them over
OTLP, the protocol OTel uses to send data. Point your SDK or your Collector at Buggregator and the data shows up
next to your Sentry errors, dumps and emails.

Traces and logs over HTTP work since server 2.12.0. Metrics, gRPC and the ports `4317` and `4318` work since server
2.23.0.

## What it accepts

| | |
|---|---|
| Signals | **traces**, **logs** and, since 2.23.0, **metrics** |
| OTLP over gRPC | port `4317`, without TLS, since 2.23.0; gzip and zstd too |
| OTLP over HTTP | port `4318` since 2.23.0, and the main port `8000`; protobuf (the default) or JSON, gzip too |

HTTP endpoints (`POST`):

| Path | Use |
|---|---|
| `/v1/traces`, `/v1/logs`, `/v1/metrics` | the standard OTLP paths: SDKs and the Collector add them to the base URL |
| `/api/<project>/integration/otlp/v1/traces`, `.../v1/logs`, `.../v1/metrics` | the same, with the [project](#projects) in the path; port `8000` only |

## Ports

`4317` and `4318` are the standard OpenTelemetry ports, and both are on by default. With Docker, publish the ones your
app uses from outside the Compose network:

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:4317:4317 \
  -p 127.0.0.1:4318:4318 \
  ghcr.io/buggregator/server:latest
```

| Port | Config file | Variable | Flag |
|---|---|---|---|
| `4317`, gRPC | `otlp.grpc_addr` | `OTLP_GRPC_ADDR` | `-otlp-grpc-addr` |
| `4318`, HTTP | `otlp.http_addr` | `OTLP_HTTP_ADDR` | `-otlp-http-addr` |

Give an address to move a port, for example `OTLP_GRPC_ADDR=127.0.0.1:14317`. The value `off` turns it off.

Is an OpenTelemetry Collector or Jaeger already on one of these ports? The binary still starts. It leaves that port
off and writes a warning to the log:

```text
level=WARN msg="optional server is off: it could not start" name=otlp-grpc addr=:4317 err="listen tcp :4317: bind: address already in use"
```

Your app then talks to the other program, not to Buggregator. Move the port, or send to `8000` over HTTP.

With Docker it is different: `docker run` fails when a published port is taken on your machine. Remove that `-p` line, or
publish another port: `-p 127.0.0.1:14317:4317`.

## OTel SDK

Any language. Set the standard OTel variables in your app's environment. Over gRPC:

```dotenv
OTEL_SERVICE_NAME=checkout
OTEL_EXPORTER_OTLP_ENDPOINT=http://buggregator:4317
OTEL_EXPORTER_OTLP_PROTOCOL=grpc
```

Over HTTP:

```dotenv
OTEL_SERVICE_NAME=checkout
OTEL_EXPORTER_OTLP_ENDPOINT=http://buggregator:4318
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
```

- `buggregator` is the host where Buggregator runs: the service name in Docker Compose, or `127.0.0.1` on your machine.
- The protocol and the port go together: `grpc` with `4317`, `http/protobuf` or `http/json` with `4318`. SDKs have
  different defaults, so set `OTEL_EXPORTER_OTLP_PROTOCOL` yourself.
- Server older than 2.23.0: use `http://buggregator:8000` with `http/protobuf`. It works on newer servers too.
- The service name you set is what the UI shows in the **Service** column.

## OpenTelemetry Collector

Send from the Collector with the `otlphttp` exporter. It works with any Collector version:

```yaml
exporters:
  otlphttp:
    endpoint: http://buggregator:8000
    # headers:
    #   X-Buggregator-Project: shop

service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [otlphttp]
    logs:
      receivers: [otlp]
      exporters: [otlphttp]
    metrics:                 # server 2.23.0 and newer
      receivers: [otlp]
      exporters: [otlphttp]
```

Add `otlphttp` to the pipelines you already have; keep your receivers and processors. Newer Collector versions also
name this exporter `otlp_http`, and log a warning about the old name; both work.

### Coming from the `sentry` exporter

Did you send to Buggregator with the Collector's `sentry` exporter and a `dsn:`? That setup stopped working in
Collector contrib 0.145.0. Replace the `sentry` exporter with `otlphttp` as above.

The new `sentry` exporter (with `url`, `org_slug` and `auth_token`) is not supported yet.

## Projects

By default the data goes to the `default` project. To send it to another [project](/config/projects), use one of:

- **A header.** SDK, over HTTP or gRPC: `OTEL_EXPORTER_OTLP_HEADERS=x-buggregator-project=shop`. Collector: `headers:`
  under the exporter, as in the example above.
- **The path.** `POST /api/shop/integration/otlp/v1/traces`, over HTTP on port `8000`.

If both are set, the path wins. The project must exist: an unknown name goes to `default`, and no new project is
created.

## Where you see it

Next to the data from Sentry SDKs:

- **[Traces](./traces.md)** (since server `2.21.0`): one row per trace, with the services it went through
  (`checkout, payments`). Pick **Source: OTel** to see only OpenTelemetry traces. Open a trace to see its spans as a waterfall, with a
  **Service** column.
- **[Logs](./logs.md)** (since server `2.21.0`): OTel logs in one stream with Monolog and Sentry logs, with their
  level, service and attributes. Pick **Source: OpenTelemetry** to see only them. A log written inside a span links
  to its trace.
- The **Traces** and **Logs** tabs of the **Sentry** page show them too.
- **Sentry → Metrics** (since server `2.23.0`): OTel metrics as charts, together with Sentry metrics. See [Metrics](#metrics).

OTel data creates no cards in the main event feed.

Spans with `gen_ai.*` attributes also become model calls with tokens and cost: see
[LLM Inspector](./llm-inspector.md#way-2-spans-from-sentry-or-opentelemetry). Since server 2.23.0.

How OTel fields show up:

| OTel | In Buggregator |
|---|---|
| `service.name` (`OTEL_SERVICE_NAME`) | service |
| `service.version` | release |
| `deployment.environment.name` or `deployment.environment` | environment |
| span status `ERROR` | the span is an error |
| log severity | log level (`trace`, `debug`, `info`, `warn`, `error`, `fatal`) |

The REST API filters by source and service:

```bash
curl 'http://127.0.0.1:8000/api/traces?source=otel&service=checkout'
curl 'http://127.0.0.1:8000/api/logs?source=otel'
```

On `/api/traces`, `source` takes `otel` or `sentry`; on `/api/logs`, also `monolog`. More filters:
[Traces › API](./traces.md#api), [Logs › API](./logs.md#api). The older `/api/sentry/traces` and `/api/sentry/logs`
take the same `source` and still work.

## Metrics

Since server 2.23.0. Open **Sentry → Metrics**: each metric is a small chart, grouped by service. Sentry metrics are there
too.

| Type | The chart shows |
|---|---|
| Counter | bars: how much each step added. Example: 3 orders in this minute |
| Gauge | a line, for example the memory in use |
| Distribution | three lines: p50, p95 and p99. A p95 of `200 ms` means that 95 of 100 requests took 200 ms or less |

- **Filters**: search by name, source, type and service.
- **Click a chart** to open the metric in a window: a large chart, **Split by** an attribute (for example one line per
  route), and tabs under it: the numbers of each step, the traces and the single values. Click a step in the chart to see
  the traces and values of that moment. The arrows at the top go to the previous and the next metric.
- **A gap** in a chart means that no values came. A counter sent as a
  [running total](#how-the-values-are-stored) may start its chart one value later: if the app was already running
  before Buggregator got its first values, the first one is only the starting point, and the bars start with the second.
- **Percentiles** of OpenTelemetry metrics are estimated from the histogram buckets. Without buckets you see the average.

Switch from **Charts** to **Values** to see every stored value as a row, with its name, type, unit and attributes. It
answers «does my app send this metric, and with what value?».

### How the values are stored

| OTel instrument | Type in Buggregator | Value |
|---|---|---|
| Counter | `counter` | as sent |
| Gauge, UpDownCounter | `gauge` | as sent |
| Histogram, ExponentialHistogram, Summary | `distribution` | the average |

For a distribution, the attributes keep the numbers behind the average. Example: your app records request times of
100 ms and 200 ms. The row shows `150 ms`, with `otel.count` `2`, `otel.sum` `300`, `otel.min` `100` and `otel.max`
`200`. The histogram buckets are there too.

Some histograms come without a sum, for example when values can be negative. Then the value is the middle of the minimum
and the maximum, or `0` when those are missing too. The attribute `otel.value` says so.

**Counters are often running totals.** By default, most SDKs send the total since the app started, not the change
since the last export. Example: 2 orders, an export, 1 more order, an export. In **Values** you see the rows `2` and
`3`, not `2` and `1`. The chart shows what each step added. The attribute `otel.temporality` tells which one you have:
`cumulative` is a running total, `delta` is the change.

**Every export adds rows.** The SDK sends all its metrics again each time, by default once a minute, and each value
becomes a new row. Two ways to store less in a long run:

- Send less often. The interval is in milliseconds; this is five minutes: `OTEL_METRIC_EXPORT_INTERVAL=300000`.
- Delete old data: `RETENTION_MAX_AGE=24h`. It applies to all events, see [Retention](/config/server#retention).

### Metrics API

Read the values by source and service:

```bash
curl 'http://127.0.0.1:8000/api/sentry/metrics?source=otel&service=checkout'
```

Each row has `source` (`otel` or `sentry`) and `service_name`. More filters: [Sentry › Filters](./sentry.md#filters).

The data of the charts, one line per route:

```bash
curl 'http://127.0.0.1:8000/api/sentry/metrics/names?window=1h'
curl 'http://127.0.0.1:8000/api/sentry/metrics/series?name=http.server.request.duration&by=http.route&window=1h'
```

## Try it with curl

Send one span as JSON, timed now and lasting 150 ms:

```bash
start=$(date +%s)000000000
end=$(date +%s)150000000
curl -X POST http://127.0.0.1:8000/v1/traces \
  -H 'Content-Type: application/json' \
  -d '{"resourceSpans":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"checkout"}}]},
  "scopeSpans":[{"spans":[{"traceId":"5b8efff798038103d269b633813fc60c","spanId":"eee19b7ec3c1b174",
  "name":"POST /checkout","kind":2,"startTimeUnixNano":"'$start'","endTimeUnixNano":"'$end'"}]}]}]}'
# {}
```

Open **Traces**: the trace `POST /checkout` from the service `checkout` is there.

Send one metric, a counter with the value 3 (server 2.23.0 and newer):

```bash
curl -X POST http://127.0.0.1:8000/v1/metrics \
  -H 'Content-Type: application/json' \
  -d '{"resourceMetrics":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"checkout"}}]},
  "scopeMetrics":[{"metrics":[{"name":"orders.created","unit":"{order}","sum":{"isMonotonic":true,
  "aggregationTemporality":2,"dataPoints":[{"asInt":"3","timeUnixNano":"'$(date +%s)000000000'"}]}}]}]}]}'
# {}
```

Open **Sentry → Metrics** and switch to **Values**: `orders.created` with the value `3 order` is there.

::: tip
OTLP is handled by the Sentry module. If you limit event types with `CLIENT_SUPPORTED_EVENTS`, keep `sentry` in the
list. Without it, ports `4317` and `4318` are off too.
:::
