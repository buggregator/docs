---
llms_description: "k6 load test as a card: plugin text k6.lua (Lua, server 2.24.0+). k6 sends its own summary from handleSummary to POST /k6/<name>: requests, speed, median, p95, failed, thresholds kept or crossed. Has the plugin and a k6 script in full, limits."
---

# k6 Load Test

**Task:** [k6](https://k6.io/) sends many requests to your app. You want one answer: did the app keep the limits or not?

## The data

k6 calls the function `handleSummary` at the end and gives it the whole summary. Shortened:

```json
{
  "metrics": {
    "http_reqs": {"values": {"count": 300, "rate": 29.8}},
    "http_req_duration": {
      "values": {"med": 41.7, "max": 310.2, "p(95)": 120.4},
      "thresholds": {"p(95)<100": {"ok": false}}
    },
    "http_req_failed": {"values": {"rate": 0}}
  }
}
```

## The plugin

[Save it](/plugins/#save) as `k6`:

```lua
-- k6.lua: the summary of a k6 load test, sent from handleSummary
local function ms(v) return v and string.format("%.1f ms", v) end

return {
  api = 1,
  takes = { method = "POST", path = "/k6/{name}", body = { ["metrics.http_reqs.values.count"] = true } },
  parse = function(req)
    local metrics = req.body.metrics
    local rows, crossed = {}, 0
    for name, metric in pairs(metrics) do
      for rule, threshold in pairs(metric.thresholds or {}) do
        rows[#rows + 1] = { name, rule, threshold.ok and "kept" or "crossed" }
        if not threshold.ok then crossed = crossed + 1 end
      end
    end
    table.sort(rows, function(a, b) return a[1] .. a[2] < b[1] .. b[2] end)

    local times = metrics.http_req_duration and metrics.http_req_duration.values or {}
    local requests = metrics.http_reqs.values
    local failed = metrics.http_req_failed and metrics.http_req_failed.values.rate or 0
    local verdict = #rows == 0 and "no limits set" or crossed == 0 and "all limits kept" or crossed .. " of " .. #rows .. " limits crossed"
    return {
      title = "k6 " .. string.match(req.path, "[^/]+$") .. ": " .. verdict,
      labels = {
        { text = #rows == 0 and "no limits" or crossed == 0 and "passed" or "failed", color = #rows == 0 and "gray" or crossed == 0 and "green" or "red" },
        "load test",
      },
      blocks = {
        { type = "keyvalue", items = {
          { "Requests", string.format("%.0f", requests.count) },
          { "Per second", string.format("%.1f", requests.rate) },
          { "Median", ms(times.med) },
          { "95% faster than", ms(times["p(95)"]) },
          { "Slowest", ms(times.max) },
          { "Failed", string.format("%.1f %%", failed * 100) },
        } },
        { type = "table", title = "Limits", columns = { "Metric", "Limit", "Result" }, rows = rows },
      },
    }
  end,
}
```

## Send

Add `handleSummary` to your script. A whole script, `load.js`:

```js
import http from 'k6/http'

export const options = {
  vus: 3,
  duration: '10s',
  thresholds: {
    http_req_duration: ['p(95)<100'],
    http_req_failed: ['rate<0.01'],
  },
}

export default function () {
  http.get('http://127.0.0.1:8000/api/version') // put the address of your app here
}

export function handleSummary(data) {
  http.post('http://127.0.0.1:8000/k6/shop', JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  })
  return {}
}
```

```bash
k6 run load.js
```

With `return {}` k6 prints no summary of its own. To keep it in a file, return `{ 'summary.json': JSON.stringify(data) }`.

## The card

A green or a red label, the number of requests, how fast the answers came, and each limit: kept or crossed.

<img src="/images/plugins/load-test.webp" alt="A card of a k6 run with one crossed limit" width="692" height="376" loading="lazy">

## Limits

- Each run is a card of its own, runs are not compared.
- Do not send every request of the load test to Buggregator, only the summary.

## Change it

- **Your own metrics.** `metrics.checkout_time.values.avg` is the average of a k6 `Trend` with the name `checkout_time`.
- **Another tool.** If it can write JSON, keep the card and change the names of the fields.
