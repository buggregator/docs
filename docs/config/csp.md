---
llms_description: "CSP and Reporting API reports, since server 2.13.0: event type csp. POST /csp or /csp/<project>; also any POST with Content-Type application/csp-report or application/reports+json not claimed by another module. Formats: report-uri (application/csp-report, one report) and Reporting API (application/reports+json, a list: csp-violation, deprecation, intervention…), one event per request. Project: /csp/<project>, csp:<project>@host userinfo (curl/scripts only; browsers drop userinfo), or the X-Buggregator-Project header alone; order path > userinfo > header; a new name creates the project. CORS preflight answered (204, *). Limits: body 1 MB; empty list or non-report JSON → 400. Off: modules.csp: false or leave csp out of CLIENT_SUPPORTED_EVENTS. report-to needs https on both sides (app and Buggregator: a TLS proxy in front, certificate trusted by the browser); over plain http, http://localhost included, Chrome drops the reports silently: use report-uri alone (with both in the policy Chrome ignores report-uri). Deprecation/intervention reports go only to the endpoint named default. API: GET /api/events?type=csp."
---

# CSP Reports

A Content Security Policy (CSP) tells the browser which scripts, styles and images a page may load. When the browser
blocks something, it can send a report. Buggregator catches these reports, so you see what your policy blocks while
you write it, before your users do.

It also catches other browser reports from the Reporting API, for example a warning that your page uses a deprecated
feature.

Available since server 2.13.0.

## Setup

Point the browser's reports at Buggregator. The address is `http://localhost:8000/csp/<project>`, where `<project>`
is a [project](/config/projects) key; leave out `/<project>` for the default project.

### report-uri (works everywhere)

Add `report-uri` to your policy. Start with `Report-Only`: the browser reports but blocks nothing.

```http
Content-Security-Policy-Report-Only: default-src 'self'; report-uri http://localhost:8000/csp/shop
```

### report-to (Reporting API)

The newer way. It works only over https, so put Buggregator behind a proxy with TLS first: see
[Reverse proxy](/guides/reverse-proxy). One header names the endpoints, the policy points at one of them:

```http
Reporting-Endpoints: buggregator="https://buggregator.localhost/csp/shop", default="https://buggregator.localhost/csp/shop"
Content-Security-Policy: default-src 'self'; report-to buggregator
```

- The endpoint named `default` also gets the deprecation and intervention reports. Browsers send those only there.
- Both your app and the Buggregator address must be https. On plain http, `http://localhost` included, Chrome drops
  the reports without an error. Use `report-uri` there, without `report-to`: when a policy has both, Chrome ignores
  `report-uri`.
- The browser must trust the certificate of the Buggregator address. With a self-signed one it does not trust, Chrome
  drops the reports too.

### Laravel

With [spatie/laravel-csp](https://github.com/spatie/laravel-csp), in `.env`:

```dotenv
CSP_REPORT_URI=http://localhost:8000/csp/shop
```

### Try it with curl

```bash
curl -X POST http://localhost:8000/csp/shop \
  -H 'Content-Type: application/csp-report' \
  -d '{"csp-report":{"document-uri":"https://shop.test/checkout","effective-directive":"script-src-elem","blocked-uri":"https://cdn.example.com/x.js","disposition":"enforce"}}'
# {"status":true}
```

## What you see

- **The feed** gets one card per request: the page, then one line per report (for example «script-src-elem
  blocked https://cdn.example.com/x.js»). Report-only violations get a badge.
- **The event page** says in one line what was blocked, for example «A script from cdn.example.com/x.js was blocked». Then
  come the page, the rule that blocked it, the blocked resource and the file with line and column. **The whole policy** and
  **The report as sent** open below.
- **CSP reports** in the menu lists only these events.

A Reporting API request can carry several reports, for example a violation and a deprecation. They become one event
with several reports.

## Projects

Browsers send reports with no headers of your own, so for them put the project in the path: `/csp/shop`. Leave
out `/<project>` for `default`.

From curl, a script or a proxy that passes reports on, you can also use:

- the address: `http://csp:shop@localhost:8000/`;
- the header `X-Buggregator-Project: shop`.

If several are set, the path wins, then the address, then the header. A new name creates the project with its
first report.

## Details

- Buggregator also catches a POST to any other path when its `Content-Type` is `application/csp-report` or
  `application/reports+json`, unless the request is meant for another module.
- Browsers may first send a CORS check (`OPTIONS`); Buggregator answers it.
- A report body may be at most 1 MB. An empty list or JSON that is not a report gets `400`.
- API: `GET /api/events?type=csp`.
- Turn it off with `modules.csp: false` in `buggregator.yaml`, or leave `csp` out of `CLIENT_SUPPORTED_EVENTS`.
