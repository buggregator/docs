---
llms_description: "n8n + Buggregator webhooks in docker compose: buggregator.yaml mounted at /buggregator.yaml with webhooks: - event: sentry, url: http://n8n:5678/webhook/buggregator, headers X-Webhook-Secret; n8n Webhook trigger node, POST, path buggregator; production URL /webhook/<path> works only while the workflow is active (/webhook-test/<path> only while the editor listens). n8n gets JSON {uuid,type,payload,timestamp,project} in $json.body (e.g. $json.body.payload.message for a Sentry message), headers in $json.headers (lower-case names). Delivery: 10 s timeout, retry true → 3 attempts (5 s, 10 s pauses) on network errors, 5xx, 408, 425, 429. 404 (inactive workflow, wrong path) = failed, no retry, log «webhook rejected the event, not retrying» status=404 (since 2.23.1; before, nothing logged). Retried failures logged as «webhook delivery failed» / «webhook delivery exhausted all retries». Checked with server 2.19.0, n8n 3.5; delivery and log lines with server 2.24.0, n8n 3.7."
---

# n8n and webhooks

Send Buggregator events to [n8n](https://n8n.io/) and act on them: post a Sentry error to Slack, open an issue,
page someone at night. Buggregator calls an n8n workflow for each matching event through a
[webhook](/config/webhooks) (an HTTP POST with the event as JSON).

Checked with Buggregator 2.19.0 and n8n 3.5; the delivery and the log lines, with Buggregator 2.24.0 and n8n 3.7.

## 1. compose.yaml

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:2.24.0
    ports:
      - "127.0.0.1:8000:8000"
    volumes:
      - ./buggregator.yaml:/buggregator.yaml:ro

  n8n:
    image: docker.n8n.io/n8nio/n8n
    ports:
      - "127.0.0.1:5678:5678"
    environment:
      N8N_SECURE_COOKIE: "false"   # only for http://localhost; remove behind HTTPS
    volumes:
      - n8n-data:/home/node/.n8n

volumes:
  n8n-data:
```

Buggregator reaches n8n by the service name `n8n`.

## 2. buggregator.yaml

```yaml
webhooks:
  - event: sentry
    url: http://n8n:5678/webhook/buggregator
    headers:
      X-Webhook-Secret: change-me
```

- `event: sentry` — only Sentry events go to n8n. Use `"*"` for every event, or another type, e.g. `smtp`.
  All types are listed in [Webhooks](/config/webhooks#supported-event-types).
- `headers` — sent with every call. Check the secret in n8n, so that only Buggregator can start the workflow.

Buggregator reads webhooks at start. After you change the file, run `docker compose restart buggregator`.

## 3. The n8n workflow

1. Open [http://localhost:5678](http://localhost:5678) and create the owner account.
2. Create a workflow. Add a **Webhook** trigger node:
   - **HTTP Method:** `POST`
   - **Path:** `buggregator`
   - **Respond:** `Immediately`
3. Add the nodes that do the work after it, e.g. **Slack** or **Telegram**.
4. **Activate** the workflow (the switch at the top).

The last step matters. n8n answers on `/webhook/buggregator` only while the workflow is active. The test address
`/webhook-test/buggregator` works only while the editor waits for a test event, so do not put it in
`buggregator.yaml`.

### What n8n receives

Each call carries one event. In n8n, the Webhook node puts the JSON in `body` and the headers in `headers`:

```json
{
  "headers": { "x-webhook-secret": "change-me", "user-agent": "Buggregator/Webhooks", "...": "..." },
  "body": {
    "uuid": "f647c360-6f97-497c-9b94-4dd01b566c68",
    "type": "sentry",
    "payload": { "message": "Order failed", "level": "error", "...": "..." },
    "timestamp": 1796828011.51,
    "project": "default"
  }
}
```

So in a Slack node, the message text can be:

```
{{ $json.body.project }}: {{ $json.body.payload.message }}
```

`payload` is the event as Buggregator stored it, and its fields depend on the type. For a Sentry error from an
exception, the text is in `payload.exception.values[0].value` rather than `payload.message`. To see the exact
fields, open the workflow's latest execution in n8n.

To check the secret, add an **If** node right after the trigger, with this condition (header names arrive in lower
case):

```
{{ $json.headers['x-webhook-secret'] }}   is equal to   change-me
```

## 4. Check it

Send a test Sentry event to Buggregator:

```bash
curl http://127.0.0.1:8000/api/1/store/ \
  -H 'Content-Type: application/json' \
  -H 'X-Sentry-Auth: Sentry sentry_version=7, sentry_key=sentry' \
  -d '{"message":"Order failed","level":"error"}'
```

The event appears in Buggregator, and a new execution appears in n8n under **Executions**.

## When nothing arrives

Buggregator gives each call 10 seconds. When n8n cannot be reached or answers with a `5xx` error, it tries again: three
tries in all, 5 and then 10 seconds apart. Failures are in the Buggregator log:

```bash
docker compose logs buggregator | grep webhook
```

- `webhook delivery failed … no such host` — the URL's host is wrong, or n8n is not running.
- `webhook delivery exhausted all retries` — all three tries failed; this event is not sent again.
- `webhook rejected the event, not retrying … status=404` — the workflow is not active, or the path in `url` is not the
  one in the Webhook node. This event is not sent again. Activate the workflow, or correct `url` and restart
  Buggregator. Then send a new event.

Up to v2.23.0, Buggregator did not log a `404`: nothing in the log and nothing in n8n meant an inactive workflow. All
answers are listed in [Webhooks](/config/webhooks#answers).

## See also

[Webhooks](/config/webhooks) · [Sentry](/config/sentry) · [Metrics](/config/metrics)
