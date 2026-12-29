---
llms_description: "Lua plugins with a TCP port of their own, since server 2.24.0: the plugin file has listen (takes may stand beside it for HTTP requests, match not), the server opens the port, cuts the stream into messages, runs parse(msg) and sends the reply. return { api = 1, listen = { port = 4010, message = \"line\" }, parse = function(msg) return { title = msg.bytes, reply = \"OK\\n\" } end }. listen.message: \"line\" | \"close\" (all until the client closes its sending side) | { length = 1|2|4|8, skip = 0, add = 0, little = false } | function(bytes) → length of the first message or nil (not known yet). msg: bytes, port, remote, project (default), number, state. parse returns the card (title, labels, blocks as in /config/plugins) plus reply (text of any bytes), state (kept for the next message of this connection, 64 KB, false clears), close = true, card = false; nil = no card, no reply. Binary data: string.unpack, string.pack, string.byte. Try without saving or opening a port: plugin_try / POST /api/plugins/try with source|name and one of text, hex, bytes (base64), event; answer messages[] with card, reply, error, plus rest; 20 messages, 1 MB. State: GET /api/plugins → container, plugins[].listen {port, open, reason plugin|server|taken|denied|other, by, connections, refused}. A failed message is stored as a plugin event «could not read a message» with payload.error and request.bytes (base64). Docker: publish the port at docker run (-p 127.0.0.1:4010:4010), not possible on a running container. Port listens on the interface of HTTP_ADDR; no login, also with SSO. TCP only: no UDP, no TLS, the server never speaks first. Caps: 1 MB a message or reply, 500 ms, 64 connections, idle 10 min, 30 s inside a message. Ready plugins inside the server (Turn on on the page Plugins, or POST /api/plugins {example}): syslog (5140), redis (6390), redis-answers (6391), smpp (2775), reports (4010, tests and linters: /config/test-reports)."
---

# Plugins with their own port

A [plugin](/config/plugins) can listen on a TCP port of its own. Use it for programs that do not send HTTP: a device, a log, a
protocol of your own. Each message becomes a card, and the plugin can answer the sender.

Example: a thermometer sends the line `kitchen 21.5`. You see the card «kitchen: 21.5 °C», and the thermometer gets `OK`.

Available since server `2.24.0`.

## Let an AI agent write it

[Connect your agent](/config/mcp) once, then tell it the port and what the sender sends:

> Write a Buggregator plugin that listens on port 4010. A thermometer sends lines like `kitchen 21.5`. Show the room and the
> temperature on a card and answer `OK`. Try it with `plugin_try` before you save it.

The agent tries the plugin on sample bytes. Nothing is stored and no port is opened until it saves the plugin.

