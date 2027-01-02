---
llms_description: "How Buggregator works: one Go binary with the UI, the SQLite database and the VarDumper parser built in; the Docker image runs the same binary. Inputs: HTTP :8000 (Sentry, Ray, Inspector, profiler/XHProf, Xdebug traces, SMS, CSP reports, HTML events, broadcast, OTLP /v1/traces /v1/logs /v1/metrics, mock server /mock, HTTP dumps catch-all), TCP SMTP :1025, VarDumper :9912, Monolog :9913, OpenTelemetry OTLP/gRPC :4317 and OTLP/HTTP :4318 (since 2.23.0), MQTT broker :1883 (since 2.25.0), HTTP proxy :8080, Xdebug proxy 127.0.0.1:9003 (off by default, IDE 127.0.0.1:9004). HTTP event type detection order: URL userinfo type[:project]@host, X-Buggregator-Event (+ X-Buggregator-Project), SDK signs (X-Sentry-Auth, /envelope, /store → sentry; X-Inspector-Key/-Version → inspector; Twilio /2010-04-01/Accounts/…/Messages.json → sms), Basic Auth type:project; then handlers in priority order, Lua plugins (since 2.24.0, JSON and XML) next to last, http-dump last; POST/PUT always ingested, other methods only with a detected type; unmatched GET serves the UI. Event → project (default; unknown keys auto-registered) → SQLite (DATABASE_DSN, default :memory:) → WebSocket /connection/websocket (Centrifugo v5 protocol, channel per project) → UI; webhooks and modules notified after storing. MCP (socket or HTTP :8001) and REST /api read the same store."
---

# How Buggregator Works

Buggregator is one program. Your app sends it debug data — an exception, a dump, an email, a log line. Buggregator
works out what it got, stores it and shows it in the browser at once.

<svg viewBox="0 0 760 360" role="img" aria-labelledby="arch-title" style="width:100%;height:auto;max-width:760px">
  <title id="arch-title">Your app sends data to Buggregator's ports; Buggregator detects the event type, a module parses it, it is stored in SQLite and pushed to the browser over WebSocket</title>
  <style>
    .a-box{fill:var(--vp-c-bg-soft);stroke:var(--vp-c-divider);stroke-width:1.5}
    .a-key{fill:var(--vp-c-brand-soft);stroke:var(--vp-c-brand-1);stroke-width:1.5}
    .a-t{fill:var(--vp-c-text-1);font:600 14px var(--vp-font-family-base)}
    .a-s{fill:var(--vp-c-text-2);font:12px var(--vp-font-family-base)}
    .a-l{stroke:var(--vp-c-text-3);stroke-width:1.5;fill:none}
    .a-h{fill:var(--vp-c-text-3)}
  </style>
  <defs><marker id="a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="a-h" d="M0,0L10,5L0,10z"/></marker></defs>

  <rect class="a-box" x="10" y="20" width="150" height="320" rx="10"/>
  <text class="a-t" x="85" y="46" text-anchor="middle">Your app</text>
  <text class="a-s" x="85" y="80" text-anchor="middle">Sentry SDK</text>
  <text class="a-s" x="85" y="104" text-anchor="middle">Ray, Inspector</text>
  <text class="a-s" x="85" y="128" text-anchor="middle">XHProf profiler</text>
  <text class="a-s" x="85" y="152" text-anchor="middle">OpenTelemetry</text>
  <text class="a-s" x="85" y="176" text-anchor="middle">any HTTP call</text>
  <text class="a-s" x="85" y="220" text-anchor="middle">mailer (SMTP)</text>
  <text class="a-s" x="85" y="244" text-anchor="middle">dump() / dd()</text>
  <text class="a-s" x="85" y="268" text-anchor="middle">Monolog</text>
  <text class="a-s" x="85" y="292" text-anchor="middle">HTTP client proxy</text>
  <text class="a-s" x="85" y="316" text-anchor="middle">Xdebug</text>

  <rect class="a-box" x="200" y="20" width="150" height="320" rx="10"/>
  <text class="a-t" x="275" y="46" text-anchor="middle">Ports</text>
  <text class="a-s" x="275" y="128" text-anchor="middle">HTTP :8000</text>
  <text class="a-s" x="275" y="220" text-anchor="middle">SMTP :1025</text>
  <text class="a-s" x="275" y="244" text-anchor="middle">VarDumper :9912</text>
  <text class="a-s" x="275" y="268" text-anchor="middle">Monolog :9913</text>
  <text class="a-s" x="275" y="292" text-anchor="middle">HTTP proxy :8080</text>
  <text class="a-s" x="275" y="316" text-anchor="middle">Xdebug :9003 (off)</text>

  <rect class="a-key" x="390" y="20" width="160" height="150" rx="10"/>
  <text class="a-t" x="470" y="46" text-anchor="middle">Detect type</text>
  <text class="a-s" x="470" y="72" text-anchor="middle">DSN, header,</text>
  <text class="a-s" x="470" y="90" text-anchor="middle">Basic Auth or port</text>
  <text class="a-t" x="470" y="126" text-anchor="middle">Module</text>
  <text class="a-s" x="470" y="150" text-anchor="middle">parses the event</text>

  <rect class="a-key" x="390" y="200" width="160" height="60" rx="10"/>
  <text class="a-t" x="470" y="226" text-anchor="middle">SQLite</text>
  <text class="a-s" x="470" y="246" text-anchor="middle">memory or a file</text>

  <rect class="a-box" x="390" y="280" width="160" height="60" rx="10"/>
  <text class="a-t" x="470" y="306" text-anchor="middle">Webhooks</text>
  <text class="a-s" x="470" y="326" text-anchor="middle">optional</text>

  <rect class="a-box" x="590" y="20" width="160" height="150" rx="10"/>
  <text class="a-t" x="670" y="46" text-anchor="middle">Browser UI</text>
  <text class="a-s" x="670" y="72" text-anchor="middle">live over WebSocket</text>
  <text class="a-s" x="670" y="90" text-anchor="middle">one channel</text>
  <text class="a-s" x="670" y="108" text-anchor="middle">per project</text>

  <rect class="a-box" x="590" y="200" width="160" height="140" rx="10"/>
  <text class="a-t" x="670" y="226" text-anchor="middle">AI agents, scripts</text>
  <text class="a-s" x="670" y="252" text-anchor="middle">MCP</text>
  <text class="a-s" x="670" y="276" text-anchor="middle">REST API /api</text>

  <path class="a-l" d="M160 128H200" marker-end="url(#a-arrow)"/>
  <path class="a-l" d="M160 268H200" marker-end="url(#a-arrow)"/>
  <path class="a-l" d="M350 128H390" marker-end="url(#a-arrow)"/>
  <path class="a-l" d="M350 268C370 268 370 150 390 150" marker-end="url(#a-arrow)"/>
  <path class="a-l" d="M470 170V200" marker-end="url(#a-arrow)"/>
  <path class="a-l" d="M470 260V280" marker-end="url(#a-arrow)"/>
  <path class="a-l" d="M550 230C570 230 570 95 590 95" marker-end="url(#a-arrow)"/>
  <path class="a-l" d="M550 240C570 240 570 260 590 260" marker-end="url(#a-arrow)"/>
