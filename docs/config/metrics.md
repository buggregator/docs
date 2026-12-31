---
llms_description: "Prometheus metrics: enable via METRICS_ENABLED=true. Serve on main HTTP server at /metrics or on a separate address via METRICS_ADDR. Event counters by type (sentry, monolog, var-dump, ray, inspector, http-dump, profiler, smtp). HTTP request metrics, WebSocket connection gauges, TCP server status, webhooks (since 2.23.0 buggregator_webhooks_dropped_total{event,url}: events dropped because the webhook's queue was full; not in GET /api/metrics; url label here and in buggregator_webhooks_sent_total{event,url,success} = scheme://host[:port] only, invalid if unparsable or no scheme/host; up to 2.22.0 sent_total had the full URL). Grafana integration."
---

# Configuration — Metrics

Buggregator collects metrics on how many events it receives. This feature lets you use tools like
Prometheus and Grafana to check on event trends, find issues, and set up alerts.

The metrics system keeps track of how many events Buggregator receives, sorted by their types:
sentry, monolog, var-dump, ray, inspector, http-dump, profiler, and smtp. HTTP request metrics,
WebSocket connection gauges, and webhook delivery attempts are also tracked.

### How It Works

1. **Event Counting:** Each time an event is received, it's counted and sorted into its type.
2. **Metric Updating:** The system updates the metrics to show the latest counts for each event type.

## Enabling Metrics

Metrics are disabled by default. Enable them via environment variable or config file:

```bash
METRICS_ENABLED=true
```

Or in `buggregator.yaml`:

```yaml
metrics:
  enabled: true
```

## Prometheus Endpoint

There are two ways to expose the Prometheus endpoint:

### Option 1: On the Main HTTP Server (Default)

When `METRICS_ADDR` is not set, metrics are served at `/metrics` on the main HTTP server (port 8000 by default):

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -e METRICS_ENABLED=true \
  ghcr.io/buggregator/server:latest
```

Access metrics at `http://127.0.0.1:8000/metrics`. To see the text yourself, use `curl`:

```bash
curl http://127.0.0.1:8000/metrics
```

Since v2.23.0, a browser that opens this address gets the **Server metrics** page of the UI instead of the text. Prometheus,
`curl` and other clients still get the text, so your scrape config stays the same.

> **With SSO on**, `/metrics` on the main port stays open: Prometheus scrapes it without a login. It shows
> counters and gauges (event counts by type, HTTP requests, connections) and the hosts of your webhooks, but no event
> content (up to v2.22.0, the full webhook addresses). To keep it off the public port, set `metrics.addr` (Option 2)
> and do not publish that port. The JSON for the UI dashboard, `/api/metrics`, needs a login token when SSO is on.

### Option 2: On a Separate Server

For production environments where you want to keep metrics on a separate port:

```yaml
metrics:
  enabled: true
  addr: ":9090"
```

Or via environment variable:

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:9090:9090 \
  -e METRICS_ENABLED=true \
  -e METRICS_ADDR=:9090 \
  ghcr.io/buggregator/server:latest
```

Access metrics at `http://127.0.0.1:9090/metrics`. Here everyone gets the text, a browser included.

## Metric Format

Here is what the metric format looks like:

```plaintext
# HELP buggregator_events_received_total Total number of events received.
# TYPE buggregator_events_received_total counter
buggregator_events_received_total{project="default",type="sentry"} 10
buggregator_events_received_total{project="default",type="smtp"} 1
```

Each line shows how many events of one type a project has received.

### Dropped Webhook Events

Since v2.23.0, `buggregator_webhooks_dropped_total` counts events that a [webhook](/config/webhooks#queue) did not get
because its queue was full. Labels: `event` (the event type) and `url` (the webhook's scheme and host). Example:

```plaintext
buggregator_webhooks_dropped_total{event="sentry",url="https://my-app.example.com"} 12
```

The counter is only on the Prometheus endpoint, not in the JSON of `GET /api/metrics`. If nothing was dropped, there
is no line.

### The `url` Label of Webhook Metrics

Since v2.23.0, the `url` label of `buggregator_webhooks_sent_total` and `buggregator_webhooks_dropped_total` has only
the scheme and host of the webhook, plus the port when the address has one. The login, path and query are never shown,
because they often hold a secret:

| Webhook address                          | `url` label               |
|------------------------------------------|---------------------------|
| `https://n8n.example.com/webhook/s3cret` | `https://n8n.example.com` |
| `http://example.com:8080/hook?token=x`   | `http://example.com:8080` |
| `example.com/hook` (no scheme)           | `invalid`                 |

An address that cannot be parsed is `invalid` too. Webhooks for the same event type on the same host are counted
together.

> **Upgrading from v2.22.0 or older:** `buggregator_webhooks_sent_total` had the full address in `url`. If a dashboard
> or an alert filters by it, change the filter to the new value, for example `url="https://n8n.example.com"`.

> **Upgrading from v2.23.0 or older:** since v2.23.1, `buggregator_webhooks_sent_total` counts a `4xx`, `301`, `302` or
> `303` answer as `success="false"`. Before, it was `success="true"`. An alert on failed webhooks may start to fire: see
> [which answers are failures](/config/webhooks#answers).

## Grafana Integration

You can use these metrics to make dashboards in Grafana. This helps you see the data in a way that makes sense for you.

### Setting Up Grafana

1. **Add Prometheus as a Data Source:** First, connect Prometheus (which scrapes your Buggregator metrics) to Grafana.
2. **Create Dashboards:** Next, create dashboards in Grafana to show the metrics. You can make graphs and charts that
   help you understand the event trends.
