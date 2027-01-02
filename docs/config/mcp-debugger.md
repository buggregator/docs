---
description: "See every call your AI agent makes to your MCP servers: arguments, answer, error, time, and why a server did not start."
llms_description: "MCP debugger (since 2.25.0, module mcp-debug, on by default): records what an AI agent says to YOUR MCP servers; not the same as /config/mcp, Buggregator's own MCP server. Quick way, in a terminal on the agent's machine, not inside an agent session: buggregator mcp attach [claude|codex|cursor|vscode|copilot] (-only, -yes, -to, -project), buggregator mcp detach. claude = this folder only, .mcp.json untouched; the others = all folders. Skipped: servers with a browser sign-in, with a key in the address. By hand, HTTP: PUT /api/mcp/servers/<name> {\"url\":\"...\"} or mcp_debug.servers, agent uses http://127.0.0.1:8000/mcp/<name>; program (stdio): buggregator mcp-tap -name files -- <command>. Pages: /mcp-servers (calls), /mcp-servers/timeline, /servers, /tools, /problems, /connect. API: /api/mcp/calls, /api/mcp/calls/{id}, /api/mcp/problems (page: /mcp-servers/problems), /api/mcp/servers/<id>/starts, /api/mcp/wait?server=&tool=&state=failed&since=&timeout= (408 on timeout). MCP tools: mcp_problems (start here), mcp_calls, mcp_call, mcp_servers, mcp_wait. Settings mcp_debug: forward any|public|off, content keep|names, slow_ms 5000, max_calls 20000, max_size_mb 256, trace true, repeat on|off; env MCP_DEBUG_FORWARD, MCP_DEBUG_CONTENT, MCP_DEBUG_REPEAT; MCP_TAP_CONTENT for the tap. Secrets in calls are stored as ***, but the address of a server you add by hand is stored whole, a key in it included (shown as ***). Old HTTP+SSE: calls are recorded, listing tools and calling from the page answer 409 old_sse. Programs are never started by the server (409 program); buggregator mcp repeat <server> <tool> does it in a terminal. Feed event type mcp."
---

# MCP Debugger

Your AI agent calls your MCP server, and something goes wrong: a tool fails, the answer is empty, or the server does not
appear at all. The agent tells you little about it. The MCP debugger stands between the agent and the server and keeps
every call: the arguments, the answer, the time and the error.

Example: the agent says «I could not take the payment». The page shows the call `pay_order` with `{"id": 77}` and the
answer `Payment failed`. Below it you see why: inside your server, a request to the bank got a `500`.

![The failed call pay_order: its arguments, its answer, and the requests the server made during the call](/images/mcp-debugger-call.webp)

Available since server `2.25.0`. It is on by default, and records nothing until you connect a server.

> **Want your agent to read Buggregator itself?** That is another thing: [MCP (AI Assistants)](/config/mcp). This page is
> about MCP servers you write or use.

## Connect your servers with one command {#attach}

Start Buggregator. Then open a terminal in the folder of your project and run:

```bash
buggregator mcp attach claude
```

The command shows what it will change and asks first. After your yes, start Claude Code again in that folder. Its next
calls are on the page **MCP** (`/mcp-servers`).

Other agents work the same way:

| Command | Agent | What it changes | Where it counts |
|---------|-------|-----------------|-----------------|
| `buggregator mcp attach claude` | Claude Code | your settings of this folder in `~/.claude.json` | this folder |
| `buggregator mcp attach codex` | Codex | `~/.codex/config.toml` | all folders |
| `buggregator mcp attach cursor` | Cursor | `~/.cursor/mcp.json` | all folders |
| `buggregator mcp attach vscode` | VS Code | `mcp.json` of your default profile | all folders |
| `buggregator mcp attach copilot` | GitHub Copilot | `~/.copilot/mcp-config.json`. VS Code reads this file, too | all folders |

`buggregator mcp attach` without a name lists the agents it found on your machine and changes nothing.

Files that belong to a project, such as `.mcp.json` or `.cursor/mcp.json`, stay as they are. With Claude Code the servers
from `.mcp.json` are connected too: your own settings then stand in front of that file. For the other agents only
the servers from your own settings are connected.

