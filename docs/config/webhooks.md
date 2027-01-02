---
llms_description: "Webhook configuration in buggregator.yaml. Fields: event (type filter or '*' for all), url, headers, verify_ssl, retry. Supported event types: sentry, ray, var-dump, inspector, monolog, smtp, sms, http-dump, profiler, or '*' for all. retry (default true): 3 tries in all, 5 s then 10 s apart, on network errors, 5xx, 408, 425, 429. Delivered = 2xx only, since 2.23.1; 307/308 are followed with the event (configured headers not sent to another host). Failed after one try: other 4xx, 404 included, and 304 (log «webhook rejected the event, not retrying», status=404); 301/302/303 (log «webhook address redirects without the event, not retrying; set the new address in its url», redirects_to = scheme and host). Up to 2.23.0 any answer but 5xx counted as delivered: no log, counted as sent. The body is always Buggregator's own JSON {uuid,type,payload,timestamp,project}, no templates: a Slack incoming webhook (needs text) or PagerDuty (needs routing_key, event_action) as url does not work (their 4xx is in the log); put n8n or a script in between (relay.py example for Slack on the page). verify_ssl default false; applies to its own webhook only (since 2.23.0; before, one webhook with false turned off certificate checks for all). verify_ssl true + untrusted certificate (e.g. self-signed): not delivered, set false on that webhook. 10 s timeout. Read at start (restart after change). No delivery history: log lines above, and for retried calls «webhook delivery failed» (each try) / «webhook delivery exhausted all retries» (the last); with metrics on GET /api/metrics → webhooks.sent/failed. Since 2.23.0 each webhook has its own queue: 1024 waiting events, 8 deliveries at once (a retry wait holds a place); full queue = new events dropped for that webhook only (log «webhook queue is full, dropping events» once per overflow; Prometheus counter buggregator_webhooks_dropped_total{event,url}, not in GET /api/metrics); on shutdown running calls are cancelled, queued events not sent. n8n example: /guides/n8n."
---

# Configuration — Webhooks

