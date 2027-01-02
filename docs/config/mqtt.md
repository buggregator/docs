---
description: "An MQTT broker that shows every message, every refusal, and why a connection broke. Or put it in front of your own broker."
llms_description: "MQTT (since 2.25.0, module mqtt): Buggregator IS an MQTT broker, no other is needed: point the app at 127.0.0.1:1883 (Docker: publish -p 1883:1883; from a container host.docker.internal:1883). Port 1883 opens by default on all interfaces WITHOUT a login: MQTT_ADDR=127.0.0.1:1883 = this machine only, MQTT_ADDR=:1884 = another port, MQTT_ADDR=off = no port; MQTT_USERNAME + MQTT_PASSWORD = login of the built-in broker. Port taken: a WARN in the log, the rest of Buggregator runs. State of the built-in broker is in memory: retained messages, sessions and subscriptions are gone after a restart. To keep YOUR broker: MQTT_UPSTREAM=mosquitto:1883 (or mqtt://host:port; default port 1883), every packet is passed on, the app changes only the address, its own login goes on to the broker. yaml mqtt: addr, upstream, username, password, project, max_messages 1000 per topic, max_size_mb 128 together (0 = no limit). MQTT 3.1, 3.1.1 and 5.0 over plain TCP; mqtts://, ws://, wss:// to the broker are refused, the port stays closed (log: mqtt.upstream cannot be used). Broker on the host from Docker: host.docker.internal:1883. Pages /mqtt (clients, subscriptions, refusals, why a connection broke, packets), /mqtt/topics (tree, difference, chart), /mqtt/connect. Feed: one card per client, type mqtt; messages are no events. API: GET /api/mqtt/status (way: broker|proxy|none, listening, password, open_to_network, upstream.state, why_not: off|port_taken|bad_upstream), /api/mqtt/clients, /api/mqtt/topics, DELETE /api/mqtt/messages. MCP tools, read-only: mqtt_messages (start here when a message did not arrive), mqtt_connections, mqtt_topics. Login passwords are not stored; message contents ARE stored as sent."
---

# MQTT

A sensor publishes a message, and the other app never gets it. Was it sent? Did the broker refuse it? Was anybody
listening? Let your apps talk through Buggregator, and you see every message, every refusal and the reason for every lost
connection.

Example: an app publishes prices to `shop/admin/prices`, and nobody receives them. The page says: «This client may not
write to shop/admin/prices. Not authorized». The rights on the broker are wrong, the code is fine.

![A client whose messages the broker refused, with its connection, its subscriptions and the breaks](/images/mqtt-connections.webp)

