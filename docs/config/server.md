---
llms_description: "Server configuration via buggregator.yaml, environment variables, and CLI flags. Covers HTTP address, CORS and browser access (since 2.22.0: cors_origins/CORS_ORIGINS default * = event ingestion only; /api, WebSocket, /auth answer browser pages only from the UI, localhost pages while Buggregator is on localhost, and origins listed by name, else 403 cross_origin; allowed_hosts/ALLOWED_HOSTS: host names a browser may use besides IPs, localhost, *.localhost, host.docker.internal and cors_origins hosts, else 403 host_not_allowed on /api and WebSocket, * = off; non-browser clients unaffected), database (SQLite), storage modes, TCP ports (SMTP, Monolog, VarDumper, HTTP proxy; since 2.23.0 OpenTelemetry OTLP_GRPC_ADDR :4317, OTLP_HTTP_ADDR :4318, off = none; since 2.25.0 MQTT_ADDR :1883, off = none), module enable/disable, metrics, auth, MCP, webhooks, projects, memory limits (90% of the container limit, GOMEMLIMIT override), new-version check (update_check.enabled/interval, env UPDATE_CHECK_ENABLED default true = one GET to api.github.com releases/latest at start and every 12h, false = no network call; result in GET /api/settings update), UI list limits (UI_DEFAULT_LIMIT, UI_MAX_LIMIT, UI_DEFAULT_WINDOW), code editor preset (since 2.18.0; EDITOR_NAME, EDITOR_HOST, EDITOR_LOCAL or yaml editor.name/host/local, env wins, no CLI flag; written into browser Settings on every page load, see /config/var-dumper), DATABASE_MAX_OPEN_CONNS, Xdebug proxy (XDEBUG_PROXY_*), mock rules (mocks:; mocks_openapi_fetch / MOCKS_OPENAPI_FETCH and, since 2.20.0, mocks_proxy_to / MOCKS_PROXY_TO: any|public|off, default any), Lua plugins (since 2.24.0; plugins.enabled / PLUGINS_ENABLED default true, plugins.dir / PLUGINS_DIR, see /config/plugins). Priority: CLI flags > env vars > config file > defaults."
---

# Configuration — Server

Buggregator is configured through a combination of a YAML config file, environment variables, and CLI flags.
Every setting has a sensible default — no configuration file is required to get started.

## Configuration Priority

Settings are resolved in this order (highest priority first):

1. **CLI flags** (e.g., `--http-addr :9000`). Available flags: `--config`, `--http-addr`, `--db`, `--smtp-addr`,
   `--monolog-addr`, `--vardumper-addr`, `--proxy-addr` (since server 2.24.0), `--otlp-grpc-addr`, `--otlp-http-addr`, `--ui-default-limit`, `--ui-max-limit`.
2. **Environment variables** (e.g., `HTTP_ADDR=:9000`)
3. **Config file** (`buggregator.yaml`)
4. **Defaults**

## Config File

Place a file named `buggregator.yaml` (or `buggregator.yml`) next to the binary, or specify a custom path:

```bash
./buggregator --config /path/to/buggregator.yaml
```

The config file supports environment variable substitution using `${VAR}` or `${VAR:default}` syntax.

### Full Example

