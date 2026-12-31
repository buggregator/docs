---
llms_description: "HTTP API reference: full OpenAPI 3.1 spec api/openapi.yaml in buggregator/server (162 paths in v2.25.0: Server, Events, Testing, Explain, Projects, Auth, Metrics, Traces and Logs (since 2.21.0: /api/traces, /api/traces/{id}, /api/traces/{id}/related, /api/traces/known, /api/logs, /api/logs/facets, /api/logs/histogram), GenAI (LLM calls), Crons, Sentry, SMTP, Attachments, Mocks, HTTP proxy, Xdebug, Xdebug traces, Profiler, Ray, Ingestion; ingestion paths marked x-ingestion: true). Calls for tests: GET /api/version (health, no auth); DELETE /api/events (no body = all; JSON {type, project, uuids, keep_pinned, until} narrows; until (since 2.24.0) = unix seconds, newer events stay; since 2.25.0 the query takes the filters of GET /api/events, e.g. ?where[level]=error&since=<cursor>, answer {status,removed,kept_pinned}, and anything it cannot read is 400 with nothing deleted: unknown parameter or field, empty value, limit/offset/page/order, empty uuids, uuids with filters in the query); DELETE /api/event/{uuid} → {status,deleted:1|0}, 200 also when the event is not there (2.24.0: 404); DELETE /api/smtp/messages?project=; GET /api/smtp/messages/wait?subject=&to=&timeout=10s → 200 message or 408 (max 60s); GET /api/events?type=sentry → {data:[…]}. Since 2.23.0: GET /api/events/cursor, /api/events/wait, /api/assert/no-errors, /api/sms/messages/wait, see /guides/testing. Since 2.25.0: GET /api/events takes since, order=oldest (go on with meta.cursor while meta.has_more), where[field]=value (* = any characters; unknown field 400), search (words, «quoted» = one phrase) or match (regular expression), repeated type and project; each event has summary and fields; GET /api/event/{uuid}/text, /payload (with assets), /assets/{asset}; waits /api/traces/wait, /api/logs/wait, /api/traces/find/wait; /api/traces/find, /api/traces/{id}/text, /api/traces/{id}/spans (/config/traces); JSON errors {message,code,kind}, kind = invalid_argument|limit_exceeded|not_found|timeout|internal; GET /api/settings api.version 1 (a string) = contract shared with Buggregator Trap 1.31. curl: send where[…] with -G --data-urlencode, a bare [ in the URL is an error of curl. Since 2.24.0: GET /api/kinds?project= → {data:[{project,kind,count,last_at}]}, GET /api/related, GET /api/traces?ids= (/config/traces), /api/plugins (/config/plugins). Since 2.25.0: /api/plugin-series, history of test and linter runs (/config/plugins#history-api). Auth only with SSO on: header X-Auth-Token."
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
| Testing | wait for an event or an SMS, check that there were no errors (since server 2.23.0: [End-to-End Testing](/guides/testing)) |
| SMTP, Attachments | email testing API, attachment download |
| Sentry | errors, traces, logs, metrics, counts, clear |
| Traces, Logs | traces of Sentry and OpenTelemetry; one log stream of Monolog, Sentry and OpenTelemetry (since server 2.21.0: [Traces](/config/traces#api), [Logs](/config/logs#api)) |
| GenAI | calls to language models (since server 2.23.0: [LLM Inspector](/config/llm-inspector#api)) |
| Crons | scheduled jobs and their runs, the ping URL ([Cron Monitoring](/config/crons)) |
| Mocks | mock server rules, OpenAPI import |
| Plugins | Lua plugins: list, save, switch, try, ready plugins (since server 2.24.0: [Plugins](/config/plugins#api)); the [history of their runs](/config/plugins#history-api) (since server 2.25.0) |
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
Take `timestamp` from `GET /api/events/cursor`, not the cursor itself; a moment later than the server's clock gets `400`.
Since server 2.11.0, a body that is not valid JSON, or a field of the wrong type, gets `400` and deletes
nothing. In 2.10.0 and older the same
mistake deletes **every** event: e.g. `{"type": smtp}` (no quotes) clears all types.

The answer counts the events since 2.25.0: `{"status": true, "removed": 12, "kept_pinned": 1}`. `kept_pinned` are the
events in favorites that `keep_pinned` saved.

#### Delete by filters

Since server 2.25.0 the query takes the same filters as the list `GET /api/events`:

```bash
# the errors of this test only
curl -X DELETE -G http://127.0.0.1:8000/api/events \
  --data-urlencode "since=$CURSOR" --data-urlencode "where[level]=error"
# {"kept_pinned":0,"removed":2,"status":true}
```

A delete never guesses. A misspelled parameter or field, an empty value (`since=` with an unset variable), an empty list
of `uuids`, or a page (`limit`, `offset`, `page`, `order`) gets `400`, and nothing is deleted. So does `uuids` together
with filters in the query. In 2.24.0 an empty `uuids` deleted **every** event.

No query and no body still deletes everything.

#### Delete one event

`DELETE /api/event/{uuid}` answers `200` and says whether the event was there:

```bash
curl -X DELETE http://127.0.0.1:8000/api/event/9ca5fbb4-3f0e-4f0e-9d55-0f6f6f1f7a10
# {"deleted":0,"status":true}
```

`deleted` is `1`, or `0` when there is no such event. Server 2.24.0 answered `404` then.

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

Since server 2.25.0:

- `type` and `project` can be repeated: `?type=sentry&type=monolog` lists both.
- `since` takes a cursor and lists only what came or changed after it.
- `order=oldest` reads the events one after another, none lost: see
  [Every event, in order](/guides/testing#every-event-in-order).

### Find events by what is in them

Since server 2.25.0. Every event has `summary`, one line about it, and `fields`, the values you can filter by:

```json
{
  "type": "smtp",
  "summary": "Order paid from shop@example.com to alice@example.com",
  "fields": {"from": ["shop@example.com"], "subject": "Order paid", "to": ["alice@example.com"]},
  "…": "…"
}
```

```bash
# mail to anyone at example.com
curl -G http://127.0.0.1:8000/api/events --data-urlencode "where[to]=*@example.com"

# errors and warnings of the channel "payments"
curl -G http://127.0.0.1:8000/api/events \
  -d "where[level]=error" -d "where[level]=warning" -d "where[channel]=payments"

# both the phrase and the word
curl -G http://127.0.0.1:8000/api/events --data-urlencode 'search="order 1042" paid'

# a regular expression
curl -G http://127.0.0.1:8000/api/events --data-urlencode 'match=order \d{4}'
```

| Parameter | What it does |
|---|---|
| `where[field]` | The whole value of the field, in any case. `*` stands for any characters. The same field twice means «either value», different fields mean «both». A field no event has gets `400`, and the message lists the fields there are |
| `search` | Words that all occur in the summary or in the text a reader sees. `"quoted text"` is one phrase |
| `match` | A regular expression over the same text, without delimiters, in any case. Possessive quantifiers, recursion and `\K` do not work. Not together with `search` |

Fields by type:

| Type | Fields |
|---|---|
| `monolog` | `level`, `channel`, `trace_id` |
| `sentry` | `level`, `exception`, `environment`, `release`, `transaction`, `server_name`, `status`, `trace_id` |
| `smtp` | `subject`, `from`, `to`, `cc`, `bcc`, `trace_id` |
| `sms` | `from`, `to` |
| `http-dump` | `method`, `path`, `host`, `trace_id` |
| `var-dump` | `label`, `value_type`, `language`, `file` |
| `ray` | `payload_type`, `exception`, `label`, `color` |
| `profiler` | `name`, `format`, `trace_id` |
| `csp` | `report_type`, `directive`, `blocked`, `disposition`, `page`, `source_file` |
| `html` | `title`, `kind` |

The conditions work on `GET /api/events`, `GET /api/events/wait` and `DELETE /api/events`.

- **curl and brackets.** Send `where[…]` with `-G` and `-d` or `--data-urlencode`, as above. In the URL itself, curl
  takes `[` for a pattern of its own and stops with `bad range in URL`.
- **`search` and `match` read event by event.** On a large database pass `since` too, then the answer is quick. A list
  looks for up to 5 seconds, then returns what it has with `"has_more": true` and `"incomplete": true` in `meta`.
  With `order=oldest` there is only `has_more`: go on from `meta.cursor`.
- **`q` is another search.** On `/api/events/wait` it reads the names and values of the whole payload. On the list and
  the delete it reads only a short index: the message, channel, `context` and `extra` of Monolog, the numbers and text
  of an SMS, the subject, addresses and beginning of a mail, the title and text of an HTML page. Other types never match
  there: use `search`.

### Read one event

`GET /api/event/{uuid}` returns the event as the UI gets it. Since server 2.25.0 there are two more forms:

```bash
UUID=$(curl -s 'http://127.0.0.1:8000/api/events?type=smtp&limit=1' | jq -r '.data[0].uuid')

# text to read: for a person, a log of a CI job or an AI agent
curl http://127.0.0.1:8000/api/event/$UUID/text
# smtp event 70a26df8-… at 2026-12-30T20:53:43.100+00:00, project default
# Order paid from shop@example.com to alice@example.com
# …

# an object for code, with links to the files
curl -s http://127.0.0.1:8000/api/event/$UUID/payload | jq .assets
# [{"uri": "/api/event/70a26df8-…/assets/3f1d11c4-…", "name": "invoice.pdf", "mime_type": "application/pdf", "size": 16}]
```

- `/text` is cut after 50,000 characters, with a notice. Change that with `max_length`, 100 or more.
- `/payload` has `summary`, `fields`, `payload` and `assets`: the attachments of a mail and the uploaded files of a
  request. An event without files has no `assets`. A payload over 1 MB is left out, and `payload_omitted` says so.
- `GET /api/event/{uuid}/assets/{asset}` downloads one file. Take the address from `uri`.

### Pin an event

`POST /api/event/{uuid}/pin` puts an event into favorites, `DELETE` on the same address takes it out. Since server 2.25.0
the answer has `uuid` and `is_pinned`, and an event that is not there gets `404`.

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

## Errors

An error is JSON. Branch on `kind`, not on `message`, which is for people:

```json
{"code": 404, "kind": "not_found", "message": "event not found"}
```

`kind` is there since server 2.25.0:

| Kind | When |
|---|---|
| `invalid_argument` | A parameter or a body the call does not take |
| `limit_exceeded` | `400`: a regular expression that took too long: use a simpler one |
| `not_found` | There is no such event, trace or other thing |
| `timeout` | A wait that ran out (`408`) |
| `internal` | Anything else. Treat a kind you do not know as this one |

Some errors of the attachment and profiler calls are plain text, without a `kind`.

## Version of the API

`GET /api/settings` has the version of the API since server 2.25.0:

```bash
curl -s http://127.0.0.1:8000/api/settings | jq .api
# {"version": "1"}
```

It is the version of the contract the server shares with [Buggregator Trap](/trap/what-is-trap) 1.31, so a client written
for Trap works with the server too. The contract is
[Trap's HTTP API](https://github.com/buggregator/trap/blob/1.31.0/docs/http-api.md). That page is older than server
2.25.0 and calls many of these calls «Trap's own»; the server has them now.

A server without `api` in the answer is older than 2.25.0.

## With SSO on

When [SSO](/config/sso) is on, the UI's API needs the header `X-Auth-Token: <token>`. See
[SSO → Calling the API from Scripts](/config/sso#calling-the-api-from-scripts). In CI you usually run Buggregator
without SSO, so no token is needed.