Available since server `2.25.0`. Buggregator is an MQTT broker itself, so you need no other. You already have one, for
example Mosquitto or EMQX? Then [put Buggregator in front of it](#own-broker).

## Connect your app {#connect}

Start Buggregator and give your app the address `127.0.0.1:1883`. There is nothing to turn on.

In Docker, publish the port:

```bash
docker run --pull always \
  -p 127.0.0.1:8000:8000 \
  -p 127.0.0.1:1883:1883 \
  ghcr.io/buggregator/server:latest
```

| Where your app runs | Address of the broker |
|---------------------|-----------------------|
| on the same machine | `127.0.0.1:1883` |
| in the same Docker Compose network | `buggregator:1883`, the name of the service |
| in a container, Buggregator runs on the machine itself | `host.docker.internal:1883`. On Linux add `extra_hosts: ["host.docker.internal:host-gateway"]` to the app, and do not limit the port to `127.0.0.1` |

Try it. Listen in one terminal, send in another:

```bash
mosquitto_sub -h 127.0.0.1 -i worker -t 'greenhouse/#' -v
```

```bash
mosquitto_pub -h 127.0.0.1 -i sensor -t greenhouse/1/climate -m '{"temperature": 21.5}'
```

The first terminal prints the message. Open **MQTT** (`/mqtt`): the clients `worker` and `sensor` are in the list.

The broker knows MQTT 3.1, 3.1.1 and 5.0, QoS 0 to 2, retained messages, wills and sessions. Every app may send to every
topic and listen to every topic.

**After a restart it starts empty.** Retained messages, subscriptions, sessions and messages that wait for an app are gone.
Apps have to connect and subscribe again.

## The port is open {#port}

**Since server 2.25.0 port `1883` opens by itself, on all network interfaces, and asks for no login.** Whoever reaches your
machine can send messages and read those of your apps. In Docker that is so only when you publish the port. Change it with
variables:

| You want | Set |
|----------|-----|
| only this machine may connect | `MQTT_ADDR=127.0.0.1:1883`. In Docker publish `127.0.0.1:1883:1883` instead |
| a login | `MQTT_USERNAME=app` and `MQTT_PASSWORD=secret` |
| another port | `MQTT_ADDR=:1884` |
| no port | `MQTT_ADDR=off` |

An app with a wrong login, or with none, is refused, and the page shows it. The login is for the built-in broker only. In
front of your own broker, that broker checks the logins.

### The port is taken {#port-taken}

Another program may have port `1883` already, often Mosquitto. Buggregator starts all the same, without MQTT. The log says:

```
level=WARN msg="optional server is off: it could not start" name=mqtt addr=:1883 err="mqtt: listen tcp :1883: bind:
address already in use; this port is new since v2.25.0: set MQTT_ADDR to another one, like :1884, or MQTT_ADDR=off for none"
```

The page **MQTT** says it too. Your apps then talk to the other program, and Buggregator does not see them.

Docker is different: it does not start the container when the published port is taken. Publish another one, for example
`-p 127.0.0.1:1884:1883`.

## Keep your own broker {#own-broker}

Set `MQTT_UPSTREAM` to the address of your broker. Buggregator then is no broker: it stands between your apps and yours and
passes everything on.

1. Tell Buggregator where your broker is, with `MQTT_UPSTREAM`.
2. Give your app the address of Buggregator instead of the broker's. Nothing else changes in the app. Its login stays the
   one of the broker.

### With Docker Compose

```yaml
services:
  mosquitto:
    image: eclipse-mosquitto:2
    volumes:
      - ./mosquitto.conf:/mosquitto/config/mosquitto.conf

  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - 127.0.0.1:8000:8000
      - 127.0.0.1:1883:1883
    environment:
      MQTT_UPSTREAM: mosquitto:1883
```

`mosquitto.conf` for a start without logins:

```
listener 1883
allow_anonymous true
```

Apps in the same Compose network connect to `buggregator:1883`. Apps on your machine connect to `127.0.0.1:1883`.

**The broker runs on your machine, not in Docker?** Then it has port `1883` already. Publish another one for Buggregator, and
let your app connect to `127.0.0.1:1884`:

```yaml
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - 127.0.0.1:8000:8000
      - 127.0.0.1:1884:1883
    environment:
      MQTT_UPSTREAM: host.docker.internal:1883
    extra_hosts:
      - host.docker.internal:host-gateway   # needed on Linux
```

Inside the container, `127.0.0.1` is the container itself. So it cannot be the address of your broker.
On Linux the broker must also listen on an address that the container can reach, not on `127.0.0.1` only.

### With the binary

Your broker already has port `1883` on this machine, so give Buggregator another one:

```bash
MQTT_UPSTREAM=127.0.0.1:1883 MQTT_ADDR=127.0.0.1:1884 buggregator
```

Your app then connects to `127.0.0.1:1884`.

### Check it

Send a message through Buggregator:

```bash
mosquitto_pub -h 127.0.0.1 -p 1883 -i sensor -t greenhouse/1/climate -m '{"temperature": 21.5}'
```

If you gave Buggregator the port `1884`, write `-p 1884`. With `-p 1883` the message would go to the
broker directly, and you would not see it. With a login, add `-u` and `-P`. Then open **MQTT** (`/mqtt`): the client `sensor`
is in the list.

The page **MQTT → Connect** says whether your broker answers, and has code for PHP, Node.js and Python.

## Connections

The list shows every client. Clients with trouble come first. Open one to see:

- its login, version of MQTT and address;
- the topics it listens to, and whether the broker granted them;
- what the broker refused;
- why its connection broke;
- its whole talk with the broker. **Problems** shows only what went wrong.

### Why a connection broke {#breaks}

| What you see | What happened | What to do |
|--------------|---------------|------------|
| Not let in: bad user name or password | the broker did not accept the login | check the login in the app |
| Another connection came with the same client name | two apps use one client id. The broker closes the older connection | give each app its own client id |
| Reconnects all the time | three or more connections within a minute | usually the same client id in two apps |
| The broker could not be reached | Buggregator found no broker at `MQTT_UPSTREAM` | start the broker, or correct the address |
| Gone without a goodbye | the app ended or lost the network, and sent no `DISCONNECT` | look whether the app crashed |
| The broker closed the connection and gave no reason | MQTT 3.1.1 has no way to say why | look into the log of your broker. The built-in one does this when a packet is over 1 MB, see [Limits](#limits) |

Some tools never say goodbye. `mosquitto_pub` 2.1.4 is one: each run counts as a break, and nothing is wrong.

### «Accepted» can still mean «dropped» {#dropped}

With MQTT 3.1.1 a broker cannot say that it refuses a message. Many brokers answer «accepted» and drop it. With MQTT 5.0 the
broker can say no, and Buggregator shows it: `Not authorized, 0x87`. If a message gets lost and you do not know why, try
your app with MQTT 5.0 for a moment.

With QoS 0 a broker never answers at all.

## Topics

**MQTT → Topics** shows the topics as a tree, each with its last message.

![The topic of a greenhouse: what changed since the last message, and a chart of the temperature](/images/mqtt-topics.webp)

Open a topic to see:

- what changed since the message before;
- who sends to it;
- its earlier messages;
- a chart of the last 5 minutes, when the messages have numbers. For example `temperature` from
  `{"temperature": 21.2, "humidity": 61}`. Press **Chart** next to another field to see that one.

## In the feed

Each client has one card in the [feed](/config/feed-filters). The card changes as things happen: connected, refused,
link lost. Messages make no cards, so a sensor that sends every second does not fill your feed.

## Let your agent look {#agent}

If [Buggregator's MCP server](/config/mcp) is connected to your agent, ask in plain words:

> The message on `shop/orders/created` does not reach the worker. Look into Buggregator and tell me why.

It has three tools for this. All of them only read.

| Tool | What it answers |
|------|-----------------|
| `mqtt_messages` | Who sent a message, what the broker answered, and who got it. The place to start |
| `mqtt_connections` | The clients, their subscriptions, refusals and breaks |
| `mqtt_topics` | The topics, and how many connected clients listen to each |

## What is kept

- **Passwords of logins are not stored.**
- **Contents of messages are stored as they were sent,** also a field `password` inside them. The pages and the API
  show them. The three tools for agents hide such fields. Do not send real data of customers through a Buggregator that others can open.
- Of one message up to 256 KB is stored. Your apps still get all of it.
- 1,000 messages of each topic stay, and 128 MB of all together. The oldest go first.
- [`retention.max_age`](/config/server#retention) deletes old messages and connections, too.

**Clear** on the page deletes everything that is stored, as does `DELETE /api/mqtt/messages`. Connected clients stay connected.

## Settings

```yaml
# buggregator.yaml
mqtt:
  addr: ":1883"             # or MQTT_ADDR; "off": no port
  upstream: ""              # or MQTT_UPSTREAM: your broker, like mosquitto:1883; empty: Buggregator is the broker
  username: ""              # or MQTT_USERNAME: what apps must give to the built-in broker; empty: no login
  password: ""              # or MQTT_PASSWORD
  project: default          # the project for the clients
  max_messages: 1000        # of one topic
  max_size_mb: 128          # of all together; 0 = no limit
```

Turn MQTT off with `mqtt: false` under `modules`.

## The port does not open

`GET /api/mqtt/status` says why, in `why_not`:

| `why_not` | Why | What to do |
|-----------|-----|------------|
| `port_taken` | another program has the port, often your broker. The rest of Buggregator works | choose another port with `MQTT_ADDR`, see [The port is taken](#port-taken) |
| `bad_upstream` | the address of the broker cannot be used. The log has the reason | see [Limits](#limits) |
| `upstream_is_buggregator` | `MQTT_UPSTREAM` names the port of Buggregator itself | name your broker there |
| `not_allowed` | the system does not let Buggregator open the port | choose another port with `MQTT_ADDR` |
| `off` | `MQTT_ADDR` is `off` | remove the setting |

## Limits

- **The connection to your own broker is not encrypted.** Addresses with `mqtts://`, `ws://` and `wss://` are refused: the port
  stays closed, and the log says `mqtts:// is not supported, only mqtt://`. Use `host:port` or `mqtt://host:port`.
- Apps connect over plain TCP as well, with MQTT 3.1, 3.1.1 or 5.0. Use it in development only.
- A client that talks to your own broker directly is not seen.

The built-in broker keeps all it has in memory, so it has limits:

| What | Limit |
|------|-------|
| one packet | 1 MB. A bigger one ends the connection |
| retained messages | 10,000, and 64 MB together. One more is passed on, but not retained |
| a session of an app that is away | one day, 2,000 sessions. Then the app that is away the longest is forgotten |
| QoS 1 and 2 messages that wait for one app | 8 MB, and 64 MB for all apps. The app misses newer ones |
| connections at once | 1,000, also in front of your own broker. One more is refused |
| subscriptions of one app | 1,000. One more is refused |
| delayed wills | 256 KB for one app, 16 MB for all, one day at most |

A **will** is the message that the broker sends for an app that is gone. With MQTT 5.0 the app can ask the broker to wait
before sending it. If there is no room for such a will, it is sent at once and not lost. If an app asks for a delay of
more than a day, it is sent after a day. The delay also ends with the session: an app that asks for no
`Session Expiry Interval` gets its will sent at once.

An app that reads too slowly misses messages; the others do not wait for it. The log names an app that misses messages, for
example `mqtt: an app reads too slowly and misses messages`, and one whose retained message or will found no room. It
writes at most one such line in ten seconds.