```yaml
# HTTP server
server:
  addr: ${HTTP_ADDR::8000}
  cors_origins:                          # see Browser Access below
    - "*"
  allowed_hosts: []                      # e.g. ["buggregator.test"]

# Database (SQLite)
database:
  driver: sqlite
  dsn: ${DATABASE_DSN::memory:}       # ":memory:" or file path like "data.db"
  max_open_conns: ${DATABASE_MAX_OPEN_CONNS:4}  # SQLite connection pool; in-memory always uses 1

# Attachment storage (SMTP attachments, HTTP dump files)
storage:
  mode: ${STORAGE_MODE:memory}        # "memory" or "filesystem"
  path: ${STORAGE_PATH:./storage}     # Directory for filesystem mode

# Event lists of the UI (/api/events, /api/events/preview)
ui:
  default_limit: ${UI_DEFAULT_LIMIT:}       # Events without a limit param. Empty or 0 = unlimited
  max_limit: ${UI_MAX_LIMIT:5000}           # Ceiling for an explicit ?limit=. 0 = no ceiling
  default_window: ${UI_DEFAULT_WINDOW:}     # e.g. "1h", "24h", "7d". Empty = no window

# Code editor and path mapping set in every browser (since server 2.18.0),
# see /config/var-dumper#set-the-editor-on-the-server. Env vars win over these keys.
editor:
  name: ""     # EDITOR_NAME, e.g. phpstorm, vscode, cursor
  host: ""     # EDITOR_HOST, path as the app sees it, e.g. /var/www/html
  local: ""    # EDITOR_LOCAL, the same folder on your machine; mapping needs host and local

# TCP servers
tcp:
  smtp:
    addr: ${SMTP_ADDR::1025}
  monolog:
    addr: ${MONOLOG_ADDR::9913}
  var-dumper:
    addr: ${VAR_DUMPER_ADDR::9912}
  proxy:
    addr: ${PROXY_ADDR::8080}             # HTTP proxy

# OpenTelemetry ports (since server 2.23.0), see /config/opentelemetry. "off" turns one off
otlp:
  grpc_addr: ${OTLP_GRPC_ADDR::4317}
  http_addr: ${OTLP_HTTP_ADDR::4318}

# MQTT (since server 2.25.0), see /config/mqtt. Without an upstream Buggregator is the broker
mqtt:
  addr: ${MQTT_ADDR::1883}              # "off" = no port
  upstream: ${MQTT_UPSTREAM:}           # your own broker, e.g. mosquitto:1883

# Xdebug proxy (off by default), see /config/xdebug
# xdebug:
#   enabled: false
#   addr: 127.0.0.1:9003                # Where Xdebug connects
#   ide_addr: 127.0.0.1:9004            # Where the IDE listens
#   allow_eval: false                   # Let MCP clients and watches evaluate PHP

# Enable/disable modules
modules:
  sentry: true
  ray: true
  var-dump: true
  inspector: true
  monolog: true
  smtp: true
  sms: true
  html: true
  http-dump: true
  profiler: true
  genai: true                         # LLM calls, since server 2.23.0
  mcp-debug: true                     # MCP debugger, since server 2.25.0
  mqtt: true                          # MQTT, since server 2.25.0
  proxy: true                         # HTTP proxy port, a switch since server 2.24.0

# Prices of language models the built-in list lacks (since server 2.23.0),
# USD per million tokens, see /config/llm-inspector#your-own-prices
# genai:
#   prices:
#     - model: my-model*
#       input: 0.5
#       output: 1.5

# Prometheus metrics
metrics:
  enabled: ${METRICS_ENABLED:false}
  addr: ${METRICS_ADDR:}              # Separate server, e.g. ":9090". Empty = serve on main HTTP server.

# Authentication (OAuth2/OIDC)
# auth:
#   enabled: false
#   provider: oidc
#   provider_url: https://xxx.us.auth0.com
#   client_id: xxx
#   client_secret: xxx
#   callback_url: http://localhost:8000/auth/sso/callback
#   scopes: openid,email,profile
#   jwt_secret: my-secret-key

# MCP (Model Context Protocol) for AI assistants
# Agents connect to /mcp on the main port with no setting (since 2.24.0)
# mcp:
#   enabled: false                     # false = no MCP; true = also the socket or port below
#   read_only: false                   # true = agents only look
#   plugin_write: true                 # false = agents cannot save or switch Lua plugins
#   auth_token:                        # Bearer token for /mcp and the port below
#   transport: socket                  # with enabled: true: "socket" or "http"
#   socket_path: /tmp/buggregator-mcp.sock
#   addr: :8001                        # for transport: http

# Webhooks
# webhooks:
#   - event: "*"
#     url: https://my-app.example.com/events
#     headers:
#       Authorization: "Bearer token"
#     verify_ssl: false
#     retry: true

# Mock server rules (read-only in the UI), see /config/mock-server
# mocks:
#   - method: GET
#     path: /users/{id}
#     status: 200
#     headers: { Content-Type: application/json }
#     body: '{"id": 1}'
#     delay: 150ms

# Lua plugins (since server 2.24.0), see /config/plugins
plugins:
  enabled: ${PLUGINS_ENABLED:true}
  dir: ${PLUGINS_DIR:}                  # Empty: next to the database file, else the user's config folder

# Retention (since server 2.11.0): delete old events every minute.
# Unset keeps everything. Events in favorites are never deleted and do not count.
retention:
  max_age: ${RETENTION_MAX_AGE:}          # e.g. "24h", "7d"; empty or 0 = keep
  max_events: ${RETENTION_MAX_EVENTS:0}   # keep at most this many events; 0 = no cap

# Sentry: where the server may fetch JavaScript sources for stack frames
# (since server 2.11.0): private (default) | any | off
sentry:
  source_fetch: ${SENTRY_SOURCE_FETCH:private}

# New-version check (GitHub releases/latest); false = no network call
update_check:
  enabled: ${UPDATE_CHECK_ENABLED:true}
  interval: ${UPDATE_CHECK_INTERVAL:12h}

# Update from the UI (since server 2.11.0): auto | on | off
update:
  self_update: ${UPDATE_SELF:auto}
  # release_url: https://mirror.example/releases/latest

# Pre-defined projects
# projects:
#   - key: my-app
#     name: My Application
```

