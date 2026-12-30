---
llms_description: "Plugin text tracker.lua (Lua, server 2.24.0+) with a TCP port of its own: read the binary messages of a device (GPS tracker, terminal, sensor) with string.unpack, show them as cards and answer the device. The protocol is made up as an example: 2-byte length, device, battery, latitude, longitude. Has a sample in hex, how to try it without a port, Docker port, limits (no UDP, no TLS)."
---

# Protocol of a Device

**Task:** you write the server for trackers, terminals or sensors. They talk in bytes, and in a terminal you cannot read them.

The plugin opens a TCP port, turns each message into a card and answers the device.

## The data

The protocol here is made up as an example. A message is 15 bytes:

| Bytes | Meaning | In the sample |
|-------|---------|---------------|
| 2 | how many bytes follow | `00 0d` = 13 |
| 4 | number of the device | `00 00 10 e1` = 4321 |
| 1 | battery, percent | `57` = 87 |
| 4 | latitude, multiplied by 100,000 | `00 50 28 78` = 52.53240 |
| 4 | longitude, multiplied by 100,000 | `00 14 78 b4` = 13.41620 |

## The plugin

[Save it](/plugins/#save) as `tracker`:

```lua
-- tracker.lua: a GPS tracker that sends bytes over TCP
return {
  api = 1,
  listen = { port = 5055, message = { length = 2 } }, -- the first 2 bytes say how many follow
  parse = function(msg)
    local _, device, battery, lat, lon = string.unpack(">I2 I4 I1 i4 i4", msg.bytes)
    lat, lon = lat / 100000, lon / 100000
    return {
      title = string.format("Tracker %d: %.5f, %.5f", device, lat, lon),
      labels = { { text = "battery " .. battery .. " %", color = battery < 20 and "red" or "green" }, "message " .. msg.number },
      blocks = { { type = "keyvalue", items = { { "Device", device }, { "Latitude", lat }, { "Longitude", lon } } } },
      reply = "\1", -- one byte: received
    }
  end,
}
```

Buggregator in Docker? [Publish the port](/config/plugin-ports#docker) when you start the container: `-p 127.0.0.1:5055:5055`.

## Send

Try it first. This opens no port and stores nothing (with [jq](https://jqlang.org/)):

```bash
jq -n --rawfile source tracker.lua '{source: $source, hex: "00 0d 00 00 10 e1 57 00 50 28 78 00 14 78 b4"}' \
  | curl --json @- http://127.0.0.1:8000/api/plugins/try
```

After you save it, send the same bytes to the port:

```bash
printf '\x00\x0d\x00\x00\x10\xe1\x57\x00\x50\x28\x78\x00\x14\x78\xb4' | nc -w 2 127.0.0.1 5055 | xxd
```

The answer is one byte, `01`.

## The card

The device, where it is, and the battery: red below 20 %.

<img src="/images/plugins/device-protocol.webp" alt="A card of a GPS tracker with its place and battery" width="692" height="180" loading="lazy">

## Limits

- TCP only. No UDP and no TLS, and many devices use them.
- The device speaks first. The plugin can only answer.
- A message is at most 1 MB. A message that cannot be read becomes a card with the error and its bytes.

[All limits of a port](/config/plugin-ports#limits).

## Change it

Give your agent the description of the protocol and one message in hex: «Write a Buggregator plugin for this protocol, read
<https://docs.buggregator.dev/plugins/for-agents.md>». By hand:

1. **Where a message ends.** Set [`message`](/config/plugin-ports#listen-the-port-and-the-messages): a length, a line, or a function
   of your own.
2. **The fields.** In `string.unpack`, `I2` is a number of 2 bytes without a sign, `i4` one of 4 bytes with a sign, `>` means the high
   byte comes first, `<` the low one.
