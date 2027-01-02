---
llms_description: "Installation via standalone binary (curl one-liner; all OS: /install), Docker run, Docker Compose, and Kubernetes. Port mapping: 8000 (HTTP/Sentry/Ray/Inspector/XHProf/SMS/HTTP Dumps), 1025 (SMTP), 9912 (VarDumper TCP), 9913 (Monolog TCP), 4317 (OpenTelemetry OTLP/gRPC) and 4318 (OTLP/HTTP), both since server 2.23.0, 1883 (MQTT broker, since 2.25.0). Configuration via buggregator.yaml, environment variables, or CLI flags. Optional ports: 8080 (HTTP proxy), 9003 (Xdebug proxy, off by default). Mock server under /mock/ on 8000. Binaries for Linux, macOS and Windows (no VarDumper on Windows). Image tags: latest, 2, 2.6, 2.6.0."
---

# Getting Started

## Three steps. That's it.

1. **Run one command** — start Buggregator with a single command. No installation, no registration, no configuration files.
2. **Add one env variable** — change one line in your `.env` file. Your existing Sentry SDK, VarDumper, Monolog, or Ray — they all just work.
3. **Open your browser** — navigate to http://127.0.0.1:8000 and start debugging. No login required.

## Quick Start

Two ways to run it. Both give the same Buggregator.

- **Binary**: one file, no Docker. Good on your own machine.
- **Docker**: one container. Good when your app already runs in Docker Compose.

Setting it up with an AI agent? Give it [the agent setup page](/agent-setup). Buggregator runs already? [Connect your
agent](/config/mcp) with one command, and it reads your errors, mail and logs itself.

Want to know what happens to the data you send? See [How Buggregator Works](/architecture).

### Binary

Buggregator is a single binary with no dependencies. One command installs it (from v2.6.0).

Linux and macOS — puts `buggregator` in `~/.local/bin`, no `sudo`, checks the checksum:

```bash
curl -fsSL https://raw.githubusercontent.com/buggregator/server/master/scripts/install.sh | sh
buggregator
```

Windows (PowerShell) — puts `buggregator.exe` in `%LOCALAPPDATA%\Programs\buggregator`, checks the checksum:

```powershell
irm https://raw.githubusercontent.com/buggregator/server/master/scripts/install.ps1 | iex
& "$env:LOCALAPPDATA\Programs\buggregator\buggregator.exe"
```

- The script picks the file for your system and CPU (Intel/AMD or ARM).
- Windows: the folder is not added to `PATH`, so run it by its full path, as above.
- Linux and macOS: if `~/.local/bin` is not in your `PATH`, the script says so. Then run `~/.local/bin/buggregator`.
- On Windows, the VarDumper module (port 9912) is not available. Every other module works.

<details>
<summary>Download the file yourself</summary>

```bash
# Linux (Intel/AMD). ARM: buggregator-linux-arm64
curl -fsSL -o buggregator https://github.com/buggregator/server/releases/latest/download/buggregator-linux-amd64
chmod +x buggregator
./buggregator

# macOS (Apple Silicon). Intel: buggregator-darwin-amd64
curl -fsSL -o buggregator https://github.com/buggregator/server/releases/latest/download/buggregator-darwin-arm64
chmod +x buggregator
./buggregator
```

```powershell
# Windows (PowerShell). ARM, from v2.6.0: buggregator-windows-arm64.exe
Invoke-WebRequest https://github.com/buggregator/server/releases/latest/download/buggregator-windows-amd64.exe -OutFile buggregator.exe
.\buggregator.exe
```

Downloaded in a browser instead? These are the usual system prompts:

- macOS blocks the file once. Run `xattr -d com.apple.quarantine buggregator`, or right-click → **Open**.
  `curl` and the script do not hit this.
- Windows SmartScreen says «Windows protected your PC». Click **More info → Run anyway**, or run
  `Unblock-File .\buggregator.exe`.