Put everything back when you are done. For Claude Code, run it in the same folder:

```bash
buggregator mcp detach
```

It undoes only what `attach` changed. What you changed yourself since then stays.

Good to know:

- **Run it in your own terminal.** Inside a session of Claude Code `attach claude` refuses and changes nothing.
- **Your company allows Copilot only certain MCP servers?** Then Copilot may block a changed one, until you run `detach`.
- **You need the program `buggregator` on the machine of the agent,** also when the server runs in Docker.
  [Install the binary](/install); you do not have to start it as a server.
- **Buggregator at another address?** Add `-to http://127.0.0.1:9000`, or set `BUGGREGATOR_URL`.
- **[Sign-in](/config/sso) is on?** Put your token into `BUGGREGATOR_TOKEN`; `buggregator mcp repeat` needs it, too.
- **Only some servers?** Add `-only shop,files`.
- While Claude Code is attached, `claude mcp list` prints `Conflicting scopes` for servers from `.mcp.json`. That is
  expected: the same name is now in two places. It is gone after `detach`.

`attach` leaves some servers alone and says why. Two common reasons:

- the server wants a sign-in through the browser. That does not work through Buggregator;
- the address has a key in it. Buggregator would have to store it. If it is no key, name the server with `-only`.

## Connect by hand

An MCP server is one of two kinds. It has an address (HTTP), or it is a program that the agent starts (stdio). The page
**MCP → Connect** has the texts for both, with the address of your Buggregator.

### A server with an address {#http}

Tell Buggregator where your server is. The last part of the path is a name you choose: small letters, digits and `-`.

```bash
curl -X PUT http://127.0.0.1:8000/api/mcp/servers/shop --json '{"url": "http://127.0.0.1:3000/mcp"}'
```

The page **MCP → Servers** has the button **Add a server** for the same. Or write it into `buggregator.yaml` and restart
Buggregator:

```yaml
mcp_debug:
  servers:
    - name: shop
      url: http://127.0.0.1:3000/mcp
```

Then give your agent the address of Buggregator instead of the old one:

```json
{
  "mcpServers": {
    "shop": {
      "type": "http",
      "url": "http://127.0.0.1:8000/mcp/shop"
    }
  }
}
```

Start the agent again. Leave the headers with your keys as they are: Buggregator passes them on.

If Buggregator runs in Docker and your MCP server on your machine, write `http://host.docker.internal:3000/mcp`. Inside the
container, `127.0.0.1` is the container itself. On Linux add this to the service `buggregator`, too:

```yaml
    extra_hosts:
      - host.docker.internal:host-gateway
```

There your MCP server must also listen on an address that the container can reach, not on `127.0.0.1` only.

### A server that is a program {#program}

Put `buggregator mcp-tap` and `--` before its command in the settings of the agent:

```json
{
  "mcpServers": {
    "files": {
      "command": "buggregator",
      "args": ["mcp-tap", "-name", "files", "--", "npx", "-y", "@modelcontextprotocol/server-filesystem", "."]
    }
  }
}
```

The agent starts `mcp-tap`, and `mcp-tap` starts your program. It passes everything on unchanged and sends a copy to
Buggregator. When Buggregator is off, your program works as before, only nothing is recorded.

`buggregator` must be on the `PATH` of the agent; else give the full path. For a Buggregator at another address add
`"-to", "http://127.0.0.1:9000"` before `"--"`.

## What you see

### Calls

The page **MCP → Calls** groups calls by what the agent did in one go. A group ends when the agent makes no call for 60
seconds, unless the agent sends a trace id of its own: then that id decides.

Press **Errors** or **Slow** above the list to see only those calls. A call is slow when it takes over 5 seconds.

A call has one of these ends:

| State | Meaning | Example |
|-------|---------|---------|
| OK | the tool answered | |
| Tool error | the tool itself said no. The model reads the answer and may try again | `Invalid input` |
| Protocol error | the server did not accept the call | `Tool nope not found` |
| Cancelled | the agent gave up | |
| Connection lost | the connection ended before the answer | |

A tool error comes with HTTP status `200`. So a plain list of HTTP requests shows it as a success, and this page does not.

