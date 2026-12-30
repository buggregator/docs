---
llms_description: "Plugin text payment.lua (Lua, server 2.24.0+): stand in for an outside API and compute the answer from the request; example: a payment whose amount ends in 13 is declined with 402. For fixed answers use the mock server (/config/mock-server) instead."
---

# Computed Answer in Place of an API

**Task:** you write the payment page and want to see how your app takes a declined card, without the real bank.

::: tip First look at the mock server
The [mock server](/config/mock-server) answers in place of an API too, with rules and without code. Take a plugin when you want to
compute the answer in Lua and see it on a card.
:::

## The data

Your app sends a charge, `POST /fake-pay/charges`. The amount is in cents:

```json
{"amount": 1013, "currency": "EUR", "order": 1042}
```

## The plugin

[Save it](/plugins/#save) as `payment`. An amount that ends in `13` is declined, any other is paid:

```lua
-- payment.lua: stands in for a payment service, the amount decides the answer
return {
  api = 1,
  takes = { method = "POST", path = "/fake-pay/charges", body = { amount = true } },
  parse = function(req)
    local amount = tonumber(req.body.amount)
    if not amount then error("amount must be a number, in cents") end

    local declined = amount % 100 == 13
    local answer = declined and { status = "declined", reason = "insufficient_funds" }
      or { status = "paid", id = "ch_" .. string.format("%.0f", amount) }
    return {
      title = string.format("Charge %.2f: %s", amount / 100, answer.status),
      labels = { { text = answer.status, color = declined and "red" or "green" }, "stand-in" },
      blocks = {
        { type = "code", title = "Asked", language = "json", code = json.encode(req.body) },
        { type = "code", title = "Answered", language = "json", code = json.encode(answer) },
      },
      reply = { status = declined and 402 or 201, body = json.encode(answer) },
    }
  end,
}
```

## Send

Point your app at `http://127.0.0.1:8000/fake-pay` in place of the payment service. By hand:

```bash
curl -i http://127.0.0.1:8000/fake-pay/charges --json '{"amount": 1013, "currency": "EUR", "order": 1042}'
```

The status is `402`, the body is `{"reason": "insufficient_funds", "status": "declined"}`.

## The card

What your app asked and what it got.

<img src="/images/plugins/computed-answer.webp" alt="A card of a declined charge with the question and the answer" width="692" height="435" loading="lazy">

## Limits

- The format is made up for this example. It is not the API of a real payment service.
- `POST` and `PUT` only, with a JSON or XML body. A `GET` does not reach plugins: use the [mock server](/config/mock-server).
- The plugin remembers nothing: it cannot tell later whether a charge was paid.
- If the plugin fails, your app gets `200` and `{"status":true}`.

## Change it

- **Another case.** Add your own condition before `reply`, for example a status `500` for an amount of `666`.
- **The format of your service.** Copy the field names from its documentation into `answer`.
