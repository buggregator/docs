---
llms_description: "HTTP API reference: full OpenAPI 3.1 spec api/openapi.yaml in buggregator/server (140 paths in v2.23.0: Server, Events, Testing, Explain, Projects, Auth, Metrics, Traces and Logs (since 2.21.0: /api/traces, /api/traces/{id}, /api/traces/{id}/related, /api/traces/known, /api/logs, /api/logs/facets, /api/logs/histogram), GenAI (LLM calls), Crons, Sentry, SMTP, Attachments, Mocks, HTTP proxy, Xdebug, Xdebug traces, Profiler, Ray, Ingestion; ingestion paths marked x-ingestion: true). Calls for tests: GET /api/version (health, no auth); DELETE /api/events (no body = all; JSON {type, project, uuids, keep_pinned, until} narrows; until (since 2.24.0) = unix seconds, newer events stay; since server 2.11.0 a malformed body or wrong field type → 400, nothing deleted); DELETE /api/smtp/messages?project=; GET /api/smtp/messages/wait?subject=&to=&timeout=10s → 200 message or 408 (max 60s); GET /api/events?type=sentry → {data:[…]}. Since 2.23.0: GET /api/events/cursor, /api/events/wait, /api/assert/no-errors, /api/sms/messages/wait, see /guides/testing. Since 2.24.0: GET /api/kinds?project= → {data:[{project,kind,count,last_at}]}, GET /api/related, GET /api/traces?ids= (/config/traces), /api/plugins (/config/plugins). Auth only with SSO on: header X-Auth-Token."
---

# API reference

Everything the UI does goes through an HTTP API on port `8000`. Your tests and scripts can use the same API, e.g. to
wait for an email or to clear events between tests.

## The full spec

The whole API is described in one OpenAPI 3.1 file:
[`api/openapi.yaml`](https://github.com/buggregator/server/blob/master/api/openapi.yaml) in the server repository.
Open it in any OpenAPI viewer (Swagger UI, Redoc, your IDE) or generate a client from it.

It covers every route of the server, grouped by area:

| Area | What is there |
|------|---------------|
| Server, Projects | version, settings, project list |
| Events | list, read, pin, delete events of every type |
| Testing | wait for an event or an SMS, check that there were no errors (since server 2.23.0: [End-to-end testing](/guides/testing)) |
| SMTP, Attachments | email testing API, attachment download |
| Sentry | errors, traces, logs, metrics, counts, clear |
| Traces, Logs | traces of Sentry and OpenTelemetry; one log stream of Monolog, Sentry and OpenTelemetry (since server 2.21.0: [Traces](/config/traces#api), [Logs](/config/logs#api)) |
| GenAI | calls to language models (since server 2.23.0: [LLM Inspector](/config/llm-inspector#api)) |
| Crons | scheduled jobs and their runs, the ping URL ([Cron Monitoring](/config/crons)) |
| Mocks | mock server rules, OpenAPI import |
| Plugins | Lua plugins: list, save, switch, try, ready plugins (since server 2.24.0: [Plugins](/config/plugins#api)) |
| HTTP proxy | proxy rules, its CA certificate, sending a captured request again ([HTTP Proxy](/config/http-proxy)) |
| Profiler, Xdebug, Xdebug traces | profiles, the Xdebug proxy, traces |
| Ray | continue or stop a script paused by `ray()->pause()` |
| Auth, Metrics | SSO login, Prometheus |
| Ingestion | routes the SDKs send to (marked `x-ingestion: true`) |

A server test compares the spec with the routes in the code, so a new route cannot ship without its entry.

## Calls for tests

The ones you need most in a test suite or CI job. Examples use `http://127.0.0.1:8000`.

### Is the server up?

```bash
curl http://127.0.0.1:8000/api/version
# {"version":"2.11.0"}
```

No login needed, also with SSO on. Use it as a health check.

### Start from a clean state

```bash
# every event
curl -X DELETE http://127.0.0.1:8000/api/events

# only emails
curl -X DELETE http://127.0.0.1:8000/api/events \
  -H 'Content-Type: application/json' -d '{"type": "smtp"}'
```

It deletes events. Sentry logs, metrics and trace spans without an event card stay: clear them with
`DELETE /api/sentry/all` (see [Sentry → Clearing data](/config/sentry#clearing-data)).

The JSON body narrows what is deleted: `type`, `project`, `uuids` (a list of event IDs), `keep_pinned: true`.
Since 2.24.0 also `until`, a moment in unix seconds (an event's `timestamp`): events that came later stay.
Take it from `GET /api/events/cursor`; a moment later than the server's clock gets `400`.
Since server 2.11.0, a body that is not valid JSON, or a field of the wrong type, gets `400` and deletes
nothing. In 2.10.0 and older the same
mistake deletes **every** event: e.g. `{"type": smtp}` (no quotes) clears all types.

`DELETE /api/event/{uuid}` deletes one event. Since 2.24.0 it answers `404` when there is no such event; older
versions answered `200`.

### Wait for an email

```bash
curl -G http://127.0.0.1:8000/api/smtp/messages/wait \
  --data-urlencode 'subject=Welcome' \
  --data-urlencode 'to=user@example.com' \
  --data-urlencode 'timeout=10s'
```

It answers `200` with the message as soon as one matches, or `408` when the time is up (at most `60s`). More
filters and calls: [SMTP → Testing API](/config/smtp#testing-api).

### Wait for any event, check for errors

Since server 2.23.0:

```bash
# hold the request until a webhook with "order.paid" arrives
curl 'http://127.0.0.1:8000/api/events/wait?type=http-dump&q=order.paid'

# did the app report errors?
curl http://127.0.0.1:8000/api/assert/no-errors
# {"error_count":0,"ok":true,"violations":[]}
```

Both take `since`, so events of earlier tests do not count. Parameters, SMS and clients:
[End-to-End Testing](/guides/testing).

### List events of one type

```bash
curl 'http://127.0.0.1:8000/api/events?type=sentry'
# {"data": [{"uuid": "…", "type": "sentry", "project": "default", "payload": {…}, …}], "meta": {…}}
```

Types: `sentry`, `smtp`, `monolog`, `var-dump`, `ray`, `inspector`, `profiler`, `http-dump`, `sms`,
`xdebug-trace`, `html`, `plugin` (since 2.24.0).

Narrow the list by machine, environment, user, channel, level, release or tag, for example
`?type=sentry&host=web-1`. All parameters and `GET /api/events/facets`: [Feed Filters](./config/feed-filters.md).

### See what a project has

Since server 2.24.0:

```bash
curl 'http://127.0.0.1:8000/api/kinds?project=shop'
# {"data": [{"project": "shop", "kind": "smtp", "count": 12, "last_at": "2026-12-24T18:40:02.120Z"}, …]}
```

One row per kind that has data. Kinds are the event types above, plus `traces`, `logs` (Monolog included), `metrics`,
`feedback`, `queues`, `crons` and `llm`. Without `project` you get every project. With the Sentry module off,
`traces`, `logs`, `metrics`, `feedback`, `queues` and `crons` are left out.

To get everything about one request, call `GET /api/related`: see
[Traces](./config/traces.md#everything-about-one-request).

## With SSO on

When [SSO](/config/sso) is on, the UI's API needs the header `X-Auth-Token: <token>`. See
[SSO → Calling the API from Scripts](/config/sso#calling-the-api-from-scripts). In CI you usually run Buggregator
without SSO, so no token is needed.
