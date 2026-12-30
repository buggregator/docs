---
llms_description: "Plugin text telegram.lua (Lua, server 2.24.0+): updates of a Telegram bot (webhook) as cards, and an answer to the user with sendMessage in the reply. Data: Update with message.chat.id at POST /telegram/<bot>. Has the plugin in full, a sample, setWebhook, limits. The sample follows the Bot API format; no live Telegram was connected."
---

# Telegram Bot

**Task:** you write a Telegram bot and want to see what Telegram sends, and to answer the user before your bot is ready.

## The data

Telegram sends an update, `POST` with JSON:

```json
{
  "update_id": 736510042,
  "message": {
    "message_id": 12,
    "from": {"id": 5021, "is_bot": false, "first_name": "Anna", "username": "anna"},
    "chat": {"id": 5021, "type": "private", "first_name": "Anna"},
    "date": 1798600000,
    "text": "Where is my order 1042?"
  }
}
```

This sample follows the format in the documentation of the Bot API. It was not sent by a live Telegram.

## The plugin

[Save it](/plugins/#save) as `telegram`:

```lua
-- telegram.lua: messages to a Telegram bot, with an answer to the user
local function cut(s, limit) -- never in the middle of a letter
  return (utf8.len(s) or 0) > limit and string.sub(s, 1, utf8.offset(s, limit + 1) - 1) .. "…" or s
end

return {
  api = 1,
  takes = { method = "POST", path = "/telegram/{bot}", body = { update_id = true, ["message.chat.id"] = true } },
  parse = function(req)
    local message = req.body.message
    local from, text = message.from or {}, message.text or "(no text)"
    return {
      title = cut((from.first_name or "?") .. ": " .. text, 250),
      labels = { { text = "telegram", color = "blue" }, message.chat.type },
      blocks = {
        { type = "text", text = text },
        { type = "keyvalue", items = {
          { "Chat", message.chat.id }, { "User", from.username }, { "Update", req.body.update_id },
        } },
      },
      -- Telegram runs the method that the answer names.
      reply = { body = json.encode({ method = "sendMessage", chat_id = message.chat.id, text = "Got it: " .. cut(text, 1000) }) },
    }
  end,
}
```

## Send

Put the sample into `update.json` and send it:

```bash
curl http://127.0.0.1:8000/telegram/shop --json @update.json
```

The answer is what Telegram would run:

```json
{"chat_id": 5021, "method": "sendMessage", "text": "Got it: Where is my order 1042?"}
```

For a real bot Telegram needs an address on the internet with HTTPS, so you need a tunnel to your computer. Then:

```bash
curl "https://api.telegram.org/bot<token>/setWebhook" --data-urlencode "url=https://<your tunnel>/telegram/shop"
```

Whoever knows the address of the tunnel can also open Buggregator. Close it when you are done. When you go back to your bot, set its
own address again.

## The card

Who wrote and what, the kind of chat, the ids of the chat and of the update.

<img src="/images/plugins/telegram.webp" alt="A card of a message to a Telegram bot" width="692" height="237" loading="lazy">

## Limits

- The plugin takes messages only. Pressed buttons (`callback_query`), edits and the rest stay
  [HTTP dumps](/config/http-dumps).
- It remembers nothing, so it cannot hold a conversation.
- It does not check the secret token of the webhook.

## Change it

- **Pressed buttons.** Make a second plugin with `body = { update_id = true, ["callback_query.id"] = true }`.
- **No answer to the user.** Delete the line with `reply`.
