---
llms_description: "Webhook configuration in buggregator.yaml. Fields: event (type filter or '*' for all), url, headers, verify_ssl, retry. Supported event types: sentry, ray, var-dump, inspector, monolog, smtp, sms, http-dump, profiler, or '*' for all. retry (default true): 3 tries in all, 5 s then 10 s apart, only on network errors and 5xx; 4xx counts as delivered, not logged. verify_ssl default false; applies to its own webhook only (since 2.23.0; before, one webhook with false turned off certificate checks for all). verify_ssl true + untrusted certificate (e.g. self-signed): not delivered, set false on that webhook. 10 s timeout. Read at start (restart after change). No delivery history: log lines «webhook delivery failed» / «webhook delivery exhausted all retries»; with metrics on GET /api/metrics → webhooks.sent/failed. n8n example: /guides/n8n."
---

# Configuration — Webhooks

Webhooks allow Buggregator to send HTTP POST notifications to external services when events are received.
This enables integration with tools like [n8n](https://n8n.io/), Slack, PagerDuty, or any custom endpoint.

## Why Use Webhooks?

- **Automate Tasks:** Automatically trigger actions in other services when events happen in Buggregator.
- **Integrate with Other Tools:** Connect Buggregator with messaging apps, issue tracking software, or custom apps.

## Configuration

Webhooks are configured in `buggregator.yaml`:

```yaml
webhooks:
  - event: "*"                          # Fire on any event type
    url: https://slack.example.com/webhook
    headers:
      Authorization: "Bearer token123"
    verify_ssl: false
    retry: true

  - event: sentry                       # Fire only on Sentry events
    url: https://pagerduty.example.com/alert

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
| `retry` | No | `true` | On a network error or a `5xx` answer, try again: 3 tries in all, 5 s and then 10 s apart. A `4xx` answer counts as delivered |

### SSL Certificates

By default, Buggregator does not check certificates. Set `verify_ssl: true` on a webhook to check them.

Since v2.23.0, `verify_ssl` applies only to its own webhook. For example, here Buggregator checks the certificate of
the first address and not of the second:

```yaml
webhooks:
  - event: sentry
    url: https://pagerduty.example.com/alert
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
    url: https://hooks.slack.com/services/xxx
    headers:
      Content-Type: application/json
```

### Docker Run with Config File

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -v ./buggregator.yaml:/buggregator.yaml \
  ghcr.io/buggregator/server:latest
```

> **Tip:** You can test webhooks using tools like https://webhook.site.

## Delivery

- Each call has a 10-second timeout.
- Buggregator reads webhooks at start: restart it after you change them.
- There is no delivery history. Failed calls are in the log as `webhook delivery failed` (each try) and
  `webhook delivery exhausted all retries` (the last one). Calls answered with `4xx` are not logged.
- With [metrics](/config/metrics) on, `GET /api/metrics` counts sent and failed calls under `webhooks`.

For a full example with n8n in Docker Compose, see [n8n and webhooks](/guides/n8n).