Buggregator runs in Docker? [Publish the port](#docker) too.

## Write one by hand

Save this as `thermometer.lua` in the [plugins folder](/config/plugins#where-plugins-are-kept):

```lua
return {
  api = 1,

  -- Which port, and where does a message end?
  listen = { port = 4010, message = "line" },

  -- What to show, and what to answer?
  parse = function(msg)
    local room, degrees = string.match(msg.bytes, "^(%S+) (%S+)$")
    if not room then error("expected a room and a number") end

    return {
      title = room .. ": " .. degrees .. " °C",
      labels = { { text = "thermometer", color = "blue" } },
      reply = "OK\n",
    }
  end,
}
```

The port opens within a few seconds, without a restart. Send a line:

```bash
printf 'kitchen 21.5\n' | nc localhost 4010
```

It prints `OK`, and the card is in the feed. Some versions of `nc` then wait for more: press **Ctrl+C**.

### Ready examples

These are inside the server. Turn one on [on the page **Plugins**](/config/plugins#ready-plugins).

| Name | Port | What it does | Try it |
|------|------|--------------|--------|
| `syslog` | `5140` | shows syslog messages (RFC 5424), one a line | `logger --server localhost --port 5140 --tcp --tag shop --priority user.err 'payment failed'` |
| `redis` | `6390` | a tiny Redis: shows each command, answers `PING`, `SET`, `GET` and `DEL` | `redis-cli -p 6390` |
| `redis-answers` | `6391` | stands in for Redis with answers you write into the file; a command it does not know gets an error | `redis-cli -p 6391 GET product:7:name` |
| `smpp` | `2775` | stands in for an SMS provider's gateway (SMPP 3.4): each SMS is a card, nothing is sent | point your app's SMPP client at the port |
| `reports` | `4010` | [runs of tests and linters](/config/test-reports) | `vendor/bin/phpunit --log-junit socket://localhost:4010` |

**`redis-answers` is not a Redis.** It answers `GET`, `MGET`, `HGET`, `HGETALL` and `EXISTS` from the list in its file. `SET`,
`SETEX`, `DEL` and `EXPIRE` get an answer and change nothing. `INCR`, `MULTI`, `EVAL`, `BLPOP`, `SCAN` and `PUBLISH` get an
error, so Laravel queues and `Cache::add` do not work with it. For these run a real Redis.

**`smpp`** takes any login and shows the text of each SMS. You can list numbers it refuses. It sends no delivery receipts and no
incoming SMS, and a long SMS is a card for each part.

## Docker

The port must be published when the container starts. Docker cannot add a port to a running container, so a new plugin port
needs a new container.

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:4010:4010 \
  -v ./plugins:/plugins -e PLUGINS_DIR=/plugins \
  ghcr.io/buggregator/server:latest
```

In Compose, add `127.0.0.1:4010:4010` to `ports` and run `docker compose up -d`.

The volume keeps your plugins when the container is replaced. Containers on the same Docker network need no published port: they
reach the plugin at the service name, for example `buggregator:4010`.

Buggregator cannot see whether a port is published. The plugin says «open», and nobody can connect from outside? Check this
first.

## `listen`: the port and the messages

A plugin with `listen` cannot have `match`. It can have [`takes`](/config/plugins#takes-which-requests) too: then it reads HTTP
requests as well, and `parse` gets either a request or a message. Only a message has `bytes`:

```lua
parse = function(input)
  if input.bytes then return { title = "from the port" } end
  return { title = "over HTTP" }
end,
```

| Key | Meaning |
|-----|---------|
| `port` | a number from 1 to 65535. One port per plugin |
| `message` | how to find the end of a message |

Both are required. TCP is a stream of bytes without borders, so you have to say where one message ends:

| `message` | A message is | `msg.bytes` holds |
|-----------|--------------|-------------------|
| `"line"` | one line | the line without its end (`\n` or `\r\n`) |
| `"close"` | everything until the client closes its sending side | everything |
| `{ length = 4 }` | a number that says how many bytes follow, then these bytes | all of it, the number too |
| `function(bytes)` | what your function says | all of it |

### Messages with a length

`length` is the size of the number itself: 1, 2, 4 or 8 bytes. Three more keys, all optional:

| Key | Default | Meaning |
|-----|---------|---------|
| `skip` | `0` | bytes before the number |
| `add` | `0` | added to the number. Use `-4` when a 4-byte number also counts itself |
| `little` | `false` | `true`: the low byte comes first |

### A function of your own

The function gets the bytes that have arrived. It returns how many of them the first message has, or `nil` when it cannot tell yet.

Example: PostgreSQL. The first messages of a client have no type byte, the later ones do.

```lua
message = function(b)
  if #b < 5 then return nil end
  if b:byte(1) == 0 then return (string.unpack(">I4", b)) end
  return 1 + string.unpack(">I4", b, 2)
end,
```

## `parse`: the card and the reply

`parse` gets `msg`:

| Field | Meaning |
|-------|---------|
| `msg.bytes` | the message, text or binary |
| `msg.number` | `1` for the first message of the connection |
| `msg.state` | what the plugin kept from the messages before |
| `msg.remote` | the sender's address, `"172.17.0.1:53122"` |
| `msg.port` | the plugin's port |
| `msg.project` | always `"default"` |

It returns [a card](/config/plugins#the-card), with these fields if you need them:

| Field | Meaning |
|-------|---------|
| `reply` | text or binary to send back. Without it nothing is sent |
| `state` | kept for the next message of this connection: text, a number, `true` or a table of them, at most 64 KB. `false` clears it |
| `close = true` | close the connection after the reply |
| `card = false` | no card for this message, for example for a ping |

`return nil` means no card and no reply.

A plugin cannot keep anything in a variable between messages: use `state`. It lives as long as the connection.

### Binary data

Lua's `string.unpack` reads binary data and `string.pack` writes it. This plugin reads messages with a 2-byte length in front,
counts them, and makes no card for a `ping`:

```lua
return {
  api = 1,
  listen = { port = 4011, message = { length = 2 } },
  parse = function(msg)
    local text = string.unpack(">s2", msg.bytes)
    local count = (msg.state or 0) + 1
    return {
      title = text,
      labels = { "message " .. count },
      reply = string.pack(">s2", "got " .. text),
      state = count,
      card = text ~= "ping",
      close = text == "bye",
    }
  end,
}
```

## Try it before you save it

A try-out does what the port would do with your bytes. It stores nothing and opens no port. Agents use `plugin_try`, scripts
use the API (with [jq](https://jqlang.org/)):

```bash
jq -n --rawfile source thermometer.lua '{source: $source, text: "kitchen 21.5\nhello\n"}' \
  | curl -X POST http://localhost:8000/api/plugins/try -H 'Content-Type: application/json' -d @-
```

Give `source`, or the `name` of a saved plugin, and one of these:

| Field | What the client sends |
|-------|-----------------------|
| `text` | text. When lines must end with `\r\n`, as in Redis, use `hex`: an agent easily sends only `\n`, and the message is not read |
| `hex` | bytes as hex digits, spaces are fine: `"00 04 70 69 6e 67"` |
| `bytes` | bytes in base64 |
| `event` | the id of a stored message of a port: it is sent again, a failed one too |

The bytes count as one connection, so `state` goes from one message to the next. A stored message runs as the first of its
connection, without the `state` it had. The answer, shortened:

```json
{
  "taken": true,
  "error": "",
  "messages": [
    {"bytes": "a2l0Y2hlbiAyMS41", "card": {"title": "kitchen: 21.5 °C"}, "reply": "T0sK", "error": ""},
    {"bytes": "aGVsbG8=", "card": null, "error": "plugin.lua:10: expected a room and a number"}
  ]
}
```

- `bytes` and `reply` are base64. `plugin_try` gives readable `bytes_text` and `reply_text` instead.
- `error` at the top: the file does not load, or the bytes cannot be cut into messages.
- `rest`: bytes that are left after the last message.

One try-out takes at most 1 MB and runs the first 20 messages.

## When something fails

**The plugin fails on a message.** The message is stored as an event «could not read a message», with the error and the
bytes. The sender gets no reply, and the connection stays open. Fix the plugin and [try it](#try-it-before-you-save-it) on
this very event. The try-out does not have the `state` of that connection.

**The end of a message cannot be found**, for example your function fails or the message is over 1 MB. It is stored in the
same way (over 1 MB: only the first 4 KB, and a try-out gets only these), and the connection is closed.

**The plugin hangs or crashes.** It is [paused](/config/plugins#when-a-plugin-fails) like any other plugin. The port stays open,
and what arrives meanwhile is stored as failed.

**The port does not open.** The plugin is in the state `error`, the server and the other plugins go on. The page **Plugins**
and `plugins_list` say why:

| `listen.reason` | Why | What to do |
|-----------------|-----|------------|
| `plugin` | another plugin has this port; `by` is its name | change one of the two |
| `server` | Buggregator itself uses it; `by` says for what, for example `http` | take another port |
| `taken` | another program uses it | stop the program or take another port |
| `denied` | the system does not allow it, often a port below 1024 | take a higher port |
| `other` | something else; `error` has the words of the system | |

A port that another program holds is tried again every 5 seconds.

::: warning Changing a plugin closes its connections
This also happens when you turn it off. Messages that have arrived but still wait for the plugin are then gone, without an event.
:::

## Who can connect

The port listens where the [main port](/config/server) does. With `HTTP_ADDR=127.0.0.1:8000` only programs on this computer can
connect. With the default `:8000` it is open to your network.

There is no login on it, also with [SSO](/config/sso) on. [Who can change plugins](/config/plugins#who-can-change-plugins) can
also open a port.

## Limits

| What | Limit |
|------|-------|
| Protocol | TCP without TLS. No UDP |
| Who speaks first | the client. SMTP, MySQL or FTP, where the server greets first, do not work |
| Message, reply | 1 MB each |
| Time for one message | 500 ms |
| Connections to one plugin | 64. One more is closed at once and counted in `listen.refused` |
| Wait for a busy plugin | 10 seconds, then the message is stored as failed |
| Silence between messages | 10 minutes, then the connection is closed |
| Silence inside a message | 30 seconds, then what has arrived is stored as failed |

The limits of a [card](/config/plugins#limits) hold too.

## API

`GET /api/plugins` has `container` (`true`: the port must be published too) and, for each plugin with a port, `listen`:

```json
"listen": {"port": 4010, "open": false, "reason": "plugin", "by": "syslog", "connections": 0, "refused": 0}
```

A message is an event of type `plugin`, as every card. In its `payload.request`, `method` is `TCP`, `uri` is the port (`:4010`),
`host` is the sender, `body` is readable text and `bytes` is the exact message in base64. A failed message also has
`payload.error`.
