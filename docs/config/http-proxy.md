---
llms_description: "HTTP forward proxy on port 8080 with MITM for HTTPS. Since 2.23.0: proxy_rules in buggregator.yaml (read-only), /api/proxy/rules CRUD + /order, MCP proxy_rules_list, proxy_rule_create/update/delete; first enabled match acts (config rules first), no match = real API; match host (* = any text), method, path (default /*), conditions (header/body, since 2.24.0 also form; first 512 KB), probability 1-100 (a miss tries the next rule); action respond (default; status, headers, body, template) | pass | reset | timeout (held max 5 min); delay + jitter max 60s each (delay_ms, jitter_ms in the API); dump field proxy_rule {rule_id, rule_name, action, delay_ms}. CA kept on disk: proxy-ca next to the database file, else the user's config directory; proxy_ca_dir / PROXY_CA_DIR / --proxy-ca-dir, memory = new on every start; buggregator proxy trust [--url] [--out] saves the certificate and prints trust commands; GET /api/proxy/ca.crt needs no login; proxy-ca.pem holds the private key. UI for the rules: HTTP Dumps, tab Proxy rules (/http-dump/rules). An API that cuts its answer in the middle is an error for the app at once (before 2.23.0 the app hung); the dump keeps the part that came and the status as sent; since 2.25.0 it is marked: response.cut {by: server|client, error}, cut_by in the MCP tool http_list, a comment in HAR. Plain http:// answers carry Connection: close since 2.23.0. Since 2.24.0: --proxy-addr flag (also PROXY_ADDR, tcp.proxy.addr); modules.proxy: false = nothing listens on the port; with CLIENT_SUPPORTED_EVENTS the proxy is on when the list has proxy, http-dump or genai (modules.proxy: false in the file still turns it off unless proxy is listed). Replay and export of captured calls: see HTTP Dumps. Captures full request+response pairs (method, URL, headers, body, status code, timing) as http-dump events. Clients set proxy URL and disable SSL verification or trust the CA. Works with any language: PHP Guzzle (proxy+verify), Go (http.Transport Proxy+InsecureSkipVerify), JavaScript fetch/axios (https-proxy-agent), Python requests (proxies+verify), curl (-x -k), env vars (HTTP_PROXY/HTTPS_PROXY). UI shows response body with JSON tree view, HTML preview, syntax highlighting."
---

# HTTP Proxy — Request & Response Capture

Your app calls external APIs — payment gateways, webhooks, third-party services — and you need to see both what
you send **and** what you get back. Buggregator's HTTP proxy sits between your app and the internet, capturing
full request/response pairs without changing your application code. Just point your HTTP client at the proxy.

> **Looking for one-way request capture?** See [HTTP Dumps](/config/http-dumps) — it captures incoming requests
> without proxying to a real server.

## Use cases

