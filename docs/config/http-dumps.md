---
llms_description: "HTTP request capture: method, URI, headers, cookies, POST data, uploaded files, a cURL command built from the request. Two trigger methods: HTTP auth (http-dump@host) or X-Buggregator-Event: http-dump header. Use cases: webhook development, API debugging. Since 2.23.0: POST /api/http-dump/{uuid}/replay (Content-Type: application/json; url, method, headers with null = remove, body; url required for a request sent to Buggregator itself; body required for a proxied call over 512 KB, a binary or a multipart body) sends it again with the captured credentials and stores a new dump with replayed_from; a language model call is stored with its API key masked: give the key in headers (Gemini ?key=: in url) or null, else 422 and nothing is sent; http_replay / HTTP_REPLAY / --http-replay any|public|off. GET /api/http-dumps/export?format=curl|http|har&uuids=a,b (max 100, credentials included). MCP: http_dump_replay, http_dump_export. For capturing both request and response, see HTTP Proxy on port 8080."
---

# HTTP Dumps — Request Inspection

Your app calls external APIs, sends webhooks, or receives callbacks — and you need to see exactly what goes over
the wire. Buggregator captures full HTTP requests: method, URI, headers, cookies, POST data, and uploaded files.
Each request also comes as a cURL command you can copy. No need to set up a separate service like
webhook.site — it's built into the same Buggregator where you already see your logs and exceptions.

> **Need to see responses too?** Use the [HTTP Proxy](/config/http-proxy) — it captures both request and response
> by acting as a forward proxy between your app and external services.

> **Need to answer the request too?** Use the [Mock Server](/config/mock-server) — requests to `/mock/...` get a
> response you define, and each one is captured here as an HTTP dump.

> **Want a readable card instead of JSON?** Write a small [plugin](/config/plugins) for the service, or let your AI agent
> write it (since server 2.24.0).

![HTTP dumps](/images/http-dumps.webp)

## Use cases

- **Webhook development** — build a webhook endpoint and see exactly what the other service sends you.
- **API debugging** — redirect outgoing HTTP calls to Buggregator to inspect request structure before hitting the real API.
- **All in one place** — HTTP requests alongside exceptions, logs, and dumps in the same dashboard.

## What you see in the UI

- **HTTP method** — GET, POST, PUT, DELETE, PATCH, etc. (color-coded).
- **Full URI** — complete request URL with path segments.
- **Query parameters** — parsed URL query parameters.
- **POST/form data** — submitted fields and values.
- **Headers** — all request headers.
- **Cookies** — cookies sent with the request.
- **Uploaded files** — attached files, available for download.
- **cURL command** — the request written as a `curl` command, with a copy button.

## Configuration

Send any HTTP request to Buggregator and mark it as a dump. Two ways:

### Using HTTP auth

Add `http-dump` to the URL username:

```bash
curl 'http://http-dump@127.0.0.1:8000/any/path?foo=bar'
```

### Using header

Add the `X-Buggregator-Event` header:

```bash
curl 'http://127.0.0.1:8000/any/path?foo=bar' \
  --header 'X-Buggregator-Event: http-dump'
```

> In Docker Compose, replace `127.0.0.1` with the Buggregator service name (e.g., `buggregator`).

## Check a webhook in a test

Since server 2.23.0 a test can wait until your app has sent a request, for example a webhook with `order.paid` in it:

```bash
curl 'http://127.0.0.1:8000/api/events/wait?type=http-dump&q=order.paid&timeout=10s'
```

It answers with the captured request, or with `408` when the time is up. The whole flow, with the cursor that skips
older requests: [End-to-End Testing](/guides/testing).

## Send a request again

Since server v2.23.0. Replay sends a captured request once more. Example: a webhook failed in your app. You fix the code
and replay the same webhook, without asking the other service to send it again.

It works for requests sent to Buggregator and for calls captured by the [HTTP proxy](/config/http-proxy).

In the UI, open the request and click **Replay**. You can change the address, method, headers and body before you send
it. The same over the API is below.

