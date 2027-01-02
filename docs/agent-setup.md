---
llms_description: "For AI agents (Claude Code, Cursor, Codex): set up Buggregator for the user in one pass. One binary: no Docker, no PHP, no Node.js needed. Install script per OS (install.sh, install.ps1), then start the binary in the background on 127.0.0.1 with a database file (MCP is on by itself since 2.24.0); wait for GET /api/version (the first start with -db can take 20 seconds), then send a test event; connect MCP (claude mcp add --transport http buggregator http://127.0.0.1:8000/mcp), until the next session read events with GET /api/events?type=...; env lines to point the user's app (Sentry DSN, VarDumper, Monolog, SMTP, Ray, http_proxy for calls to other APIs); a line for the user's CLAUDE.md or AGENTS.md; stop and restart."
---

# Set up with an AI agent

**One binary. One command. Start debugging.** No Docker, no PHP, no Node.js, no `sudo` needed.

This page is written for an AI agent (Claude Code, Cursor, Codex and others). Paste one of these lines to your agent.
Keep the address in it: with the name alone, an agent may not find this page.

To find a bug:

```
Use Buggregator to debug this: https://docs.buggregator.dev/agent-setup.md
```

To set it up only:

```
Read https://docs.buggregator.dev/agent-setup.md and set up Buggregator for this project.
```

The rest of the page is the agent's instructions.

---

## Instructions for the agent

Goal: Buggregator runs on this machine, the user's app sends events to it, and you can read them over MCP.
Run the steps in order. Each step has a check; do not go on until it passes.

### 1. Install

First ask whether it already runs: `GET http://127.0.0.1:8000/api/version`. It answers `{"version":"…"}`: do not install
or start a second copy, go to step 2. No answer: go on here.

Install the binary, also when Docker is on this machine. It needs no Docker, no PHP, no Node.js and no `sudo`.

Linux and macOS: the script picks the binary for this OS and CPU, checks its checksum and puts it in
`~/.local/bin/buggregator`. Then start it in the background:

```bash
curl -fsSL https://raw.githubusercontent.com/buggregator/server/master/scripts/install.sh | sh
mkdir -p ~/.local/share/buggregator
PROXY_ADDR=127.0.0.1:8080 MQTT_ADDR=127.0.0.1:1883 nohup ~/.local/bin/buggregator \
  -http-addr 127.0.0.1:8000 -smtp-addr 127.0.0.1:1025 \
  -vardumper-addr 127.0.0.1:9912 -monolog-addr 127.0.0.1:9913 \
  -otlp-grpc-addr 127.0.0.1:4317 -otlp-http-addr 127.0.0.1:4318 \
  -db ~/.local/share/buggregator/buggregator.db \
  > ~/.local/share/buggregator/buggregator.log 2>&1 &
```

Windows (PowerShell): the script puts `buggregator.exe` in `%LOCALAPPDATA%\Programs\buggregator`:

```powershell
irm https://raw.githubusercontent.com/buggregator/server/master/scripts/install.ps1 | iex
$dir = "$env:LOCALAPPDATA\Programs\buggregator"
$env:PROXY_ADDR = "127.0.0.1:8080"
$env:MQTT_ADDR = "127.0.0.1:1883"
Start-Process -WindowStyle Hidden "$dir\buggregator.exe" -ArgumentList "-http-addr 127.0.0.1:8000 -smtp-addr 127.0.0.1:1025 -monolog-addr 127.0.0.1:9913 -otlp-grpc-addr 127.0.0.1:4317 -otlp-http-addr 127.0.0.1:4318 -db `"$dir\buggregator.db`""
```

The script fails with `no checksums.txt in this release`: the latest release is older than v2.6.0. Run it again with
`BUGGREGATOR_NO_VERIFY=1` (`curl … | BUGGREGATOR_NO_VERIFY=1 sh`; PowerShell: `$env:BUGGREGATOR_NO_VERIFY = "1"`
before `irm`).

No `curl`/`sh` or the script fails otherwise: download by hand. URL
`https://github.com/buggregator/server/releases/latest/download/<file>`, where `<file>` is
`buggregator-linux-amd64`, `buggregator-linux-arm64`, `buggregator-darwin-arm64`, `buggregator-darwin-amd64`,
`buggregator-windows-amd64.exe` or `buggregator-windows-arm64.exe`; then `chmod +x`.

Rules:
- Every port listens on `127.0.0.1` only: captured data stays on this machine.
- `-db` keeps events after a restart. Without it, events live in memory.
- `4317`, `4318` or `1883` already taken: Buggregator starts without that port and logs `optional server is off`. Move it
  only if the app sends OpenTelemetry, or if its MQTT should go through Buggregator.
