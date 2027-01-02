---
llms_description: "Buggregator overview: self-hosted debugging server via Docker or standalone binary (32 to 50 MB, by system), supports XHProf profiling, Sentry exceptions (with user feedback and cron monitors), OpenTelemetry traces, logs and metrics (OTLP over gRPC :4317 and HTTP :4318, :8000), a Traces section and one Logs stream for Sentry, OpenTelemetry and Monolog, three menu layouts, fake SMTP email capture (with send to a real inbox), Pusher/Laravel Reverb broadcast capture, CSP reports, your own HTML pages, SMS gateway, HTTP request dumps, Monolog logs, Symfony VarDumper, Spatie Ray, Inspector APM. Includes feed filters (machine, environment, user, Monolog channel, tag), favorites, screenshots, keyboard shortcuts, IDE integration, multi-project support, webhooks, Prometheus metrics, SSO auth, MCP for AI assistants. Built with Go, Vue 3, SQLite. Free forever, MIT licensed."
---

# What is Buggregator?

## Debug everything. Install nothing.

One binary. One command. Exceptions, dumps, emails, profiling, logs — all in one real-time UI.
Works with the SDKs you already have. No cloud account. No code changes. No runtime dependencies.

**Free forever. No paid plans. No feature gates. [MIT License](https://github.com/buggregator/server/blob/master/LICENSE).**

**Watch introduction video on [YouTube](https://www.youtube.com/watch?v=yKWbuw8xN_c)**

**Project repository:** https://github.com/buggregator/server

<img src="/images/cover-image.webp" alt="Buggregator" width="1672" height="288">

## What's new in v2.0

Buggregator v2.0 is a **complete rewrite in Go**. The result is a single self-contained binary (32 to 50 MB, by system)
with everything built in — web UI, WebSocket server, SQLite database. No PHP runtime, no external
services, no infrastructure to manage.

- **Single binary** — download, run, done. Docker works too.
- **32 to 50 MB, by system** — the entire server with the embedded web UI weighs less than a typical node_modules folder.
- **Zero dependencies** — no PHP, no Go runtime, no database server, no message broker. Everything is inside.
- **Embedded SQLite** — in-memory by default for instant startup, or file-based for persistence.
- **Ready for AI agents** — one command connects Claude Code, Codex or Cursor over [MCP](/config/mcp), and the agent reads your errors, mail and logs itself.

## Get started in 60 seconds

### Download and run

```bash
curl -fsSL https://github.com/buggregator/server/releases/latest/download/buggregator-linux-amd64 -o buggregator \
  && chmod +x buggregator \
  && ./buggregator
```

Open http://127.0.0.1:8000 — that's it. No installation, no registration, no configuration files.

### Or use Docker

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:1025:1025 \
  -p 127.0.0.1:9912:9912 \
  -p 127.0.0.1:9913:9913 \
  -p 127.0.0.1:4317:4317 \
  -p 127.0.0.1:4318:4318 \
  ghcr.io/buggregator/server:latest
```

Docker says a port is already taken? Remove its `-p` line: only `8000` is required. See [Ports](/getting-started#ports).

> No Docker? No binary? Use [Buggregator Trap](./trap/what-is-trap.md) — a lightweight PHP CLI
> alternative. Just `composer require --dev buggregator/trap`.

## Your app doesn't know we exist

Buggregator runs **beside** your application as a standalone server — not inside it. Your codebase doesn't
change. Your dependencies don't change. You already have the SDKs installed (Sentry, VarDumper, Monolog,
Ray) — they just need a different address in your `.env`.

**No new dependencies.** Your app's `composer.json` stays untouched. No service providers. No migrations.
No Buggregator code inside your project.

**One env variable.** Already using Sentry SDK, VarDumper, or Monolog? Change where they send data.
That's it. Your code doesn't need to know about Buggregator.

**One instance, all your apps.** Run one Buggregator container or binary. Point all your projects at it.
Microservices, monorepos, multiple teams — one dashboard.

## Replaces your local dev stack — for free

| Instead of | Buggregator gives you |
|---|---|
| Sentry (cloud) | Exceptions with full stack traces |
| Mailhog / Mailtrap | Email capture and preview |
| Ray (paid app) | Variable dumps with 19 payload types |
| Blackfire / XHProf UI | Performance profiling with flame graphs |
| Kibana / Log viewers | Real-time application logs |
| RequestBin | HTTP request inspection |
| Inspector.dev | Application performance monitoring |
| Twilio console | SMS gateway testing |

**All of this. One command. Zero cost.**

## When you need it

- You have a **long-running PHP app** (RoadRunner, FrankenPHP, Swoole, Octane, queue workers) and `dd()` is not an option.
- You want to see **exceptions with stack traces** like in Sentry, but don't want to set up Sentry for local dev.
- You need to **profile performance** and find memory leaks or slow functions.
- A request is slow, and you want to see **everything it did on one timeline** — queries, cache, logs, mails — with a
  hint when the same query runs again and again (N+1): [Request timeline](/config/request-timeline).
- You want to **test emails** your app sends without a real mail server.
- You want to **capture SMS messages** without sending real ones through Twilio or Vonage.
- You have **multiple services** (microservices, Docker Compose) and want all debug data in one place.
- Your team shares **one instance**, and you want only your events: [feed filters](/config/feed-filters) by machine, environment, user or tag.
- Your team wants **one shared instance in Kubernetes**: `helm install` from the [official Helm chart](/config/helm-chart) — data on a persistent volume, SSO for the UI, Ingress, Prometheus metrics.
- You want to **inspect HTTP requests** your app makes to external APIs.
- You just need a better `dump()` — with syntax highlighting, IDE links, and no browser pollution.

## 9 debugging tools in one dashboard

### [XHProf Profiler](/config/xhprof) — Performance

Find slow functions and memory leaks. Visualize profiling data as a **call graph**, a **flame graph**
and a table of **top functions**. **Compare two runs** side-by-side to verify your optimizations actually helped.
Using the Sentry PHP SDK with Excimer? Its [profiles](/config/sentry-profiles) land here too, linked from the trace.

<img src="/images/xhprof.webp" alt="xhprof" width="1400" height="804" loading="lazy">

### [Sentry Compatibility](/config/sentry) — Exceptions

Catch unhandled exceptions with full **stack traces**, **breadcrumbs**, **request details**,
**device/browser info**, tags, and context. See exactly where your code breaks.
All Sentry SDKs are supported — PHP, JavaScript, Python, and more.
OpenTelemetry traces, logs and metrics show up here too: see [OpenTelemetry](/config/opentelemetry). Traces from both
have their own [Traces](/config/traces) section; how the menu groups them is up to you: [Menu Layout](/config/navigation).
Also user feedback, [cron monitoring](/config/crons): missed and hung scheduled jobs, and [queue jobs](/config/queues):
failed and retried jobs with the request that queued them.

<img src="/images/sentry.webp" alt="sentry" width="1400" height="804" loading="lazy">

### [Fake SMTP Server](/config/smtp) — Emails

Intercept outgoing emails during development. Preview HTML (with mobile/desktop viewport switcher),
plain text, all addresses, attachments, and raw source. No emails actually sent, unless you
[send one to a real inbox](/config/smtp#send-to-a-real-inbox) yourself. See an invite
[in a calendar](/config/smtp#calendar-invites) and an email [on an Apple Watch](/config/smtp#on-an-apple-watch).

<img src="/images/smtp.webp" alt="smtp" width="1400" height="804" loading="lazy">

### [Broadcast Events](/config/broadcast) — Pusher, Laravel Reverb

See every event your backend broadcasts to the browser: channel, event name and data. Optionally pass them on to
the real Reverb or Pusher server.

### [MCP Debugger](/config/mcp-debugger) — your MCP servers

See every call your AI agent makes to your MCP servers, with its arguments, answer and error, and why a server did not
start. Since server 2.25.0.

### [MQTT](/config/mqtt) — a broker that shows every message

Point your app at port `1883`, or put Buggregator in front of your own broker. See who sent and who got each message, what
was refused, and why a connection broke. Since server 2.25.0.

### [CSP Reports](/config/csp) — Content Security Policy

Catch the browser's CSP violation reports and other Reporting API reports while you write your policy.

### [HTML Pages](/config/html) — your own markup

Send your own HTML page, with its styles and scripts, and see it next to your other events. Example: a nightly
job's report with a link to the full results.

### [SMS Gateway](/config/sms) — SMS Messages

Intercept outgoing SMS during development. Auto-detects 40+ providers including Twilio, Vonage, Plivo,
Sinch, and more. See every message with sender, recipient, text, and detected provider, and how it looks on an
iPhone or Android phone: as a notification, in the list of messages, and opened.

### [HTTP Dumps](/config/http-dumps) — Requests

Capture and inspect HTTP requests: method, URI, headers, cookies, POST data, uploaded files. Get a ready-to-use
**cURL command** for any captured request.

<img src="/images/http-dumps.webp" alt="http dumps" width="1400" height="804" loading="lazy">

### [Monolog Server](/config/monolog) — Logs

Aggregate application logs in real time. See log level, channel, message, context, extra fields, and source
location. Filter by level, search by message. Supports all PSR-3 levels. The [Logs screen](/config/logs) shows them as
one stream with Sentry and OpenTelemetry logs, with search, a per-minute chart and all lines of one request.

<img src="/images/monolog.webp" alt="monolog" width="1400" height="804" loading="lazy">

### [Symfony VarDumper](/config/var-dumper) — Variable Dumps

Inspect variables with `dump()`. See object properties, array contents, and types — right in the browser.
Click on file paths to open them in your IDE.

<img src="/images/var-dumper.webp" alt="var-dumper" width="1400" height="804" loading="lazy">

### [Spatie Ray](/config/ray) — Debug Tool

Debug with `ray()` — tables, queries, models, jobs, mail and more: 19 payload types.
A free alternative to the Ray app. Works with PHP, JavaScript, Ruby, Go, and Bash.

<img src="/images/ray.webp" alt="ray" width="1400" height="804" loading="lazy">

### [Inspector Compatibility](/config/inspector) — Transactions

Monitor application performance with transaction tracing, memory tracking, and timeline breakdowns
to identify bottlenecks. Local APM alternative.

<img src="/images/inspector.webp" alt="inspector" width="1400" height="804" loading="lazy">

## Works with your framework

No vendor lock-in. Your existing SDK just works.

Buggregator is compatible with **Laravel**, **Symfony**, **Spiral**, **WordPress**, **Yii**, **Drupal**,
**Magento** — and JavaScript, Python, Ruby, Go via Sentry SDK.

Works with: **RoadRunner**, **FrankenPHP**, **Swoole**, **Laravel Octane**.

See [integration guides](/config/sentry) for framework-specific setup.

## The Buggregator ecosystem

### JetBrains IDE Plugin

Don't want to leave your IDE? The [Buggregator plugin for JetBrains IDEs](https://plugins.jetbrains.com/plugin/26344-buggregator)
brings dumps, logs, and debug data directly into PhpStorm, IntelliJ IDEA, WebStorm, and other JetBrains products.
No need to switch windows — everything is in a panel next to your code.

The panel shows your Buggregator server's UI: turn off **Run automatically** under **Trap** and set the **URL** to
your server, e.g. `http://127.0.0.1:8000`. By default the plugin starts [Buggregator Trap](/trap/what-is-trap)
from your project instead. The plugin is Freemium, with a 30-day trial on Marketplace.

Install from **Settings** > **Plugins** > **Marketplace** > search "Buggregator", or visit the
[plugin page](https://plugins.jetbrains.com/plugin/26344-buggregator).

Read more in the [plugin documentation](/config/phpstorm-plugin).

### Buggregator Trap

No Docker? No problem. [Buggregator Trap](./trap/what-is-trap.md) is a lightweight PHP CLI alternative
to the full server. Covers most debugging needs — dumps, profiler, logs, inspections — without Docker.
Just a Composer package.

```bash
composer require --dev buggregator/trap -W
```

## Ready for production teams

Enterprise features when you need them:

- **[SSO Authentication](/config/sso)** — Auth0, Google, GitHub, Keycloak, GitLab, and generic OIDC.
- **[Database](/config/database)** — SQLite with in-memory or file-based persistence.
- **[Kubernetes Ready](/config/helm-chart)** — deploy as Deployment + Service with the official Helm chart.
- **[Webhooks](/config/webhooks)** — trigger external actions on incoming events.
- **[Prometheus Metrics](/config/metrics)** — monitor event counts with Grafana.
- **[Multi-project Support](/config/projects)** — separate events by project or team.
- **[MCP Server](/config/mcp)** — connect an AI agent (Claude Code, Codex, Cursor) with one command.
- **[Plugins](/config/plugins)** — turn the JSON or XML of any service into a readable card. Your AI agent writes the plugin.
  A plugin can also [listen on its own TCP port](/config/plugin-ports) and answer.
- **[Test and Linter Reports](/config/test-reports)** — each run of PHPUnit, pytest, PHPStan or ESLint is one card: what
  failed, why, and how long it took. The page **Checks** shows how the runs change over time.
- **[Mock Server](/config/mock-server)** — answer API calls with fixed responses and capture every request.
  Mock a few calls and [forward the rest](/config/mock-server#forward-to-the-real-api) to the real API.
- **[Mock Popular Services](/config/mock-services)** — Stripe, OpenAI, PayPal, Twilio, GitHub and others answer from your
  machine after one press.
- **[SMTP Mock Rules](/config/smtp-mock-rules)** — make the SMTP server refuse, slow down or drop mails by rule.
- **[Xdebug Proxy](/config/xdebug)** — share a paused Xdebug session with the browser and AI assistants, read-only.

## Also included

- **Favorites** — click the star on an important event, and **Clear** does not remove it. Cleared something by mistake? [**Undo**](/config/navigation#clear-and-delete) brings it back. [Sticky events](/config/sticky-events) also stay
  on top of the list while new events arrive, and a [replace key](/config/replace-key) updates one event in place.
- **Event screenshots** — export any event as an image to share with your team.
- **Keyboard shortcuts** — press `?` to see all shortcuts. Navigate with `j`/`k`, switch modules with `1`-`9`, `0` for all events, pause live updates with `p`. Single-key shortcuts can be turned off in Settings.
- **IDE integration** — click file paths to open them in VS Code, PhpStorm, or [14 other IDEs](/config/var-dumper). Custom path mappings for Docker.
- **[Three looks](/config/looks)** — Classic by default; Calm and Desk as previews, one click away in Settings.
- **Dark / Light themes** — follows your system preference or set manually.
- **[Installable app](/config/pwa)** — install the UI as a desktop app with a new-events badge on its icon.

## Tech stack

- [Go programming language](https://go.dev/) (single binary, no external dependencies)
- [SQLite](https://www.sqlite.org/) (embedded database, in-memory or file-based)
- [Vue 3](https://vuejs.org/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vite.dev/)
- [TailwindCSS](https://tailwindcss.com/) + [Pinia](https://pinia.vuejs.org/)
- Built-in WebSocket server ([Centrifugo v5](https://centrifugal.dev/) protocol)

## Open source. Built with the community.

Buggregator is free forever. No paid plans, no feature gates. If it helps you, consider
[starring the repo](https://github.com/buggregator/server).

Contributions are welcome — bugs, features, docs.

[Contribution guidelines](./contributing.md) · [GitHub](https://github.com/buggregator/server) · [Discord](https://discord.gg/vDsCD3EKUB)

### Support the project

Buggregator is and will always be free. Sponsors help fund server costs, development time, and new features.

- [Support on Patreon](https://patreon.com/butschster)
- [Browse issues](https://github.com/buggregator/server/issues) — find something to work on
- [Join Discord](https://discord.gg/vDsCD3EKUB) — ask questions, share feedback
