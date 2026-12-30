---
llms_description: "Mocks of popular services (since server 2.24.0): import by id, no spec file needed; Buggregator downloads the OpenAPI spec the service publishes on GitHub and makes one mock rule per picked operation, in group openapi:<service name>, or openapi:<project>:<service name> with a project. Ids: stripe (11 usual operations), openai (6), paypal = orders (4), paypal-payments (5), twilio (4), sendgrid (1), resend (3), github (8), adyen = checkout (4), discord (4). Slack is not there: it publishes Swagger 2.0 only. REST: GET /api/mocks/services -> {data:[{id,name,description,url,operations}]}; POST /api/mocks/import/openapi/operations {service|url|spec} -> {title, group, base_path, operations:[{operation, method, path, name, summary, tags, deprecated, recommended}]}, stores nothing; POST /api/mocks/import/openapi {service|url|spec, operations, add, project, group, base_path}. operations: [\"POST /v1/refunds\"], names of path params do not matter; empty = the usual ones of a service, all of a spec or url; [\"*\"] = all; an unknown one = 422 errors.operations, nothing imported. add: true keeps the group's rules, edits included, and adds the missing operations; without it the group is replaced and edits are lost. MCP: mock_services_list, mock_openapi_operations (search, limit default 50, max 500), mock_import_openapi. YAML: operations in mocks_openapi (a file only, no service). Client base URL: http://host:8000/mock + base path of the service (openai /mock/v1, adyen /mock/v71, discord /mock/api/v10, others /mock). Answers: the spec's example, else random data of the right shape. PayPal SDKs call POST /v1/oauth2/token first, which no PayPal spec has: add that rule by hand. Limits: spec 20 MB as JSON, 10 MB as YAML, download 30 s, 500 stored rules per project. mocks_openapi_fetch: off turns services off (422 errors.service)."
---

# Mock Popular Services — Stripe, OpenAI, PayPal

Your app calls Stripe, OpenAI or PayPal, and you want to run it without keys, money or the internet. Press the name of
the service, and Buggregator answers in its place. You write no rules and look for no spec.

Example: press **Stripe**, and `POST /mock/v1/payment_intents` answers with a payment intent.

> Available since server v2.24.0.