---

## Browser Access

Since server 2.22.0, two settings decide which web pages may talk to Buggregator from a browser. Programs that are
not browsers (SDKs, `curl`, other services) are not affected.

### `cors_origins`: pages of other sites

`server.cors_origins` (env `CORS_ORIGINS`, comma-separated) is `["*"]` by default. `*` lets any page **send events**:
Sentry JS, for example, works on every page of your app with no setup.

`*` does not open the UI and its API. The API (`/api/…`), the live WebSocket and the sign-in pages (`/auth/…`) answer
browser pages only from:

- the UI itself;
- a page on `localhost` or `127.0.0.1` while you open Buggregator on one of them, e.g. a frontend dev server on
  `http://localhost:3000`;
- an origin listed by name in `cors_origins`.

Any other page gets `403` with `{"code": "cross_origin"}`. Example: your own dashboard at `https://tools.example.com`
reads `/api/events` from the browser. List it:

```yaml
server:
  cors_origins:
    - "*"                              # keep: SDKs on any page still send events
    - "https://tools.example.com"
```

Or `CORS_ORIGINS=*,https://tools.example.com`. Case, a trailing slash and the default port do not matter:
`https://Tools.example.com:443/` is the same origin.

### `allowed_hosts`: the names you open the UI by

A browser may open Buggregator only by a known host name. These always work:

- an IP address: `http://192.168.1.20:8000`;
- `localhost`, names ending in `.localhost` (`buggregator.localhost`) and `host.docker.internal`;
- the host of an origin listed in `cors_origins`.

