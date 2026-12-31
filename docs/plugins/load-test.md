---
llms_description: "k6 load test as a card: k6 sends its own summary from handleSummary to POST /k6/<name>: requests, speed, median, p95, failed, checks, thresholds kept or crossed. Ready plugin k6 inside the server since 2.25.0: POST /api/plugins {\"example\":\"k6\"}; with 2.24 save its text from github.com/buggregator/server examples/plugins/k6.lua. Each run adds p95, failed_requests, requests, limits_crossed to the history on the page Checks (/checks). Has a k6 script in full, limits."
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

## Turn it on

The plugin `k6` is inside the server since `2.25.0`. Press **Turn on** on the page **Plugins**, or run:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "k6"}'
```

With server `2.24`, [save](/plugins/#save) [its text](https://raw.githubusercontent.com/buggregator/server/master/examples/plugins/k6.lua) as `k6`.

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

A green or a red label, the number of requests, how fast the answers came, the checks, and each limit: kept or crossed, the crossed ones first.

<img src="/images/plugins/load-test.webp" alt="A card of a k6 run with one crossed limit" width="692" height="502" loading="lazy">

Each run also joins the [history](/config/test-reports#history-of-runs) on the page **Checks**, as `shop: k6`: p95 in milliseconds, failed requests, all requests and
crossed limits. So you see whether your last change made the app slower. A run is red when it crossed a limit.

## Limits

- Do not send every request of the load test to Buggregator, only the summary.

## Change it

Once on, it is [a file of yours](/config/plugins#where-plugins-are-kept).

- **Your own metrics.** `metrics.checkout_time.values.avg` is the average of a k6 `Trend` with the name `checkout_time`.
- **Another tool.** If it can write JSON, keep the card and change the names of the fields.