::: warning It is a real request
Replay sends the captured headers, passwords and tokens included. The exception is a call to a
[language model](/config/llm-inspector): its API key is stored masked, see [below](#a-call-to-a-language-model). A replayed
`POST` can charge a card or delete a record a second time.
:::

A call captured by the proxy goes to the same URL again. `<uuid>` is the event's id:

```bash
curl -X POST http://127.0.0.1:8000/api/http-dump/<uuid>/replay -H 'Content-Type: application/json'
```

A request sent to Buggregator itself has no other address, so `url` is required:

```bash
curl -X POST http://127.0.0.1:8000/api/http-dump/<uuid>/replay \
  -H 'Content-Type: application/json' \
  -d '{"url": "http://127.0.0.1:3000/webhooks/stripe"}'
```

All fields are optional otherwise. What you leave out stays as captured:

| Field | Meaning |
|-------|---------|
| `url` | the full `http` or `https` address, with path and query |
| `method` | another method |
| `headers` | headers to set over the captured ones; `null` removes one: `{"Authorization": null}` |
| `body` | another body, as text |

The answer has `status_code`, `headers`, `body`, `duration_ms` and `uuid`, the new event with this exchange. The new event
has `replayed_from`, the id of the first one. When nobody answered, `status_code` is `0` and `error` says why; the HTTP
status of the replay call is still `200`.

- **The body must be given** when Buggregator does not have it exactly as it was sent: a proxied call over 512 KB, a
  binary body, or a file upload (multipart). Else you get `422`.
- Redirects are not followed: you get the `3xx` answer itself.
- [Proxy rules](/config/http-proxy#proxy-rules-fake-answers-delays-broken-connections) do not act on a replay.
- The answer must start within 30 seconds and end within 60.

### A call to a language model

The API key of such a call is masked in its dump. If the call had a key, give it again, or the replay is
refused with `422` and nothing is sent:

```bash
curl -X POST http://127.0.0.1:8000/api/http-dump/<uuid>/replay \
  -H 'Content-Type: application/json' \
  -d '{"headers": {"Authorization": "Bearer '$OPENAI_API_KEY'"}}'
```

OpenAI takes the key in `Authorization`, Anthropic in `x-api-key`, Gemini in `x-goog-api-key`. If Gemini's key was in the
URL (`?key=…`), give the whole `url` with the key. To send the call without a key, set the header to `null`. The key you
give is masked in the new dump.

### Where it may connect

| `http_replay` | Allows |
|---------------|--------|
| `any` (default) | your machine, Docker services, the local network and the internet |
| `public` | the internet only |
| `off` | nothing: replay answers `403` |

```yaml
http_replay: public   # or env HTTP_REPLAY, or the flag --http-replay
```

Cloud metadata (`169.254.169.254`) and link-local addresses are refused in every mode. An unknown value counts as `public`.

## Export requests

Since server v2.23.0. In the UI, open the request and its **Raw** tab, and download it as `.http` or HAR. Over the API you
can save several captured requests at once:

```bash
curl 'http://127.0.0.1:8000/api/http-dumps/export?format=curl&uuids=<uuid>'
```

| `format` | What you get |
|----------|--------------|
| `curl` | curl commands for a shell |
| `http` | an `.http` file for JetBrains IDEs and the VS Code REST Client |
| `har` | HAR 1.2, with the responses, for browser dev tools, Postman or Insomnia |

`uuids` takes up to 100 ids, separated by commas. A body that is not stored as it was sent is left out, and the export
says so.

::: v-pre
An `.http` file has its own commands and variables. The `http` export leaves out what it would read as one, and says so in
a comment: a header with `{{`, and the whole body when it has `{{` or a line that starts with `###`, `>`, or a `<` that
does not open a tag. Use `curl` for such requests.
:::

The export holds the captured headers, **passwords and tokens included**. Look through it before you share it.

AI agents replay and export with [MCP tools](/config/mcp#http-proxy).