Webhooks allow Buggregator to send HTTP POST notifications to external services when events are received.
The address can be a tool like [n8n](https://n8n.io/) or your own endpoint. Slack and PagerDuty need
[a step in between](#slack-pagerduty-and-other-services).

## Why Use Webhooks?

- **Automate Tasks:** Automatically trigger actions in other services when events happen in Buggregator.
- **Integrate with Other Tools:** Connect Buggregator with messaging apps or issue trackers through n8n or a script, or with
  your own apps directly.

## Configuration

Webhooks are configured in `buggregator.yaml`:

```yaml
webhooks:
  - event: "*"                          # Fire on any event type
    url: https://my-app.example.com/events
    headers:
      Authorization: "Bearer token123"
    verify_ssl: false
    retry: true

  - event: sentry                       # Fire only on Sentry events
    url: https://n8n.example.com/webhook/buggregator

  - event: smtp                         # Fire only on SMTP events
    url: https://my-app.example.com/email-hook
```

**Fields:**

| Field | Required | Default | Description |
|-------|----------|---------|-------------|
| `event` | Yes | — | Event type to trigger on, or `"*"` for all events |
| `url` | Yes | — | URL to send the POST request to |
| `headers` | No | — | Additional HTTP headers to include |
| `verify_ssl` | No | `false` | Whether to check the SSL certificate of this webhook's `url`. See [SSL Certificates](#ssl-certificates) |
| `retry` | No | `true` | Try again after a failure that may pass, such as a network error or a `5xx` answer: 3 tries in all, 5 s and then 10 s apart. A `404` is not tried again, see [Delivery](#delivery) |

### SSL Certificates

By default, Buggregator does not check certificates. Set `verify_ssl: true` on a webhook to check them.

Since v2.23.0, `verify_ssl` applies only to its own webhook. For example, here Buggregator checks the certificate of
the first address and not of the second:

```yaml
webhooks:
  - event: sentry
    url: https://n8n.example.com/webhook/buggregator
    verify_ssl: true

  - event: smtp
    url: https://my-app.local/email-hook   # Self-signed certificate
    verify_ssl: false
```

A webhook with `verify_ssl: true` is not delivered if the certificate is not trusted, for example self-signed. The log then shows
`webhook delivery failed` with the certificate error. To deliver it anyway, set `verify_ssl: false` on that webhook.

Before v2.23.0, one webhook with `verify_ssl: false` (or without the field) turned the check off for all webhooks.

### Supported Event Types

- `sentry`
- `monolog`
- `var-dump`
- `ray`
- `inspector`
- `http-dump`
- `profiler`
- `smtp`
- `sms`
- `plugin`, a card of a [plugin](/config/plugins), since 2.24.0
- `mcp`, a failed call or start in the [MCP debugger](/config/mcp-debugger), since 2.25.0
- `mqtt`, a client in [MQTT](/config/mqtt), since 2.25.0
- `*` (all events)

### Webhook Payload

Each webhook sends a JSON payload with the following structure:

```json
{
  "uuid": "event-uuid",
  "type": "sentry",
  "payload": { ... },
  "timestamp": 1234567890.123,
  "project": "default"
}
```

## Docker Examples

### Docker Compose

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - 127.0.0.1:8000:8000
    volumes:
      - ./buggregator.yaml:/buggregator.yaml
```

With `buggregator.yaml`:

```yaml
webhooks:
  - event: "*"
    url: https://my-app.example.com/events
```

### Docker Run with Config File

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -v ./buggregator.yaml:/buggregator.yaml \
  ghcr.io/buggregator/server:latest
```

> **Tip:** You can test webhooks using tools like https://webhook.site.

## Slack, PagerDuty and Other Services

Buggregator always sends [its own JSON](#webhook-payload), and you cannot change it. Many services accept only their own
format, so their address does not work in `url`:

- [Slack](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) wants the message in a `text` field.
  Without it, Slack answers with the error `no_text`.
- [PagerDuty](https://docs.pagerduty.com/developer/send-alert-event) wants fields such as `routing_key` and `event_action`.

Since v2.23.1, Buggregator's log shows this mistake. When a service answers with a `4xx` code such as `400`, the event is not
delivered, and the log has a line like this:

```
level=ERROR msg="webhook rejected the event, not retrying" url=https://hooks.slack.com event=sentry status=400
```

The line has the code but not the text of the answer. Up to v2.23.0 such an event was lost without a trace.

Put something in between that turns the event into the right format:

- **n8n** — no code, see [n8n and webhooks](/guides/n8n).
- **A short script** — the example below for Slack.

### Example: Errors to Slack

Save this as `relay.py`. It takes an event from Buggregator and sends Slack one line of text:

```python
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen


def message(event):
    payload = event["payload"]
    text = ""
    if event["type"] == "sentry":
        text = payload.get("logentry") or payload.get("message")
        if isinstance(text, dict):  # some SDKs send the text with its parameters
            text = text.get("formatted") or text.get("message")
        exceptions = (payload.get("exception") or {}).get("values")
        if exceptions:
            text = f"{exceptions[-1].get('type')}: {exceptions[-1].get('value')}"
    text = f"[{event.get('project', 'default')}] {event['type']}: {text or event['uuid']}"
    # Slack asks to escape these three characters
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class Relay(BaseHTTPRequestHandler):
    def do_POST(self):
        event = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        body = json.dumps({"text": message(event)}).encode()
        request = Request(os.environ["SLACK_URL"], body, {"Content-Type": "application/json"})
        try:
            urlopen(request, timeout=8).close()
            status = 200
        except OSError as error:  # Slack said no, or cannot be reached
            print("Slack:", error, flush=True)
            status = 502  # Buggregator logs it and tries again
        self.send_response(status)
        self.end_headers()


ThreadingHTTPServer(("", 8080), Relay).serve_forever()
```

`compose.yaml`, with your Slack webhook address in `SLACK_URL`:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - 127.0.0.1:8000:8000
    volumes:
      - ./buggregator.yaml:/buggregator.yaml

  relay:
    image: python:3.12-alpine
    command: python /relay.py
    environment:
      SLACK_URL: https://hooks.slack.com/services/xxx
    volumes:
      - ./relay.py:/relay.py
```

`buggregator.yaml`:

```yaml
webhooks:
  - event: sentry
    url: http://relay:8080
```

Start it and send a test error:

```bash
docker compose up -d

curl http://127.0.0.1:8000/api/1/store/ \
  -H 'Content-Type: application/json' \
  -H 'X-Sentry-Auth: Sentry sentry_version=7, sentry_key=sentry' \
  -d '{"message":"Order failed","level":"error"}'
```

The script sends Slack `{"text": "[default] sentry: Order failed"}`. If Slack refuses the message, the script prints the
reason (`docker compose logs relay`) and answers `502`, so Buggregator logs the failure and tries again.

## Delivery

- An event is delivered when the other side answers with a `2xx` code. What happens after other answers is in
  [the table below](#answers).
- Each call has a 10-second timeout.
- Buggregator reads webhooks at start: restart it after you change them.
- There is no delivery history. Failures are in the log.
- Since v2.23.0, these log lines show only the scheme and host of the webhook, for example `https://n8n.example.com`.
  Before, they had the full address.
- With [metrics](/config/metrics) on, `GET /api/metrics` counts delivered and failed events under `webhooks`, as `sent` and
  `failed`. An event counts once, however many tries it took.

### Answers

Since v2.23.1:

| Answer | Delivered? | Tries | In the log |
|--------|------------|-------|------------|
| `2xx` | Yes | 1 | — |
| `307`, `308` | The event is sent on to the new address, and the answer from there counts | — | — |
| `301`, `302`, `303` | No | 1 | `webhook address redirects without the event, not retrying; set the new address in its url` |
| `408`, `425`, `429`, `5xx`, a network error, no answer in 10 seconds | No | 3 | `webhook delivery failed` for each try, then `webhook delivery exhausted all retries` |
| Other `4xx`, such as `400`, `401`, `404`, and other `3xx`, such as `304` | No | 1 | `webhook rejected the event, not retrying` |

With `retry: false` there is always one try.

Example: a typo in the path of `url` gives `404`. Every event is then lost for that webhook, and each one leaves a line:

```
level=ERROR msg="webhook rejected the event, not retrying" url=https://n8n.example.com event=sentry status=404
```

**Redirects.** After `301`, `302` or `303` the event would not go along to the new address, so Buggregator stops there. The
log shows the scheme and host of the new address in `redirects_to`. Put the full new address in `url` and restart
Buggregator. After `307` or `308` to another host, your `headers` are not sent, because they often hold a secret.

> **Upgrading from v2.23.0 or older:** any answer except `5xx` counted as delivered, `404` included, and nothing was
> logged. After a redirect with `301`, `302` or `303` the new address got a request without the event. After the upgrade
> look for `webhook` in the log: a webhook that seemed to work may turn out to be failing.

### Queue

Since v2.23.0, each webhook has its own queue, so a slow or dead address does not hold back the others:

- Buggregator works on at most 8 events of one webhook at once. An event that waits for its next try takes one of
  these 8 places.
- Up to 1024 more events wait in the queue.
- When the queue is full, new events are dropped for that webhook only. They stay in Buggregator, but this webhook never
  gets them. The log shows `webhook queue is full, dropping events` once per overflow, not for every event.
- When Buggregator stops, running calls are cancelled and queued events are not sent, also not after the next start.

Example: `https://my-app.example.com` is down and events keep coming. Its queue fills up and it starts to lose events.
The webhook to `https://n8n.example.com` still gets all of its own.

To see how many events were dropped, use the Prometheus counter
[`buggregator_webhooks_dropped_total`](/config/metrics#dropped-webhook-events).

For a full example with n8n in Docker Compose, see [n8n and webhooks](/guides/n8n).