</svg>

## One binary

Buggregator is a single Go program of 32 to 50 MB, by system. The web UI, the SQLite database and the parser for Symfony
VarDumper are built into it. Nothing else needs to be installed or running. The [Docker image](/getting-started)
runs the same binary.

## 1. Your app sends data

Each tool talks to Buggregator the way it talks to its own service. You only change the address.

| Port | What arrives there |
|------|--------------------|
| HTTP `8000` | Sentry, Ray, Inspector, the XHProf profiler, Xdebug traces, SMS, CSP reports, HTML events, broadcast, OpenTelemetry (OTLP), the mock server, HTTP dumps. The UI and the API live here too. |
| `1025` | email over SMTP |
| `9912` | Symfony VarDumper (`dump()`, `dd()`) |
| `9913` | Monolog |
| `4317`, `4318` | [OpenTelemetry](/config/opentelemetry) over gRPC and over HTTP, since server 2.23.0 |
| `1883` | [MQTT](/config/mqtt), since server 2.25.0. Buggregator is the broker, or passes everything on to yours |
| `8080` | the [HTTP proxy](/config/http-proxy): your HTTP client sends requests through it |
| `9003` | the [Xdebug proxy](/config/xdebug), off by default |
| any port you choose | what your [plugin](/config/plugin-ports) reads there, since server 2.24.0. None by default |

Ports `1025`, `9912`, `9913`, `4317`, `4318`, `1883` and `8080` each take one kind of data, so the port tells Buggregator what it got.

## 2. Buggregator works out what it got

HTTP port `8000` takes many kinds of data. Buggregator checks each request in this order and stops at the first
match:

1. **A user name in the address.** The type is the user name in the URL, e.g. `http://ray@127.0.0.1:8000`.
   A password there names the project: `http://inspector:shop@127.0.0.1:8000`. Most HTTP clients send this as
   Basic Auth, which step 4 reads.
2. **A header.** `X-Buggregator-Event: profiler`, with `X-Buggregator-Project: shop` for the project.
3. **What the SDK sends anyway.** A Sentry header or a Sentry path (`/envelope`, `/store`) means Sentry; the key in
   your Sentry DSN can name the project, see [Sentry projects](/config/sentry#projects). Inspector headers mean
   Inspector. A Twilio-style send call means SMS.
4. **Basic Auth.** `Authorization: Basic` with `type:project`, e.g. `http-dump:shop`.

Then the modules look at the request one after another. The first module that takes it parses it. JSON or XML that no module
knows goes to your [plugins](/config/plugins), if you have any (since server 2.24.0). The [HTTP dump](/config/http-dumps)
module comes last: it keeps any request nobody else took.

Example: a `POST /api/1/envelope/` with an `X-Sentry-Auth` header goes to the Sentry module. A `POST /orders`
with no sign of any tool becomes an HTTP dump.

A `GET` request with no type is not data: Buggregator answers it with the UI. That is why the UI and the data
share one port.

## 3. It lands in a project

Every event belongs to a [project](/config/projects). With no project named, it goes to `default`. A project
named by an event for the first time is created on the fly, so the UI can switch to it.

## 4. It is stored

Events go into SQLite. By default the database lives in memory: everything is gone when the server stops. Set
`DATABASE_DSN` to a file to keep events. See [Where your data is kept](/security#where-your-data-is-kept).

## 5. You see it at once

The browser keeps a WebSocket connection open to Buggregator, one channel per project. A stored event is pushed
down that connection, so it shows up without a reload. After that, Buggregator calls your
[webhooks](/config/webhooks), if you set any.

## 6. Agents and scripts read the same data

- [MCP](/config/mcp) lets an AI agent such as Claude Code list and read events, at `/mcp` of the same port `8000`.
- The [REST API](/api) lets a script do the same.

Both read the same store as the UI. There is no separate copy.