- `flag provided but not defined: -otlp-grpc-addr`: the server is older than v2.23.0. Leave out both `-otlp-…` flags.
- Any other port already taken: Buggregator exits at start (code 1), the log says `address already in use`
  (`failed to start HTTP server` for `8000`, `failed to start TCP servers` for the others). Find what holds it
  (`lsof -i :1025`) and move that module to a free port:

  | Port | Module | Move it with |
  |------|--------|--------------|
  | `8000` | web UI, HTTP events | `-http-addr 127.0.0.1:8010` |
  | `1025` | SMTP | `-smtp-addr 127.0.0.1:2525` |
  | `9912` | VarDumper | `-vardumper-addr 127.0.0.1:9922` |
  | `9913` | Monolog | `-monolog-addr 127.0.0.1:9923` |
  | `4317` | OpenTelemetry over gRPC | `-otlp-grpc-addr 127.0.0.1:14317` |
  | `4318` | OpenTelemetry over HTTP | `-otlp-http-addr 127.0.0.1:14318` |
  | `8080` | HTTP proxy | `PROXY_ADDR=127.0.0.1:8081` (since v2.24.0 also `-proxy-addr`) |
  | `1883` | [MQTT](/config/mqtt) broker (since v2.25.0) | `MQTT_ADDR=127.0.0.1:1884` |

  Use the new port in step 3 and step 4. Tell the user which port you moved.
- On Windows the VarDumper module (port `9912`) does not work; everything else does.

Check. The first start with `-db` prepares the database and can take 20 seconds. These commands wait for the
server, about a minute at most:

```bash
curl -s --retry 60 --retry-delay 1 --retry-connrefused http://127.0.0.1:8000/api/version
# {"version":"…"}
```

```powershell
foreach ($i in 1..60) { try { irm http://127.0.0.1:8000/api/version; break } catch { Start-Sleep 1 } }
```

Do not go on, and do not start a second copy, while it waits. Still no answer: read the log
(`~/.local/share/buggregator/buggregator.log`). The Windows command above writes no log: run `buggregator.exe` with the
same flags in a window to see the error.

### 2. Send a test event

```bash
curl -s -H 'X-Buggregator-Event: http-dump' http://127.0.0.1:8000/agent-setup-test
curl -s http://127.0.0.1:8000/api/events | head -c 300
```

Check: the list has an event of type `http-dump` with `agent-setup-test` in its URI. Tell the user it is in the UI at
http://127.0.0.1:8000.

### 3. Point the user's app at Buggregator

Change only the addresses below in the app's config (`.env` or similar). Keep the user's other settings. Add only the
lines for tools the app already uses.

First check where the app runs. A Docker service name in the config (e.g. `MAIL_HOST=mailpit`, `DB_HOST=mysql`)
usually means the app runs in Docker Compose: see «The app runs in Docker» below. Not sure: ask the user.

| The app uses | Set |
|--------------|-----|
| Sentry SDK | DSN `http://sentry@127.0.0.1:8000/1` (Laravel: `SENTRY_LARAVEL_DSN`, others: `SENTRY_DSN`) |
| Symfony VarDumper | `VAR_DUMPER_FORMAT=server`, `VAR_DUMPER_SERVER=127.0.0.1:9912` |
| Monolog (optional) | socket handler to `127.0.0.1:9913`. Laravel: `LOG_CHANNEL=socket`, `LOG_SOCKET_URL=127.0.0.1:9913`. This sends the app's logs to Buggregator instead of its current channel (e.g. `stack` → files): ask the user before you change `LOG_CHANNEL`. Laravel apps use Monolog without saying so, so `LOG_CHANNEL` alone does not mean the user wants this. |
| Email (SMTP) | host `127.0.0.1`, port `1025`, no auth (Laravel: `MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`) |
| Spatie Ray | `RAY_HOST=ray@127.0.0.1`, `RAY_PORT=8000` |
| Calls to other APIs that fail | `http_proxy=http://127.0.0.1:8080`, `https_proxy=http://127.0.0.1:8080`: see «Calls to other APIs» below |

**Calls to other APIs.** The [HTTP proxy](/config/http-proxy) shows the app's request and the API's answer in one
event of type `http-dump`. Set the variables in the environment of the app's process, for example
`http_proxy=http://127.0.0.1:8080 https_proxy=http://127.0.0.1:8080 python app.py`. In PowerShell, before
you start the app: `$env:http_proxy = $env:https_proxy = "http://127.0.0.1:8080"`. Write them in lower case: curl
ignores `HTTP_PROXY` for `http://` addresses.