- **API debugging** — see exactly what your app sends to Stripe, Twilio, or any external API, and what comes back.
- **Webhook testing** — send webhooks through the proxy to inspect both the outgoing payload and the remote server's response.
- **Response inspection** — view response bodies with syntax highlighting (JSON, HTML, XML) and an interactive JSON tree view.
- **Performance monitoring** — see response times for every external call your app makes.
- **Failure testing** — make an API slow, answer `429` or drop the connection, with [proxy rules](#proxy-rules-fake-answers-delays-broken-connections).
- **LLM calls** — prompts, answers, tokens and cost of calls to OpenAI, Anthropic, Gemini and Ollama: see
  [LLM Inspector](/config/llm-inspector). Since server v2.23.0.
- **No code changes** — configure the proxy at the HTTP client level; your application logic stays untouched.

## What you see in the UI

Proxied requests appear as HTTP dump events with additional data:

- **Full URL** — the complete destination URL including host and port.
- **Request and response** — headers, body, and status code for both directions.
- **Status code** — color-coded badge (green for 2xx, amber for 4xx, red for 5xx).
- **Response time** — duration in milliseconds.
- **Proxy label** — a badge to distinguish proxied requests from regular HTTP dumps.
- **Response body viewer** — JSON tree view with collapsible nodes, HTML preview in a sandboxed iframe, syntax highlighting for XML/CSS/JS.
- **Tab navigation** — Response, Request, and Raw tabs on the detail page.

## Configuration

The proxy listens on port **8080** by default. Configure it via environment variable, config file or, since
server 2.24.0, the flag `--proxy-addr`:

```dotenv
PROXY_ADDR=:8080
```

```yaml
# buggregator.yaml
tcp:
  proxy:
    addr: ":8080"
```

In Docker Compose, expose the port:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - "127.0.0.1:8000:8000"   # UI + API
      - "127.0.0.1:8080:8080"   # HTTP Proxy, only this machine: it forwards to any host
```

### Turn it off

Since server 2.24.0 the proxy is a module you can turn off. Nothing listens on its port then:

```yaml
# buggregator.yaml
modules:
  proxy: false
```

With `CLIENT_SUPPORTED_EVENTS` set, the proxy is on when the list has `proxy`, `http-dump` or `genai`: its calls go
there. To keep one of these without the proxy, leave `proxy` out of the list and set `modules.proxy: false` in the file.

## Client setup

Point your HTTP client at `http://<buggregator-host>:8080` as a proxy. For HTTPS traffic, disable SSL certificate
verification, as in the examples below: the proxy signs its certificates with its own CA. Do this only in development.
To keep the check on, [trust the proxy's CA](#https-certificate) instead.

> In Docker Compose, replace `127.0.0.1` with the Buggregator service name (e.g., `buggregator`).

### PHP — Guzzle

```php
use GuzzleHttp\Client;

$client = new Client([
    'proxy' => 'http://127.0.0.1:8080',
    'verify' => false,
]);

$response = $client->get('https://api.example.com/users');
```

### PHP — Laravel HTTP Client

```php
use Illuminate\Support\Facades\Http;

$response = Http::withOptions([
    'proxy' => 'http://127.0.0.1:8080',
    'verify' => false,
])->get('https://api.example.com/users');
```

To configure globally for all HTTP calls in development, add a macro in `AppServiceProvider`:

```php
// app/Providers/AppServiceProvider.php
use Illuminate\Support\Facades\Http;

public function boot(): void
{
    if ($this->app->isLocal()) {
        Http::globalOptions([
            'proxy' => env('BUGGREGATOR_PROXY_URL', 'http://127.0.0.1:8080'),
            'verify' => false,
        ]);
    }
}
```

```dotenv
BUGGREGATOR_PROXY_URL=http://buggregator:8080
```

### PHP — Symfony HttpClient

```php
use Symfony\Component\HttpClient\HttpClient;

$client = HttpClient::create([
    'proxy' => 'http://127.0.0.1:8080',
    'verify_peer' => false,
    'verify_host' => false,
]);

$response = $client->request('GET', 'https://api.example.com/users');
```

### Go

```go
import (
    "crypto/tls"
    "net/http"
    "net/url"
)

proxyURL, _ := url.Parse("http://127.0.0.1:8080")

client := &http.Client{
    Transport: &http.Transport{
        Proxy:           http.ProxyURL(proxyURL),
        TLSClientConfig: &tls.Config{InsecureSkipVerify: true},
    },
}

resp, err := client.Get("https://api.example.com/users")
```

### JavaScript / Node.js — fetch

Import `fetch` from `undici` too, so `fetch` and the agent come from the same package. Mixed versions can fail:
Node 22's built-in `fetch` refuses a `ProxyAgent` from npm `undici` 8 (`invalid onRequestStart method`).

```js
import { fetch, ProxyAgent } from 'undici'

const agent = new ProxyAgent({
  uri: 'http://127.0.0.1:8080',
  requestTls: { rejectUnauthorized: false },
})

const response = await fetch('https://api.example.com/users', {
  dispatcher: agent,
})
```

### JavaScript / Node.js — axios

```js
import axios from 'axios'
import { HttpsProxyAgent } from 'https-proxy-agent'

const agent = new HttpsProxyAgent('http://127.0.0.1:8080')

const response = await axios.get('https://api.example.com/users', {
  httpsAgent: agent,
  proxy: false,
})
```

`https-proxy-agent` does not pass `rejectUnauthorized` on to the target site, so the certificate check still fails.
Turn the check off for the whole process when you start it:

```bash
NODE_TLS_REJECT_UNAUTHORIZED=0 node app.js
```

### Python — requests

```python
import requests

response = requests.get(
    'https://api.example.com/users',
    proxies={'https': 'http://127.0.0.1:8080'},
    verify=False,
)
```

### Python — httpx

```python
import httpx

client = httpx.Client(
    proxy='http://127.0.0.1:8080',
    verify=False,
)

response = client.get('https://api.example.com/users')
```

### curl

```bash
curl -x http://127.0.0.1:8080 -k https://api.example.com/users
```

### Environment variables (any language)

Many HTTP clients respect the standard proxy environment variables. Which ones do, and what Node.js and PHP need:
[the list by client](/agent-setup#_3-point-the-user-s-app-at-buggregator).

```bash
export http_proxy=http://127.0.0.1:8080
export https_proxy=http://127.0.0.1:8080
export NODE_USE_ENV_PROXY=1            # Node.js 22.21+ or 24.5+: fetch, http, https
export NODE_TLS_REJECT_UNAUTHORIZED=0  # Node.js only

# Then run your app normally
node app.js
python main.py
go run .
```

> **Note:** `NODE_TLS_REJECT_UNAUTHORIZED=0` disables TLS verification globally for Node.js processes.
> Use it only in development.

## Proxy rules: fake answers, delays, broken connections

Since server v2.23.0. A rule makes the proxy answer, slow down or break a call. Use it to see how your app copes when an
API fails. Example: Stripe answers `429`, and you check that your app waits and tries again. The app keeps its real URLs,
HTTPS included. Calls that match no rule reach the real API.

```yaml
# buggregator.yaml
proxy_rules:
  - name: Stripe is overloaded
    host: api.stripe.com
    method: POST
    path: /v1/charges
    status: 429
    headers: { Retry-After: "30", Content-Type: application/json }
    body: '{"error": {"type": "rate_limit_error"}}'

  - name: slow GitHub
    host: "*.github.com"
    action: pass          # the real API answers, after the delay
    delay: 2s
    jitter: 1s            # plus a random wait of up to 1 second

  - name: flaky payments
    host: payments.example.com
    action: reset         # drop the connection
    probability: 20       # in 20% of the calls
```

Check the first rule. No request reaches Stripe:

```bash
curl -i -k -x http://127.0.0.1:8080 -X POST https://api.stripe.com/v1/charges -d amount=100
# HTTP/1.1 429 Too Many Requests
# Retry-After: 30
# {"error": {"type": "rate_limit_error"}}
```

You can also make rules in the UI: open **HTTP**, tab **Proxy rules**, and click **New rule**. **Make a rule** on the page of a
proxied request starts one from that request. Rules from
`buggregator.yaml` are listed there too. They are read-only, but you can copy one and change the copy.

### Which rule acts

The first enabled rule that matches acts. Rules from `buggregator.yaml` come first, in file order. Rules made through the
API or MCP come next. A rule matches when all of these fit:

| Field | Values |
|-------|--------|
| `host` | a host name; `*` is any text. `*.stripe.com` covers `api.stripe.com`, but not `stripe.com`. Without a port it covers every port; `localhost:3000` covers one. Empty = every host |
| `method` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS` or `ANY` (default) |
| `path` | the same [path forms](/config/mock-server#path-forms) as in the mock server, without `/mock`. Default `/*`, every path |
| `conditions` | checks of headers, JSON body fields and, since server v2.24.0, [form fields](/config/mock-server#form-fields), the same as [in the mock server](/config/mock-server#request-conditions). The proxy reads only the first 512 KB of the body. JSON cut there cannot be read, so its fields count as missing. Of a form cut there, the fields before the cut still work, and those after it count as missing |
| `probability` | percent of matching calls the rule acts on, 1 to 100 (default). The other calls go on to the next rule |

### What a rule does

| `action` | What your app gets |
|----------|--------------------|
| `respond` (default) | the rule's `status` (200 to 599, default `200`), `headers` and `body` (up to 1 MB). The real API is not called |
| `pass` | the real API's answer. Use it with a delay |
| `reset` | a dropped connection: `connection reset by peer` |
| `timeout` | no answer. The proxy holds the connection until your app gives up, 5 minutes at most |

Every action can wait first: `delay` plus a random time from zero to `jitter`. Each is at most 60 seconds.
If your app gives up during the wait, the call ends there: the real API is not called. The captured call then has the
`error` `the client left during a proxy rule's delay`.

::: v-pre
With `template: true`, the body and header values are [templates](/config/mock-templates), as in the mock server.
Example: `{"id": {{ path "id" }}}` copies the id from the path `/users/{id}`.
:::

A mistake in a config rule does not stop the server. Look for a warning in the log:

- A value out of range skips the rule. Example: `delay: 90s` or `probability: 0`.
- A value of the wrong kind counts as not set, and the rule **still works**. Example: with `status: many` the rule answers
  `200`; with `delay: soon` it does not wait. Only a `probability` that is not a number, like `20%`, skips
  the rule.

In the captured call, `proxy_rule` says which rule acted: `rule_id`, `rule_name`, `action` and `delay_ms`. A call that a
rule reset or held has an `error` and no response.

### Rules API

Rules made here work at once and are kept in the [database](/config/database). An in-memory database loses them on
restart.

| Request | What it does |
|---------|--------------|
| `GET /api/proxy/rules` | all rules, in matching order |
| `POST /api/proxy/rules` | adds a rule at the end; at most 500 |
| `GET /api/proxy/rules/{id}` | one rule |
| `PUT /api/proxy/rules/{id}` | replaces a rule: a field you leave out goes back to its default |
| `DELETE /api/proxy/rules/{id}` | deletes a rule |
| `POST /api/proxy/rules/order` | `{"ids": ["…"]}`: these rules go first, in this order |

The fields are the same as in the config file, with two differences: the waits are `delay_ms` and `jitter_ms`, in
milliseconds, and `enabled: false` turns a rule off.

```bash
curl -X POST http://127.0.0.1:8000/api/proxy/rules -H 'Content-Type: application/json' \
  -d '{"name": "slow Stripe", "host": "api.stripe.com", "action": "pass", "delay_ms": 3000}'
```

A rule with mistakes gets `422`, with a message for each field. Config rules are read-only: changing one gets `409`.
AI agents manage rules with [MCP tools](/config/mcp#http-proxy).

## HTTPS certificate

For HTTPS, the proxy shows your app a certificate signed by its own CA (certificate authority). Your app either skips
the certificate check, as in the examples above, or trusts this CA. Trust the CA when you want the check to stay on.

Since server v2.23.0 the CA is kept on disk, so you trust it once. Older versions make a new one on every start.

### Trust it

Run this on your machine, while Buggregator is running:

```bash
buggregator proxy trust
```

It saves the certificate to `buggregator-proxy-ca.crt` and prints the commands that trust it on your system. It changes
nothing itself. `--url` is Buggregator's address (default `http://127.0.0.1:8000`), `--out` is the file to write.

No binary at hand, for example with Docker? Download the same file. It needs no login, also with [SSO](/config/sso) on:

```bash
curl -o buggregator-proxy-ca.crt http://127.0.0.1:8000/api/proxy/ca.crt
```

Then trust it in one app:

| App | How |
|-----|-----|
| curl | `curl --cacert buggregator-proxy-ca.crt …` |
| Node.js | `NODE_EXTRA_CA_CERTS=/path/buggregator-proxy-ca.crt` |
| Python requests | `REQUESTS_CA_BUNDLE=/path/buggregator-proxy-ca.crt` |
| PHP | `curl.cainfo` and `openssl.cafile` in `php.ini` |
| Go on Linux, Ruby | `SSL_CERT_FILE=/path/buggregator-proxy-ca.crt` |

Python requests then trusts **only** this certificate: its HTTPS calls that go around the proxy fail. Other apps may still
trust the system's certificates too.

::: warning Keep the key private
On the server, the [CA folder](#where-it-is-kept) holds `proxy-ca.pem` with the private key. Whoever has it can read the HTTPS traffic of a machine
that trusts this CA. Do not share or commit it. Prefer trust in one app over trust in the whole system.
:::

### Where it is kept

| Database | Folder of the CA |
|----------|------------------|
| a file, e.g. `/data/buggregator.db` | `proxy-ca` next to it: `/data/proxy-ca` |
| in memory (default) | `buggregator/proxy-ca` in your user's config folder, on Linux `~/.config/buggregator/proxy-ca` |

Choose another folder with `proxy_ca_dir` in `buggregator.yaml`, `PROXY_CA_DIR` or `--proxy-ca-dir`. The value `memory`
makes a new CA on every start and writes nothing to disk.

If the folder cannot be used, the log has a warning, and the CA lasts until the server stops.

**Docker.** Without a volume the CA is lost with the container. Keep it in a volume:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    environment:
      PROXY_CA_DIR: /data/proxy-ca
    volumes:
      - buggregator-data:/data

volumes:
  buggregator-data:
```

With `DATABASE_DSN: /data/buggregator.db` on that volume you do not need `PROXY_CA_DIR`.

## How it works

1. Your app sends a request to the proxy (`http://127.0.0.1:8080`).
2. For HTTPS, the proxy performs a CONNECT handshake, generates a TLS certificate for the target host on the fly
   (signed by the proxy's own CA), and establishes a TLS connection with your app.
3. The proxy forwards the request to the real destination server, unless a
   [proxy rule](#proxy-rules-fake-answers-delays-broken-connections) answers or breaks it.
4. The full request and response are captured and stored as an `http-dump` event with a `proxy: true` flag,
   response data, and timing information.
5. The event appears in the Buggregator UI in real time via WebSocket.

**When the API breaks off.** Sometimes an API drops the connection in the middle of its answer, for example in a long
stream. Since server v2.23.0 your app then gets an error at once, as it does without the proxy. Older versions left the
app waiting. The captured call has the status and the part of the body that arrived.

Since server v2.25.0 the call is also marked as cut off, with who ended it: the API or your app. So a broken answer with the
status `200` no longer looks whole. Over the API it is `response.cut`, for example
`{"by": "server", "error": "unexpected EOF"}`; `by` is `client` when your app hung up. The MCP tool `http_list` has it as
`cut_by`, and a HAR export has a comment.

**Plain `http://` calls.** The proxy closes the connection after each answer. Since server v2.23.0 it says so with the
header `Connection: close`, and a client that keeps connections open makes a new one for its next call. Before, such a
client could lose calls.

A client that skips certificate verification (`InsecureSkipVerify`, `verify: false`, `-k`) needs no CA installed.

Calls to language models are also kept as readable conversations, and the provider's API key is masked in their dump:
[LLM Inspector](/config/llm-inspector).

You can send a captured call again or save it as curl, `.http` or HAR:
[HTTP Dumps › Send a request again](/config/http-dumps#send-a-request-again). For a call to a language model, give the
API key again: the captured one is masked.

## Docker Compose example

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - "8000:8000"
      - "8080:8080"

  app:
    build: .
    environment:
      BUGGREGATOR_PROXY_URL: http://buggregator:8080
    depends_on:
      - buggregator
```