It is the [OpenAPI import](/config/mock-server#import-an-openapi-spec) of the [mock server](/config/mock-server) with
the address of the spec already filled in. Buggregator downloads the spec that the service itself publishes, and makes
one rule for each method you want. The rules are ordinary mock rules: edit them, switch them off, delete them.

## Mock a service

### In the UI

1. Open **Mock server** and press the name of the service. Its usual methods answer at once.
2. Copy the address from **Point your app here** into your app.
3. Press **Send a test request** to see an answer right away.

The calls of your app are in the list of requests, like all [mock requests](/config/mock-server#the-mock-server-page).

### With the API

```bash
curl -X POST http://127.0.0.1:8000/api/mocks/import/openapi \
  -H 'Content-Type: application/json' -d '{"service": "stripe"}'
```

Then call the mock:

```bash
curl -X POST http://127.0.0.1:8000/mock/v1/payment_intents -d amount=2000 -d currency=usd
# {"id": "…", "object": "payment_intent", "amount": …, "status": "…", …}
```

### With an AI agent

With the [MCP server](/config/mcp) on, say this to Claude Code, Cursor or Codex:

> Look which outside APIs this app calls and mock them in Buggregator, only the methods we use. Point the app at the
> mocks, run it and show me the requests.

The agent uses the tools `mock_services_list`, `mock_openapi_operations` and `mock_import_openapi`.

## Services

| Service | `service` | Usual methods | Address for your app |
|---------|-----------|---------------|----------------------|
| Stripe | `stripe` | 11: customers, payment intents, checkout sessions, refunds, subscriptions | `http://127.0.0.1:8000/mock` |
| OpenAI | `openai` | 6: chat completions, responses, embeddings, models, images, moderations | `http://127.0.0.1:8000/mock/v1` |
| PayPal Orders | `paypal` | 4: create, read, authorize and capture an order | `http://127.0.0.1:8000/mock` |
| PayPal Payments | `paypal-payments` | 5: authorizations, captures, refunds | `http://127.0.0.1:8000/mock` |
| Twilio | `twilio` | 4: send and read messages and calls | `http://127.0.0.1:8000/mock` |
| SendGrid | `sendgrid` | 1: send a mail | `http://127.0.0.1:8000/mock` |
| Resend | `resend` | 3: send a mail or a batch, read a mail | `http://127.0.0.1:8000/mock` |
| GitHub | `github` | 8: user, repositories, issues, pull requests | `http://127.0.0.1:8000/mock` |
| Adyen Checkout | `adyen` | 4: payment methods, sessions, payments | `http://127.0.0.1:8000/mock/v71` |
| Discord | `discord` | 4: channel messages, webhooks | `http://127.0.0.1:8000/mock/api/v10` |

`GET /api/mocks/services` gives this list with every method and the address of each spec.

Your service is not here? Import its spec [by address, file or text](/config/mock-server#import-an-openapi-spec). It
must be OpenAPI 3. Slack, for example, publishes only Swagger 2.0, so it has to be converted first.

## Point your app at the mock

Change the base URL of the client. The key can be any text: the mock does not check it.

**Stripe, PHP:**

```php
$stripe = new \Stripe\StripeClient([
    'api_key'  => 'sk_test_123',
    'api_base' => 'http://127.0.0.1:8000/mock',
]);
```

**OpenAI**, SDKs that read this variable:

```bash
OPENAI_BASE_URL=http://127.0.0.1:8000/mock/v1
```

**GitHub, JavaScript:**

```js
const octokit = new Octokit({ baseUrl: 'http://127.0.0.1:8000/mock' })
```

> In Docker Compose, replace `127.0.0.1` with the Buggregator service name (e.g., `buggregator`).

**The client must accept a path in its address.** The Stripe library for Node.js takes only a host and a port, so it
cannot add `/mock`.

**PayPal's libraries ask for a token first**: `POST /v1/oauth2/token`. No PayPal spec describes that call, so add the
rule yourself. In the UI, press **Add a rule for it** after you mock PayPal. With the API:

```bash
curl -X POST http://127.0.0.1:8000/api/mocks -H 'Content-Type: application/json' \
  -d '{"name": "PayPal access token", "method": "POST", "path": "/v1/oauth2/token",
       "headers": {"Content-Type": "application/json"},
       "body": "{\"access_token\": \"test\", \"token_type\": \"Bearer\", \"expires_in\": 32400}"}'
```

## Choose the methods

One press takes the methods an integration usually calls. Add others, or take some off.

**In the UI**, press **Methods** at the group of the service (or the service's name again). Find a method, e.g.
`refund`, tick or untick it, and save. Rules you edited by hand stay as they are. Unticking a method deletes its rule.

**With the API**, first look at what the service has. This call stores nothing:

```bash
curl -s -X POST http://127.0.0.1:8000/api/mocks/import/openapi/operations \
  -H 'Content-Type: application/json' -d '{"service": "stripe"}' \
  | jq -r '.operations[].operation' | grep refund
```

Then add the ones you need:

```bash
curl -X POST http://127.0.0.1:8000/api/mocks/import/openapi \
  -H 'Content-Type: application/json' \
  -d '{"service": "stripe", "operations": ["GET /v1/refunds/{refund}"], "add": true}'
```

- **`operations`** — each one is a method and a path. The name inside `{ }` does not matter: `{id}` works for
  `{refund}`. Without `operations` you get the usual methods. `["*"]` takes all of them, but one import
  makes at most [500 rules](#limits).
- **`add`** — `true` keeps the rules you have, your edits included, and adds only the missing methods.
  **Without it, the import replaces the whole group, and your edits are lost.**
- A method the spec does not have is refused, and nothing is imported: `422` with `errors.operations`.

Both fields work with your own spec too (`url` or `spec` instead of `service`).

## What the answers look like

- **The spec has an example**: you get that example, the same every time. This is so for the usual methods of PayPal,
  GitHub, Twilio and Adyen, and for OpenAI's `POST /v1/responses`.
- **It has none**: you get data of the right shape with random values, new on every request. Stripe, Resend,
  Discord and the other methods of OpenAI are like this. Create a Stripe payment for 2000, and the answer has another `amount` and a random
  `status`, e.g. `processing` or `canceled`.
- **It has no body**: SendGrid's `POST /v3/mail/send` answers `202` with an empty body.

Need a certain answer, e.g. a paid order or a declined card? Edit the rule: write the value you need into the body, or
set a [seed](/config/mock-templates) to get the same data every time. For several answers on one path, use
[conditions](/config/mock-server#request-conditions).

The mock keeps nothing between calls. After you create a customer, reading it back does not give the data you sent.

## In `buggregator.yaml`

The config file takes a spec from a file, not a service by name. Download the spec once, keep it next to the config, and
pick the methods with `operations`. It suits CI: a start needs no internet.

```yaml
mocks_openapi:
  - file: ./stripe.json
    group: stripe
    operations:              # optional; without it, every method, at most 500
      - POST /v1/customers
      - POST /v1/payment_intents
```

## Without internet access

Buggregator downloads the spec each time you import a service, from `raw.githubusercontent.com`. The rules it made need
no internet.

If the server cannot reach that address, or downloads are off (`mocks_openapi_fetch: off`, see
[Server configuration](/config/server#mock-server)), download the spec on another machine. `GET /api/mocks/services`
gives its address.

**In the UI**, press **Load the file** under the error. If there is only **Try again**, use **Your own API** → **File**, and
enter the group under **Project, group and base path**, e.g. `openapi:Stripe`.

**With the API**, send the text of the file in `spec`. Name the methods too: without `operations`, a spec gives every
method it has, and Stripe's fills the whole project. With the group `openapi:Stripe`, the UI knows the rules as Stripe's.

```bash
jq -n --rawfile spec openapi.spec3.json '{
    spec: $spec,
    group: "openapi:Stripe",
    operations: ["POST /v1/customers", "POST /v1/payment_intents"]
  }' \
  | curl -X POST http://127.0.0.1:8000/api/mocks/import/openapi \
      -H 'Content-Type: application/json' --data-binary @-
```

## Limits

| What | Limit |
|------|-------|
| Spec | 20 MB as JSON, 10 MB as YAML |
| Download | 30 seconds |
| Stored rules | 500 per project, all groups together |

An import that does not fit next to the rules you have is refused as a whole, and nothing changes. GitHub has over a
thousand methods: pick the ones you call.