</details>

Open http://127.0.0.1:8000 in your browser. Done.

All systems, ports, keeping events after a restart: [Install the binary](/install).

### Only on this computer

The binary listens on all network interfaces, so other machines on your network can reach it. To keep it local:

```bash
HTTP_ADDR=127.0.0.1:8000 SMTP_ADDR=127.0.0.1:1025 MONOLOG_ADDR=127.0.0.1:9913 VAR_DUMPER_ADDR=127.0.0.1:9912 PROXY_ADDR=127.0.0.1:8080 OTLP_GRPC_ADDR=127.0.0.1:4317 OTLP_HTTP_ADDR=127.0.0.1:4318 MQTT_ADDR=127.0.0.1:1883 buggregator
```

```powershell
$env:HTTP_ADDR="127.0.0.1:8000"; $env:SMTP_ADDR="127.0.0.1:1025"; $env:MONOLOG_ADDR="127.0.0.1:9913"; $env:PROXY_ADDR="127.0.0.1:8080"; $env:OTLP_GRPC_ADDR="127.0.0.1:4317"; $env:OTLP_HTTP_ADDR="127.0.0.1:4318"; $env:MQTT_ADDR="127.0.0.1:1883"; & "$env:LOCALAPPDATA\Programs\buggregator\buggregator.exe"
```

The install scripts print the same line after they finish. The Docker samples below already publish on
`127.0.0.1` only.

### Docker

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

### Docker Compose

Add Buggregator to your `docker-compose.yml` alongside your other services:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:2.23.0
    ports:
      - 127.0.0.1:8000:8000
      - 127.0.0.1:1025:1025
      - 127.0.0.1:9912:9912
      - 127.0.0.1:9913:9913
      - 127.0.0.1:4317:4317
      - 127.0.0.1:4318:4318
```

No environment configuration needed. Works out of the box.

The tag `2.23.0` pins one release, so a new version never arrives by surprise. Change it when you decide to upgrade;
see [Image Tags](#image-tags).

## Just change the address

If Buggregator is part of an existing Docker Compose stack, other services can reach it by its service name.
Change your app's `.env` to point at the container — that's the only change you need:

```dotenv
# Sentry — only the host changed. Your Sentry SDK keeps working exactly the same.
SENTRY_LARAVEL_DSN=http://sentry@buggregator:8000/1

# Ray
RAY_HOST=ray@buggregator
RAY_PORT=8000

# VarDumper
VAR_DUMPER_FORMAT=server
VAR_DUMPER_SERVER=buggregator:9912

# Monolog
LOG_CHANNEL=socket
LOG_SOCKET_URL=buggregator:9913

# SMTP — email capture
MAIL_HOST=buggregator
MAIL_PORT=1025
```

## Ports

Each port serves a specific module. You only need to expose the ports for the features you use:

| Port | Protocol | Module | What it does |
|------|----------|--------|-------------|
| **8000** | HTTP | [Sentry](./config/sentry.md), [Ray](./config/ray.md), [Inspector](./config/inspector.md), [HTTP Dumps](./config/http-dumps.md), [XHProf](./config/xhprof.md), [SMS](./config/sms.md) | Web UI + HTTP-based event ingestion. This is the only required port. |
| **1025** | SMTP | [Fake SMTP Server](./config/smtp.md) | Captures outgoing emails. Point your app's SMTP config here. |
| **9912** | TCP | [Symfony VarDumper](./config/var-dumper.md) | Receives `dump()` / `dd()` output. |
| **9913** | TCP | [Monolog](./config/monolog.md) | Receives log records via Monolog's `SocketHandler`. |
| **4317** | gRPC | [OpenTelemetry](./config/opentelemetry.md) | Receives traces, logs and metrics over OTLP/gRPC. Since server 2.23.0. |
| **4318** | HTTP | [OpenTelemetry](./config/opentelemetry.md) | The same over OTLP/HTTP; port 8000 takes it too. Since server 2.23.0. |
| **1883** | MQTT | [MQTT](./config/mqtt.md) | An MQTT broker that shows every message. Or passes everything on to your own broker. Since server 2.25.0. |
| **8080** | HTTP | [HTTP Proxy](./config/http-proxy.md) | Forward proxy that captures request + response pairs. Optional. |
| **9003** | TCP (DBGp) | [Xdebug Proxy](./config/xdebug.md) | Sits between Xdebug and your IDE. Off by default; listens on `127.0.0.1` unless you change `XDEBUG_PROXY_ADDR`. |

Port 8000 also serves the [mock server](./config/mock-server.md) under `/mock/`.

Docker does not start the container when a published port is already taken, for example `4317` by an OpenTelemetry
Collector. Remove that line.

If you only need specific features, omit the unused ports. For example, VarDumper only:

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:9912:9912 \
  ghcr.io/buggregator/server:latest
```

