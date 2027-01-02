---
description: "Put Buggregator between your apps and your MQTT broker: see messages, refusals, and why a connection broke."
llms_description: "MQTT (since 2.25.0, module mqtt): Buggregator stands between apps and YOUR broker, it is no broker itself. MQTT_UPSTREAM=mosquitto:1883 (or mqtt://host:port; default port 1883) opens port 1883 of Buggregator; the app changes only the address, its own login goes on to the broker. Without an upstream the port stays closed. MQTT_ADDR (default :1883, off = no port); yaml mqtt: addr, upstream, project, max_messages 1000 per topic, max_size_mb 128 together (0 = no limit). MQTT 3.1.1 and 5.0 over plain TCP; mqtts://, ws://, wss:// to the broker are refused, the port stays closed (log: mqtt.upstream cannot be used). Broker on the host from Docker: host.docker.internal:1883. Pages /mqtt (clients, subscriptions, refusals, why a connection broke, packets), /mqtt/topics (tree, difference, chart), /mqtt/connect. Feed: one card per client, type mqtt; messages are no events. API: GET /api/mqtt/status (listening, upstream.state, why_not: off|port_taken|bad_upstream), /api/mqtt/clients, /api/mqtt/topics, DELETE /api/mqtt/messages. MCP tools, read-only: mqtt_messages (start here when a message did not arrive), mqtt_connections, mqtt_topics. Login passwords are not stored; message contents ARE stored as sent."
---

# MQTT

A sensor publishes a message, and the other app never gets it. Was it sent? Did the broker refuse it? Was anybody
listening? Put Buggregator between your apps and your MQTT broker, and you see every message, every refusal and the
reason for every lost connection.

Example: an app publishes prices to `shop/admin/prices`, and nobody receives them. The page says: «This client may not
write to shop/admin/prices. Not authorized». The rights on the broker are wrong, the code is fine.

![A client whose messages the broker refused, with its connection, its subscriptions and the breaks](/images/mqtt-connections.webp)

Available since server `2.25.0`. Buggregator is not a broker: you need your own, for example Mosquitto or EMQX.

## Turn it on

Two steps:

1. Tell Buggregator where your broker is, with `MQTT_UPSTREAM`.
2. Give your app the address of Buggregator instead of the broker's. Nothing else changes in the app. Its login stays the
   one of the broker.

Without `MQTT_UPSTREAM` the port `1883` stays closed.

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
broker directly, and you would not see it. With a login, add `-u` and `-P`. Then open **MQTT** (`/mqtt`): the client `sensor` is in the list.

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
| The broker closed the connection and gave no reason | MQTT 3.1.1 has no way to say why | look into the log of the broker |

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
  upstream: mosquitto:1883  # or MQTT_UPSTREAM: your broker
  project: default          # the project for the clients
  max_messages: 1000        # of one topic
  max_size_mb: 128          # of all together; 0 = no limit
```

Turn MQTT off with `mqtt: false` under `modules`.

## The port does not open

`GET /api/mqtt/status` says why, in `why_not`:

| `why_not` | Why | What to do |
|-----------|-----|------------|
| `port_taken` | another program has the port, often your broker. The rest of Buggregator works | choose another port with `MQTT_ADDR` |
| `bad_upstream` | the address of the broker cannot be used. The log has the reason | see [Limits](#limits) |
| `upstream_is_buggregator` | `MQTT_UPSTREAM` names the port of Buggregator itself | name your broker there |
| `not_allowed` | the system does not let Buggregator open the port | choose another port with `MQTT_ADDR` |
| `off` | `MQTT_ADDR` is `off` | remove the setting |
| `null`, and `upstream` is `null` | no broker is set | set `MQTT_UPSTREAM` |

## Limits

- **The connection to the broker is not encrypted.** Addresses with `mqtts://`, `ws://` and `wss://` are refused: the port
  stays closed, and the log says `mqtts:// is not supported, only mqtt://`. Use `host:port` or `mqtt://host:port`.
- Apps connect over plain TCP as well, with MQTT 3.1.1 or 5.0. Use it in development only.
- A client that talks to the broker directly is not seen.