Any other name must be in `server.allowed_hosts` (env `ALLOWED_HOSTS`, comma-separated). Examples: a local name such
as `buggregator.test`, a domain behind a [reverse proxy](/guides/reverse-proxy), an Ingress host in
[Kubernetes](/config/helm-chart#web-ui-ingress).

```yaml
server:
  allowed_hosts:
    - buggregator.test
```

Or `ALLOWED_HOSTS=buggregator.test,bugs.example.com`. An entry may also be a URL: `https://bugs.example.com` counts
as `bugs.example.com`. Without it, the page opens by that name, but it cannot load
events: the API and the WebSocket answer `403` with `{"code": "host_not_allowed"}`. `"*"` turns the check off.

---

## Environment Variables Reference

### HTTP Server

| Variable | Default | Description |
|----------|---------|-------------|
| `HTTP_ADDR` | `:8000` | HTTP server listen address |
| `CORS_ORIGINS` | `*` | Comma-separated origins that may call Buggregator from a browser. `*` covers sending events only; the UI API takes listed origins. See [Browser Access](#browser-access) |
| `ALLOWED_HOSTS` | — | Comma-separated host names a browser may open the UI by, besides IP addresses, `localhost`, `*.localhost`, `host.docker.internal` and the hosts of `CORS_ORIGINS`; `*` = any. Since server 2.22.0. See [Browser Access](#browser-access) |
| `GOMEMLIMIT` | 90% of the container's memory limit | Go soft memory limit, e.g. `400MiB`. See [Memory Limits](#memory-limits) |

### Database

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_DSN` | `:memory:` | SQLite database path. Use `:memory:` for in-memory (data lost on restart) or a file path like `data.db` for persistence. |
| `DATABASE_MAX_OPEN_CONNS` | `4` | SQLite connection pool size for a file database. `1` makes reads wait behind writes, as before v2.6.0. An in-memory database always uses 1. See [Database](/config/database#connection-pool). |

### Event Lists

Limits for `/api/events` and `/api/events/preview`, the lists the UI loads. There is no cap by default.

| Variable | CLI flag | Default | Description |
|----------|----------|---------|-------------|
| `UI_DEFAULT_LIMIT` | `--ui-default-limit` | unlimited | Events returned when a request has no `limit`. `0` = unlimited |
| `UI_MAX_LIMIT` | `--ui-max-limit` | `5000` | Ceiling for an explicit `limit`. `0` = no ceiling |
| `UI_DEFAULT_WINDOW` | — | (empty) | Default time window when a request has no `from`/`to`, e.g. `24h`. Empty = no window |

Both endpoints accept `limit`, `offset` or `page`, `from`, `to` and `window` (`15m`, `24h`, `7d`; `all` turns the
default window off). Events in favorites come first.

### Code Editor

Since server 2.18.0. Sets the code editor and one path mapping in the Settings of every browser that
opens the UI. Details and a Docker Compose example: [Set the editor on the server](/config/var-dumper#set-the-editor-on-the-server).

| Variable | CLI flag | Default | Description |
|----------|----------|---------|-------------|
| `EDITOR_NAME` | — | (empty) | Editor key from Settings, e.g. `phpstorm`, `vscode`, `cursor`. Empty = each person picks |
| `EDITOR_HOST` | — | (empty) | Path prefix as the app sees it, e.g. `/var/www/html` |
| `EDITOR_LOCAL` | — | (empty) | The same folder on your machine. The mapping is set only when `EDITOR_HOST` is set too |

### Attachment Storage

| Variable | Default | Description |
|----------|---------|-------------|
| `STORAGE_MODE` | `memory` | `memory` (lost on restart) or `filesystem` (persistent) |
| `STORAGE_PATH` | `./storage` | Directory for filesystem storage mode |

### TCP Ports

| Variable | Default | Description |
|----------|---------|-------------|
| `SMTP_ADDR` | `:1025` | SMTP server listen address |
| `MONOLOG_ADDR` | `:9913` | Monolog TCP server listen address |
| `VAR_DUMPER_ADDR` | `:9912` | VarDumper TCP server listen address |
| `PROXY_ADDR` | `:8080` | [HTTP proxy](/config/http-proxy) listen address. Also `--proxy-addr`, since server 2.24.0. [Turn it off](/config/http-proxy#turn-it-off) |
| `OTLP_GRPC_ADDR` | `:4317` | [OpenTelemetry](/config/opentelemetry#ports) over gRPC. `off` = no port. Also `otlp.grpc_addr`, `--otlp-grpc-addr`. Since server 2.23.0 |
| `OTLP_HTTP_ADDR` | `:4318` | OpenTelemetry over HTTP. `off` = no port. Also `otlp.http_addr`, `--otlp-http-addr`. Since server 2.23.0 |
| `MQTT_ADDR` | `:1883` | [MQTT](/config/mqtt) listen address, open to your network. `127.0.0.1:1883` = this machine only, `off` = no port. Also `mqtt.addr`. Since server 2.25.0 |
| `MQTT_UPSTREAM` | not set | The address of your own MQTT broker, e.g. `mosquitto:1883`. Not set: Buggregator is the broker. Also `mqtt.upstream`. Since server 2.25.0 |
| `MQTT_USERNAME`, `MQTT_PASSWORD` | not set | The login that apps must give to the built-in broker. Not set: no login. Also `mqtt.username`, `mqtt.password`. Since server 2.25.0 |

A taken `4317`, `4318` or `1883` is a warning in the log, and the server starts without that port. A taken
port of the other rows stops the start.

A [plugin](/config/plugin-ports) can open a port of its own (since server 2.24.0). The plugin file names it, there is no
variable. It listens on the interface of `HTTP_ADDR`.

### Xdebug Proxy

Off by default. See [Xdebug](/config/xdebug).

| Variable | Default | Description |
|----------|---------|-------------|
| `XDEBUG_PROXY_ENABLED` | `false` | Turn the Xdebug proxy on |
| `XDEBUG_PROXY_ADDR` | `127.0.0.1:9003` | Where Xdebug connects |
| `XDEBUG_PROXY_IDE_ADDR` | `127.0.0.1:9004` | Where the IDE listens |
| `XDEBUG_PROXY_ALLOW_EVAL` | `false` | Allow MCP clients and watches to evaluate PHP expressions |

### Email relay

Off by default. Sends one caught email to a real inbox on request. See
[SMTP › Send to a real inbox](/config/smtp#send-to-a-real-inbox).

| Variable | Default | Description |
|----------|---------|-------------|
| `SMTP_RELAY_HOST` | (empty) | Outgoing SMTP server; empty turns sending off |
| `SMTP_RELAY_PORT` | by `tls` | `587` for `starttls`, `465` for `tls`, `25` for `none` |
| `SMTP_RELAY_TLS` | `starttls` | `starttls`, `tls` or `none` |
| `SMTP_RELAY_USERNAME`, `SMTP_RELAY_PASSWORD`, `SMTP_RELAY_PASSWORD_FILE` | (empty) | Login |
| `SMTP_RELAY_FROM` | (empty) | Sender address given to the server |
| `SMTP_RELAY_ALLOWED_RECIPIENTS` | (empty) | Comma-separated patterns, e.g. `*@mycompany.com`; required while SSO is off, each pattern with a literal domain |
| `SMTP_RELAY_INSECURE_SKIP_VERIFY` | `false` | Accept any certificate |

### Broadcast

See [Broadcast Events](/config/broadcast).

| Variable | Default | Description |
|----------|---------|-------------|
| `BROADCAST_UPSTREAM` | (empty) | Real Reverb or Pusher server to pass events on to; empty = capture only |
| `BROADCAST_APPS` | (empty) | `key:secret,...` to check event signatures |

### Mock Server

Mock rules are defined in the `mocks` section of `buggregator.yaml`, in the UI, or through the API. See
[Mock Server](/config/mock-server). Two settings decide where the mock server may connect:

| Variable | CLI flag | Default | Description |
|----------|----------|---------|-------------|
| `MOCKS_OPENAPI_FETCH` | `--mocks-openapi-fetch` | `any` | Where an OpenAPI spec may be imported by URL from: `any`, `public` or `off`. `off` turns off [popular services](/config/mock-services) too |
| `MOCKS_PROXY_TO` | `--mocks-proxy-to` | `any` | Where rules with `proxy_to` may forward to (since 2.20.0): `any`, `public` or `off`. See [Forward to the real API](/config/mock-server#forward-to-the-real-api) |

In `buggregator.yaml`: `mocks_openapi_fetch` and `mocks_proxy_to`. An unknown value counts as `public`. Cloud
metadata and link-local addresses are refused in every mode.

### Plugins

Since server 2.24.0. [Plugins](/config/plugins) are small Lua files that turn JSON or XML of any service into event cards.

| Variable | Default | Description |
|----------|---------|-------------|
| `PLUGINS_ENABLED` | `true` | `false` = no plugins |
| `PLUGINS_DIR` | next to the database file, else the user's config folder | Folder of the `*.lua` files, see [Where plugins are kept](/config/plugins#where-plugins-are-kept) |

In `buggregator.yaml`: `plugins.enabled` and `plugins.dir`.

### HTTP Proxy Rules and Replay

Since server 2.23.0. Rules are set in the `proxy_rules` section of `buggregator.yaml` or through the API. See
[HTTP Proxy](/config/http-proxy#proxy-rules-fake-answers-delays-broken-connections).

| Variable | CLI flag | Default | Description |
|----------|----------|---------|-------------|
| `PROXY_CA_DIR` | `--proxy-ca-dir` | next to the database file, else the user's config folder | Folder of the proxy's [CA certificate](/config/http-proxy#where-it-is-kept) and its private key. `memory` = a new one on every start |
| `HTTP_REPLAY` | `--http-replay` | `any` | Where a captured request may be [sent again](/config/http-dumps#send-a-request-again) to: `any`, `public` or `off` |

In `buggregator.yaml`: `proxy_ca_dir` and `http_replay`.

### Modules

| Variable | Default | Description |
|----------|---------|-------------|
| `CLIENT_SUPPORTED_EVENTS` | all | Comma-separated list of enabled module types (e.g., `sentry,ray,smtp`). Only these are on: add `genai` for the [LLM Inspector](/config/llm-inspector) (since 2.23.0). The [HTTP proxy](/config/http-proxy#turn-it-off) is also on with `http-dump` or `genai` in the list (a switch since 2.24.0) |

### Metrics

| Variable | Default | Description |
|----------|---------|-------------|
| `METRICS_ENABLED` | `false` | Enable Prometheus metrics |
| `METRICS_ADDR` | (empty) | Separate metrics server address (e.g., `:9090`). Leave empty to serve `/metrics` on the main HTTP server. |

### Authentication

| Variable | Default | Description |
|----------|---------|-------------|
| `AUTH_ENABLED` | `false` | Enable OAuth2/OIDC authentication |
| `AUTH_PROVIDER` | `oidc` | Provider: `auth0`, `google`, `github`, `keycloak`, `gitlab`, `oidc` |
| `AUTH_PROVIDER_URL` | — | OIDC issuer URL (e.g., `https://xxx.us.auth0.com`) |
| `AUTH_CLIENT_ID` | — | OAuth2 client ID |
| `AUTH_CLIENT_SECRET` | — | OAuth2 client secret |
| `AUTH_CALLBACK_URL` | — | Callback URL (e.g., `http://localhost:8000/auth/sso/callback`) |
| `AUTH_SCOPES` | `openid,email,profile` | Comma-separated OAuth2 scopes |
| `AUTH_JWT_SECRET` | — | Secret for signing internal JWT tokens (required when auth is enabled) |

### MCP (Model Context Protocol)

| Variable | Default | Description |
|----------|---------|-------------|
| `MCP_ENABLED` | not set | Not set: AI agents connect to `/mcp` on the main port (since 2.24.0; before, MCP was off). `false`: no MCP. `true`: also the socket or port of `MCP_TRANSPORT` |
| `MCP_READ_ONLY` | `false` | `true` = agents only look, see [Read-only mode](/config/mcp#read-only-mode) |
| `MCP_MOCK_WRITE` | `true` | `false` = agents cannot change mock, SMTP and proxy rules or send a captured request again |
| `MCP_PLUGIN_WRITE` | `true` | `false` = agents can read and try [plugins](/config/plugins), but not save or switch them (since 2.24.0) |
| `MCP_AUTH_TOKEN` | — | Bearer token for `/mcp` and for `MCP_ADDR`. Empty = no token. With SSO on, `/mcp` is closed until it is set |
| `MCP_TRANSPORT` | `socket` | With `MCP_ENABLED=true`: `socket` (a Unix socket) or `http` (a port of its own) |
| `MCP_SOCKET_PATH` | `/tmp/buggregator-mcp.sock` | The socket file, for `socket` |
| `MCP_ADDR` | `:8001` | The address, for `http` |

How to connect an agent: [MCP](/config/mcp).

### New-Version Check

| Variable | Default | Description |
|----------|---------|-------------|
| `UPDATE_CHECK_ENABLED` | `true` | Ask GitHub for the newest server release. `false` = no network call at all. See [New-version check](#new-version-check) |
| `UPDATE_CHECK_INTERVAL` | `12h` | Time between checks, a Go duration (`6h`, `24h`); at least `1h` |

### Update from the UI

Since server 2.11.0. How it works: [Install → Update](/install#update).

| Variable | Default | Description |
|----------|---------|-------------|
| `UPDATE_SELF` | `auto` | `auto`: the update button for a binary install, unless the server listens beyond `127.0.0.1` with no login on; `on`: also then; `off`: no update from the UI. Docker, Kubernetes and a folder it cannot write to always get the command to run instead. Also `update.self_update`, `--update-self` |
| `UPDATE_RELEASE_URL` | GitHub | A mirror of GitHub's `releases/latest` answer, for the check and the update. The download is still checked against the signing key built into Buggregator. Also `update.release_url` |

`buggregator --version` prints the version and exits (since server 2.11.0).

### Retention

Since server 2.11.0. Nothing is deleted unless you set one of these. The cleanup runs at start and then
every minute; attachments go with their events; events in favorites are never deleted and do not count towards the cap.
`RETENTION_MAX_AGE` also removes Sentry logs and metrics (by the time they arrived) and traces and spans (by their
start time); `RETENTION_MAX_EVENTS` counts event cards only and leaves Sentry logs, metrics and traces alone.
Since server 2.25.0 `RETENTION_MAX_AGE` also removes old [MCP calls](/config/mcp-debugger#what-is-kept) and
[MQTT messages](/config/mqtt#what-is-kept). Both have limits of their own, too.
Neither touches the [history of test and linter runs](/config/test-reports#how-long-it-is-kept) (since server 2.25.0): it has caps of its own.

| Variable | Default | Description |
|----------|---------|-------------|
| `RETENTION_MAX_AGE` | empty | Delete events older than this: `30m`, `24h`, `7d`. Empty or `0` = keep. Also `retention.max_age`, `--retention-max-age` |
| `RETENTION_MAX_EVENTS` | `0` | Keep at most this many events, the newest; `0` = no cap. Also `retention.max_events`, `--retention-max-events` |

A value it cannot read is logged as a warning, and that setting is off; the other one still works.

### Sentry Source Fetch

Since server 2.11.0. JavaScript stack frames carry only a file URL; the server downloads that file to
show the code. See [Security and data](/security#what-leaves-your-machine).

| Variable | Default | Description |
|----------|---------|-------------|
| `SENTRY_SOURCE_FETCH` | `private` | `private`: only loopback and private addresses (`127.0.0.0/8`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`), e.g. a dev server, a Docker service, `host.docker.internal`; cloud metadata addresses are refused, redirects only to the same host. `any`: every host, e.g. a dev server on a Tailscale address (`100.64.0.0/10`). `off`: never fetch. Also `sentry.source_fetch` in the config file and the flag `--sentry-source-fetch` |

### Other

| Variable | Default | Description |
|----------|---------|-------------|
| `FRONTEND_DIR` | — | Serve frontend from disk instead of embedded (for development) |

---

## New-Version Check

Since server v2.8.0, Buggregator asks GitHub whether a newer server release is out. It sends one
request to `https://api.github.com/repos/buggregator/server/releases/latest` at start and then every 12 hours. Besides your IP
address, the request carries only your server version (`User-Agent: buggregator/2.6.0`); nothing about your events or projects is sent.

**Turn it off** where the server must not call out, e.g. a locked-down CI runner or a machine without internet:

```bash
UPDATE_CHECK_ENABLED=false ./buggregator
```

```yaml
update_check:
  enabled: false
```

With `false`, Buggregator makes no network call for this at all.

- `interval` changes how often it asks: a Go duration, at least `1h`. A smaller value is raised to `1h`; a value that is not a positive duration falls back to `12h`. Both log a warning.
- A failed check is tried again after an hour. It never stops the server from starting.
- A development build (version `dev`) never checks.

The result is in `GET /api/settings`, field `update`:

```json
{"update":{"current":"2.6.0","latest":"2.7.0","url":"https://github.com/buggregator/server/releases/tag/v2.7.0","available":true,"checked_at":"2026-11-07T14:44:55.253807102Z"}}
```

`available` is `true` when `latest` is newer than `current`. Before the first successful check, only `current` and
`available` are there:

```json
{"update":{"current":"2.7.0","available":false}}
```

A failed check keeps the last good result.

With the check off, `update` is `null`.

**In the UI**, **Settings › Updates** shows «2.7.0 is available» with a **Release notes** link, or **Up to date**. Before the
first check it says «Not checked yet», and with the check off, that update checks are off. More: [Update](/install#update).

## Docker Examples

### Using Environment Variables

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:1025:1025 \
  -e DATABASE_DSN=/data/buggregator.db \
  -e METRICS_ENABLED=true \
  -v ./data:/data \
  ghcr.io/buggregator/server:latest
```

### Using a Config File

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:1025:1025 \
  -v ./buggregator.yaml:/buggregator.yaml \
  ghcr.io/buggregator/server:latest
```

### Docker Compose with All Options

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - 127.0.0.1:8000:8000
      - 127.0.0.1:1025:1025
      - 127.0.0.1:9912:9912
      - 127.0.0.1:9913:9913
      - 127.0.0.1:4317:4317
      - 127.0.0.1:4318:4318
    environment:
      DATABASE_DSN: /data/buggregator.db
      STORAGE_MODE: filesystem
      STORAGE_PATH: /data/storage
      METRICS_ENABLED: "true"
    volumes:
      - buggregator-data:/data

volumes:
  buggregator-data:
```

### Memory Limits

Give the container a memory limit. Buggregator then tries to stay under it: it sets the Go runtime's soft memory
limit to 90% of the container's limit. Example: a 512 MB container gets a 460 MiB limit.

> Since server v2.7.0. Older versions ignore the container's limit.

Set the limit with Docker:

```bash
docker run --memory=512m -p 127.0.0.1:8000:8000 ghcr.io/buggregator/server:latest
```

With Docker Compose:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    mem_limit: 512m
```

With the [Helm chart](/config/helm-chart): `resources.limits.memory` in `values.yaml`.

The startup log shows the limit in use:

```
time=2026-11-07T09:24:58.483Z level=INFO msg="go memory limit" mib=460 source=cgroup
```

The binary without Docker gets the same: a systemd service or slice with `MemoryMax` is a memory limit too. When
several levels have one, the smallest counts. With no memory limit on the container or service, there is no such
line, and Go sets no soft limit.

**Set the limit yourself** with `GOMEMLIMIT`. It wins over the container's limit:

```bash
docker run --memory=512m -e GOMEMLIMIT=400MiB -p 127.0.0.1:8000:8000 ghcr.io/buggregator/server:latest
# time=… level=INFO msg="go memory limit" mib=400 source=GOMEMLIMIT
```

`GOMEMLIMIT=off` turns the soft limit off; the log then has no such line.

It is a soft limit. Near it, the garbage collector (the part of Go that frees unused memory) works harder; memory
can still go above it. The VarDumper parser runs as its own process, and its memory is not counted in the soft limit (the container's limit
still counts it). A large upload, e.g. a big profiler snapshot, needs room on top of what Buggregator
normally uses, so leave headroom in the container's limit.

## Disabling Modules

You can disable modules you don't need. Disabled modules won't bind their TCP port and will ignore incoming events.

In `buggregator.yaml`:

```yaml
modules:
  sentry: true
  ray: true
  var-dump: false    # Disable VarDumper
  inspector: false   # Disable Inspector
  monolog: true
  smtp: true
  sms: false         # Disable SMS
  http-dump: true
  profiler: true
  proxy: false       # No HTTP proxy port, since server 2.24.0
```

Or via environment variable:

```bash
CLIENT_SUPPORTED_EVENTS=sentry,ray,monolog,smtp,http-dump,profiler
```