**Inside the server** lists what your server sent to Buggregator while it worked on the call: errors, HTTP requests, SQL
queries, logs. For that your server needs [Sentry](/config/sentry) or [OpenTelemetry](/config/opentelemetry) pointed at
Buggregator. Each call of an HTTP server carries a trace id in the headers `traceparent` and `sentry-trace`. If your server
goes on with that id, the tie is **exact**. Without it Buggregator goes by time, and the page marks the tie as a guess.

**Repeat with a change** on the page of a call makes the same call once more, without the agent. A form opens with the
arguments of the call: change what you want, and the new answer stands above the old one. Where `***` stands for a hidden
secret, write the real value first. The call is real, as [on the page Tools](#tools); for a program the page gives you a
command for the terminal instead.

### A server that did not start {#did-not-start}

An agent often says only that a server failed. **MCP → Servers** shows the reason: the exit code and what the program
wrote to stderr.

![A server that did not start: the error of the database, exit code 1, and a warning about a line on stdout](/images/mcp-debugger-servers.webp)

In this example the program could not reach its database. The page also found a second mistake: the program prints a line
to stdout. There only messages of the protocol may be. Print the rest to stderr, in Node.js with `console.error`.

This works for programs connected with `attach` or `mcp-tap`. Buggregator keeps the last 20 starts, and the last 64 KB of
stderr of each.

### Timeline

**MCP → Timeline** puts one group of calls on a scale of time, with what happened inside the server below each call. You
see at once which call took the 9 seconds.

![The timeline of one run: one long call, one failed call, and the requests inside the server](/images/mcp-debugger-timeline.webp)

The answers of the model stand between the calls, each with a number. A call says in which answer the model asked for it.
Where Buggregator can only guess that, the page says so. This works with Claude Code, when its requests to the model go
through the [HTTP proxy](/config/http-proxy): calls of other agents do not say which answer they came from. Without the
answers the page shows the rest, and says why.

### Problems

**MCP → Problems** lists what is wrong: servers that did not start, failed calls, slow tools, answers that are too big.
Each problem says how Buggregator knows, and leads to its proof, for example the failed call. What is certain stands under
**For sure**, guesses stand under **Looks like it**.

**Hide** takes a problem off the list, for everybody. You can show it again.

### Tools, and calling one yourself {#tools}

**MCP → Tools** lists what a server offers: its tools, resources and prompts. For each tool you see:

- the schema of its arguments;
- how often agents called it, and how often it failed;
- about how many tokens its description costs the model. A long description that nobody uses still costs.

For a server with an address, **Ask the server** (later **Ask again**) reads the list from the server. No agent is needed.

You can call a tool from the page, too. Fill in the form, or write JSON, and press **Call**. **The call is real:** the
server does the work, as for an agent. If the server does not say that a tool is safe, you have to confirm first.

Calls you make yourself are marked and not counted as the agent's. A key that the agent used is used for your call too. It
is kept in memory only. With [sign-in](/config/sso) on it is not reused, and you give a key yourself.

Turn this off for everybody with `MCP_DEBUG_REPEAT=off`.

**A program is never started from the page.** To repeat its call, use a terminal:

```bash
buggregator mcp repeat files read_file -args '{"path": "README.md"}'
```

Without `-args` the newest call of that tool is repeated as it was. If it had a secret in its arguments, you have to give
`-args`: the secret was not stored. The command to start the program comes from your
settings of Claude Code. For a program you connected in another agent this does not work.

### In the feed

The [feed](/config/feed-filters) gets a card only when something went wrong:

- one card for a group of calls with a failed one. It says for example «1 of 3 calls failed»;
- one card for a program that did not start.

Calls that went well make no cards. Nor do calls you make yourself.

## Let your agent look {#agent}

If [Buggregator's own MCP server](/config/mcp) is connected to your agent, ask it in plain words:

> My MCP server `stock` does not work. Look into Buggregator and tell me why.

It has five tools for this. All of them only read, so they stay in [read-only mode](/config/mcp#read-only-mode).

| Tool | What it answers |
|------|-----------------|
| `mcp_problems` | What is wrong now: servers that did not start, failed calls, slow tools, answers that are too big. The place to start |
| `mcp_calls` | The list of calls, by server, tool, state or text |
| `mcp_call` | One call in full, with what happened inside the server |
| `mcp_servers` | The servers, their state, their tools and the last starts of a program |
| `mcp_wait` | Waits until a call is over, at most 60 seconds |

`mcp_problems` keeps facts and guesses apart. A guess is, for example, that the agent passed a wrong argument: one call
failed, and the next one went well with another value.

## Use it in a test {#wait}

Let your agent work, and wait for the end of a call:

```bash
curl 'http://127.0.0.1:8000/api/mcp/wait?server=shop&tool=pay_order&state=failed&timeout=30s'
```

The answer is the call. If none comes in time, the status is `408`. The longest wait is 60 seconds.

Without `since` a call from before counts as well. To wait only for new ones, take the time before you start and pass it
as `since`, for example `since=2027-01-02T10:00:00Z`.

## Over the API {#api}

A script can read the same as the pages show:

- `GET /api/mcp/problems` lists what is wrong, each with the calls that prove it. `"sure": false` marks a guess. The tool
  `mcp_problems` gives an agent the same.
- `GET /api/mcp/runs/<id>/timeline` has one group of calls, with the answers of the model between them, under
  the same conditions as on the page [Timeline](#timeline).

**Clear** on the page deletes all stored calls, as does `DELETE /api/mcp/calls`. The servers stay.

## What is kept

**Secrets in calls are hidden before they are stored.** In their place stands `***`.

| What | Hidden? |
|------|---------|
| `Authorization`, cookies, fields such as `token`, `password`, `secret`, `api_key` | Yes |
| Keys inside plain text | Only with a known beginning, such as `sk-` or `ghp_` |
| A key in the address of a server you add yourself, such as `?api_key=…` | **No.** The pages and the API show `***`, but the database has the whole address: Buggregator needs it to reach the server |
| Names, addresses, mail in answers | No. Buggregator cannot recognize them |

So do not pass on the database file when a server has a key in its address. A key in a header is safer.

If the answers hold data of real people, keep only names, times and sizes. Set `MCP_DEBUG_CONTENT=names`, or `content: names`
for one server. For a program, set `MCP_TAP_CONTENT=names` or add `-content names` to `mcp-tap`: then the contents do not
leave the machine of the agent.

**For how long.** The newest 20,000 calls stay, up to 256 MB. The oldest go first. Of one request or answer up to 1 MB is
stored; the agent still gets all of it. [`retention.max_age`](/config/server#retention) deletes old calls, too.

**Who can use it.** A server at `/mcp/<name>` without a key of its own can be used by everybody who reaches Buggregator.
Keep the port [on your machine](/install#listen-only-on-this-machine), or give the MCP server a key.

## Settings

```yaml
# buggregator.yaml
mcp_debug:
  forward: any         # public: no local addresses; off: nothing is passed on
  content: keep        # names: only names, sizes and times
  slow_ms: 5000        # a longer call is slow
  max_calls: 20000     # 0 = no limit
  max_size_mb: 256     # 0 = no limit
  trace: true          # give calls a trace id when the agent sent none
  repeat: on           # off: nobody can call a tool from the page
  servers:
    - name: shop
      url: http://127.0.0.1:3000/mcp
    - name: crm
      url: https://crm.example.com/mcp
      project: sales   # the project for its calls
      content: names   # for this server only
```

`MCP_DEBUG_FORWARD`, `MCP_DEBUG_CONTENT` and `MCP_DEBUG_REPEAT` do the same as the keys `forward`, `content` and `repeat`.
Turn the whole debugger off with `mcp-debug: false` under `modules`.

## Limits

- **Old servers with the transport HTTP+SSE.** Give Buggregator the address of the stream, usually `/sse`. Calls of agents
  are recorded. Reading the list of tools with **Ask again** and calling a tool from the page do not work for them.
- **Programs** are started only by your agent, or by you with `buggregator mcp repeat`. The server never does it.
- **Servers with a sign-in through the browser** do not work through Buggregator.
- A server that the agent reaches directly is not seen.
- The name `mock` cannot be used for a server. Link-local addresses, such as `169.254.169.254`, are refused.