## Kubernetes

The recommended way to deploy Buggregator on Kubernetes is using the [Helm chart](./config/helm-chart.md):

```bash
helm install buggregator oci://ghcr.io/buggregator/helm-chart/buggregator
```

See the [Helm chart documentation](./config/helm-chart.md) for SSO, Ingress, Prometheus, and more.

Or deploy manually as a `Deployment` + `Service`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: buggregator
spec:
  replicas: 1
  selector:
    matchLabels:
      app: buggregator
  template:
    metadata:
      labels:
        app: buggregator
    spec:
      containers:
        - name: buggregator
          image: ghcr.io/buggregator/server:2.23.0
          ports:
            - containerPort: 8000
            - containerPort: 1025
            - containerPort: 9912
            - containerPort: 9913
            - containerPort: 4317
            - containerPort: 4318
---
apiVersion: v1
kind: Service
metadata:
  name: buggregator
spec:
  selector:
    app: buggregator
  ports:
    - name: http
      port: 8000
    - name: smtp
      port: 1025
    - name: var-dumper
      port: 9912
    - name: monolog
      port: 9913
    - name: otlp-grpc
      port: 4317
    - name: otlp-http
      port: 4318
```

## Configuration

Buggregator can be configured via a YAML config file, environment variables, or CLI flags.
The priority order is: **CLI flags > Environment variables > Config file > Defaults**.

See the [server configuration guide](./config/server.md) for the full reference.

### Quick example with environment variables

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -e DATABASE_DSN=/data/buggregator.db \
  -e METRICS_ENABLED=true \
  -v ./data:/data \
  ghcr.io/buggregator/server:latest
```

## Image Tags

| Tag | Description |
|-----|-------------|
| `latest` | Latest stable release. Good for a quick try. |
| `X` (e.g., `2`) | Latest release of a major version. Published since v2.6.0. |
| `X.Y` (e.g., `2.6`) | Latest patch of a minor version. |
| `X.Y.Z` (e.g., `2.11.0`) | One exact release, pinned. **Recommended** for a team, CI and compose files. |

Image tags have no `v` (`2.11.0`); release pages and binaries do (`v2.11.0`). A minor release may change behaviour:
read the [release notes](https://github.com/buggregator/server/releases) before you move the pin.

## Security

The examples on this page publish every port as `127.0.0.1:…`, so only your machine can reach them. Your events
are not sent anywhere unless you set up [webhooks](/config/webhooks). A few things do go out, such as the new-version check: see
[Security and data](/security) for the full list and which ones you can turn off.

> **Warning:** If you remove the `127.0.0.1:` prefix (e.g., `-p 8000:8000`), the port becomes accessible from
> outside your machine. Only do this if you understand the implications.

For team environments, consider enabling [SSO authentication](./config/sso.md) to restrict access to the UI. SSO
does not close the ports that receive events: see [Security and data → What SSO protects](/security#what-sso-protects).