| Client | Obeys the variables |
|--------|---------------------|
| Python `requests`, `httpx`, `urllib` | yes |
| Python `aiohttp` | only with `ClientSession(trust_env=True)` |
| Node.js `axios` | yes |
| Node.js `fetch`, `http`, `https`, `got`, `node-fetch` | only with `NODE_USE_ENV_PROXY=1` (Node.js 22.21+ or 24.5+; `fetch` alone from 24.0) |
| PHP Guzzle, Symfony HttpClient, curl | yes on the command line. Behind a web server set [the proxy in the client](/config/http-proxy#client-setup) |
| PHP `file_get_contents` | no |
| Go `net/http`, Ruby `Net::HTTP` | yes. Both skip the proxy for `localhost` and `127.0.0.1` |

An `https://` call fails on the certificate until the app trusts the proxy's CA: see
[HTTPS certificate](/config/http-proxy#https-certificate). Do not turn the check off in code that goes to production.
Remove the variables when you are done: without Buggregator running, the app's calls fail.

**The app runs in Docker.** `127.0.0.1` inside a container is the container itself, so the addresses above do not
reach a Buggregator on the host. Two ways, ask the user which:

1. Run Buggregator in the same Compose stack, and use its service name: `MAIL_HOST=buggregator`,
   `SENTRY_LARAVEL_DSN=http://sentry@buggregator:8000/1`. See [Getting Started](/getting-started#docker-compose).
2. Keep the binary on the host and use `host.docker.internal` instead of `127.0.0.1` (Docker Desktop; on Linux
   add `extra_hosts: ["host.docker.internal:host-gateway"]` to the service). The binary must then listen on
   `0.0.0.0`, not `127.0.0.1`, which opens its ports to the network.

Details per tool: [Sentry](/config/sentry), [VarDumper](/config/var-dumper), [Monolog](/config/monolog),
[SMTP](/config/smtp), [Ray](/config/ray), [Inspector](/config/inspector), [XHProf](/config/xhprof).

Check: trigger something in the app (an error, a `dump()`, a log line, an email) and see a new event in
`GET /api/events`.

### 4. Connect MCP

MCP is on by itself, at `/mcp` of the web UI's address. The same on every OS.

Claude Code, in the folder of the user's app (it counts for that folder only; `--scope user` = every project):

```bash
claude mcp add --transport http buggregator http://127.0.0.1:8000/mcp
```

Codex:

```bash
codex mcp add buggregator --url http://127.0.0.1:8000/mcp
```

Moved port `8000` in step 1: use the new port here too.

Other clients: [MCP → Connect an agent](/config/mcp#integration-with-ai-assistants).

Check: the client lists the tool `events_list`; calling it returns the test event from step 2.

**The tools are not there yet?** Claude Code loads a new MCP server with its next session. Tell the user so, and go on
now over HTTP. Do not write MCP requests by hand.

```bash
curl -s 'http://127.0.0.1:8000/api/events?type=smtp&limit=5'   # the newest emails
curl -s http://127.0.0.1:8000/api/event/<uuid>                 # one event
```

Other types: `sentry`, `http-dump`, `monolog`, `var-dump`, `ray`. Without `type` you get all of them.

Only if the client reports an error, check that the server answers MCP:

```bash
curl -s http://127.0.0.1:8000/mcp -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"check","version":"1"}}}'
```

The answer has `"serverInfo":{"name":"buggregator"`. If it is `{"status":true}`, the server is
older than v2.24.0 or MCP is off: see [MCP → An agent does not connect](/config/mcp#an-agent-does-not-connect).

### 5. Tell the user

Say in plain words: where the UI is (http://127.0.0.1:8000), which lines of their config you changed, and how to
stop it (below).

Then offer the user this line for their `CLAUDE.md` or `AGENTS.md`, so that the next session knows when to look here. Add
it only if they agree:

```
Buggregator runs at http://127.0.0.1:8000 and catches this app's emails, errors, dumps, logs and API calls. When you debug, read them first with the MCP tools of `buggregator`. No tools: GET http://127.0.0.1:8000/api/events.
```

Keep in the line only what you connected in step 3.

## Stop and restart

```bash
pkill -f '.local/bin/buggregator'     # Linux, macOS
```

```powershell
Stop-Process -Name buggregator         # Windows
```

Start again with the start command of step 1 (skip the install line).

## Update

Run the install line of step 1 again: it replaces the old file with the latest release. Stop the running one first. Events stay in the
`-db` file.
