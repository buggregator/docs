---
llms_description: "LLM inspector: every call your app makes to OpenAI, Anthropic, Gemini or Ollama, with prompt, answer, tools, tokens and estimated cost; calls that continue each other are one chat (UI: LLM calls, /llm-calls, a chat at /llm-calls/chat/<id>). Since server 2.23.0, module genai, on by default (modules.genai: false = off; with CLIENT_SUPPORTED_EVENTS set, add genai). Way 1, HTTP proxy :8080: OpenAI Chat Completions and Responses + compatible servers, Anthropic Messages, Gemini generateContent/streamGenerateContent, Ollama /api/chat and /api/generate; HTTPS needs the proxy's CA trusted or the check off. Python: openai/anthropic DefaultHttpxClient(proxy=...); Node 22.21+ or 24.5+: NODE_USE_ENV_PROXY=1 + HTTP_PROXY/HTTPS_PROXY; NO_PROXY skips localhost. Way 2, spans with gen_ai.* attributes through the Sentry SDK or OTLP (needs the sentry module); messages only when the SDK records prompts (sentry-sdk 2 for Python: send_default_pii=True; 3 records them by default and fails with TypeError on that option); OTel log events not read; agent, workflow, tool spans skipped. Seen both ways = one row, matched by the answer's id, tokens, prompt, or the trace header of the request (sentry-trace, traceparent) with model and time; two rows only when none fits. OpenTelemetry for Python: opentelemetry-instrumentation-genai-openai (pre-release) + OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only (true records no content). Calls met by a proxy rule are recorded too (a made-up answer with tokens gets a price; reset/timeout = status_code 0 + error). GET /api/assert/no-errors?include=proxy_5xx fails on model calls through the proxy with a 5xx or no answer; not on 429, errors inside a 200 stream, span-only calls, proxy rules' own answers, replays. OpenAI chat streams report tokens only with stream_options.include_usage=true. cost_usd = USD estimate, null when model, provider, tier or tokens are unknown, also for proxied calls to compatible servers on other hosts and for cut answers; a span is priced by the provider it names; genai.prices in buggregator.yaml (model with *, provider, input, output, cache_read, cache_write per million tokens; first match wins). input_tokens includes cached + cache write, output_tokens includes reasoning. Chats, within one project, first rule that fits: same conversation id (gen_ai.conversation.id of a span, conversation of OpenAI Responses) > previous_response_id > history (messages begin with the messages + answer of an earlier call; system prompt, model, white space may differ) > shortened history (a kept message + answer with a tool call id of 8+ characters or 200+ characters, white space not counted); else a chat of its own; a shared trace does not link. Set the id: sentry_sdk.ai.set_conversation_id(id), Sentry.setConversationId(id), or the span attribute; nothing for the proxy alone. First question again = retry only within 2 min of its failure, same system prompt, no other trace, no retry answered yet. Limits: spans without prompts and id = one-call chats; only the first of n answers is followed; two chats with the same first question + answer begun over 10 min apart may both go on in the newer one. API: GET /api/genai/chats (filters of /calls; a chat matches by any of its calls, numbers cover all; matched_calls), /api/genai/chats/{id} (id of the chat or of any call; turns[] with parent_id and link first|next|retry|fork), /api/genai/chats/{id}/messages (offset, limit 50 max 200, around=<call id>; per call system, new_messages, output). GET/DELETE /api/genai/calls (project, provider, model, source, service, trace_id, conversation_id, chat_id, event_uuid, q, has_error, has_tool_calls, from, to, window, page, limit 50 max 500), GET /api/genai/calls/{id}, GET /api/genai/stats (by=chat: all calls of the matching chats; total.chats). MCP: genai_chats_list, genai_chat_get, genai_calls_list, genai_call_get, genai_stats. Provider keys masked in the HTTP dumps of these calls only, so a replay needs the key again in headers (else 422, nothing sent), or null to send without it; its dump is masked too and it is no inspector row; prompts and answers stored as sent. Not covered: embeddings, images, audio, realtime WebSocket, Bedrock, Vertex gRPC."
---

# LLM Inspector — Calls to Language Models

Your app talks to a language model, and the answer is odd, slow or expensive. You want to see what was really sent.
Buggregator keeps each call to OpenAI, Anthropic, Gemini or Ollama as one record:

- the system prompt, the messages and the answer;
- the tools the model could call, and the calls it made;
- tokens and an estimated cost;
- how long it took, and the time to the first token of a streamed answer;
- the error, if it failed.

Calls that continue each other are one [chat](#chats): you read the whole conversation once, with every call at its place.

Example: a support bot answers a question in three calls. You see all three in one chat, which one called `get_weather`, and
what they cost together.

The records stay in your Buggregator. It is on by default, since server v2.23.0. Read the calls on the **LLM calls** page,
through the [API](#api), or let your [AI assistant](#for-ai-assistants) read them.

## Two ways to send calls

| | [HTTP proxy](#way-1-the-http-proxy) | [Spans](#way-2-spans-from-sentry-or-opentelemetry) |
|---|---|---|
| Choose it when | you want to see any app's calls without an SDK | your app already sends traces |
| You change | the proxy address of the HTTP client | the SDK's settings |
| Prompts and answers | always | only when the SDK records them |
| Place in a trace | when the request has a trace header | yes |

You can use both. A call seen both ways becomes one record, matched by the id of the answer, the tokens, the prompt or
the trace. You usually see two only when none of these fits. Example: the call failed, the SDK does not record prompts, and the
request has no trace header (`sentry-trace` or `traceparent`).

## Way 1: the HTTP proxy

Send the app's calls through the [HTTP proxy](/config/http-proxy) on port `8080`. Try it with curl:

```bash
curl -k -x http://127.0.0.1:8080 https://api.openai.com/v1/chat/completions \
  -H "Authorization: Bearer $OPENAI_API_KEY" -H 'Content-Type: application/json' \
  -d '{"model": "gpt-4o-mini", "messages": [{"role": "user", "content": "Weather in Paris?"}]}'

# what Buggregator kept
curl 'http://127.0.0.1:8000/api/genai/calls?limit=1'
```

A call with a wrong key is kept too, with its error.

These APIs are recognized, streamed or not:

| API | Requests |
|-----|----------|
| OpenAI Chat Completions and compatible servers (Groq, Mistral, vLLM, LM Studio, …) | `POST …/chat/completions` |
| OpenAI Responses | `POST …/v1/responses` |
| Anthropic Messages | `POST …/v1/messages` |
| Gemini | `POST …:generateContent`, `…:streamGenerateContent` |
| Ollama | `POST /api/chat`, `/api/generate` |

### HTTPS

These providers use HTTPS, so your app must accept the proxy's certificate. Either [trust the proxy's
CA](/config/http-proxy#https-certificate) once, or turn the certificate check off, as in the examples here. Turn it off
only in development.

### Python

OpenAI and Anthropic take an HTTP client of your own:

```python
from openai import DefaultHttpxClient, OpenAI

client = OpenAI(
    http_client=DefaultHttpxClient(proxy='http://127.0.0.1:8080', verify=False),
)
```

```python
from anthropic import Anthropic, DefaultHttpxClient

client = Anthropic(
    http_client=DefaultHttpxClient(proxy='http://127.0.0.1:8080', verify=False),
)
```

### Node.js

Node.js 22.21+ or 24.5+. Set the proxy when you start the app; the code stays as it is:

```bash
NODE_USE_ENV_PROXY=1 \
HTTP_PROXY=http://127.0.0.1:8080 \
HTTPS_PROXY=http://127.0.0.1:8080 \
NODE_TLS_REJECT_UNAUTHORIZED=0 \
node app.js
```

### Other languages

Set the proxy in the HTTP client your SDK uses: see [Client setup](/config/http-proxy#client-setup) for PHP, Go and
others.

### A local model is missing

Many systems set `NO_PROXY=localhost,127.0.0.1`. Calls to these addresses then go around the proxy, for example to
Ollama on `http://127.0.0.1:11434`. Start the app with an empty `NO_PROXY`.

### Test a failing model

A [proxy rule](/config/http-proxy#proxy-rules-fake-answers-delays-broken-connections) can answer in place of the provider,
slow a call down or break it. Example: OpenAI says you sent too many requests, and you check that your app tries again:

```yaml
# buggregator.yaml
proxy_rules:
  - name: OpenAI rate limit
    host: api.openai.com
    path: /v1/chat/completions
    status: 429
    headers: { Content-Type: application/json }
    body: '{"error": {"message": "Rate limit reached", "type": "rate_limit_error"}}'
```

These calls are recorded like any other:

- **An answer from a rule** is read like the provider's. If it reports tokens, they get a price, although the provider was
  never called and bills nothing.
- **A call the rule drops or never answers** has `status_code` `0` and an `error`, such as `connection reset by a proxy rule`.

To find the rule that acted, open the call's HTTP dump: `event_uuid` is its id, and `proxy_rule` in it names the rule.

### Fail a test when a model call fails

`GET /api/assert/no-errors?include=proxy_5xx` answers `"ok": false` when a call through the proxy got a `5xx` or no answer.
Model calls count too. Take a cursor before the test, and check only what came after it:

```bash
CURSOR=$(curl -s http://127.0.0.1:8000/api/events/cursor | jq -r .cursor)

# … run the test …

curl --fail-with-body -G http://127.0.0.1:8000/api/assert/no-errors \
  --data-urlencode "since=$CURSOR" -d include=proxy_5xx -d fail_status=500
```

Without `since`, all stored calls are checked, old ones too. Without `fail_status`, the HTTP status is `200` even when there
are errors, and the command does not fail your CI job. `--fail-with-body` needs curl 7.76 or newer.

It does not count:

- a `4xx`, such as `429` for too many requests;
- an error the provider sends inside a stream that began with `200`;
- calls known only from spans;
- an answer or a failure made by a proxy rule: your test asked for it;
- a replay.

For all failed calls, ask the inspector: `GET /api/genai/calls?has_error=true`.

## Way 2: spans from Sentry or OpenTelemetry

AI integrations of the Sentry SDK and OpenTelemetry describe each model call as a span with `gen_ai.*` attributes. Send
the traces to Buggregator as usual: [Sentry](/config/sentry#configuration), [OpenTelemetry](/config/opentelemetry). The
calls are picked out of them. This needs the `sentry` module, which is on by default and takes both.

**Many SDKs leave out prompts and answers by default.** You then see the model, tokens and time, but no messages. For Sentry's
Python SDK, version 2:

```python
import sentry_sdk

sentry_sdk.init(
    dsn='http://sentry@127.0.0.1:8000/1',
    traces_sample_rate=1.0,
    send_default_pii=True,   # record prompts and answers
)
```

In version 3 of this SDK, leave out `send_default_pii`: the app stops with a `TypeError` on it. Version 3 records prompts and
answers by default.

### OpenTelemetry

Add an instrumentation of your model's SDK, turn on message content, and send the spans to Buggregator. For OpenAI in
Python, with packages that are pre-releases for now:

```bash
pip install --pre opentelemetry-distro opentelemetry-exporter-otlp-proto-http \
  opentelemetry-instrumentation-genai-openai
```

Then start the app with these variables. The code stays as it is:

```bash
OTEL_SERVICE_NAME=support-bot \
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:8000 \
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf \
OTEL_METRICS_EXPORTER=none \
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only \
opentelemetry-instrument python app.py
```

`span_only` puts prompts and answers on the span. With `true` this package records none. Other instrumentations may have
their own switch. Have the content put on the span: content sent as OpenTelemetry **log** events is not read.

### What counts as a call

Spans of agents, workflows and tools are not calls. They repeat the tokens of the calls inside them, so counting them
would double the cost.

### Try it without an SDK

```bash
NOW=$(date +%s)
curl -X POST http://127.0.0.1:8000/v1/traces -H 'Content-Type: application/json' -d '{
  "resourceSpans": [{
    "resource": {"attributes": [{"key": "service.name", "value": {"stringValue": "support-bot"}}]},
    "scopeSpans": [{"spans": [{
      "traceId": "5b8efff798038103d269b633813fc60c", "spanId": "eee19b7ec3c1b174",
      "name": "chat gpt-4o-mini", "kind": 3,
      "startTimeUnixNano": "'$NOW'000000000", "endTimeUnixNano": "'$NOW'800000000",
      "attributes": [
        {"key": "gen_ai.operation.name", "value": {"stringValue": "chat"}},
        {"key": "gen_ai.provider.name", "value": {"stringValue": "openai"}},
        {"key": "gen_ai.request.model", "value": {"stringValue": "gpt-4o-mini"}},
        {"key": "gen_ai.usage.input_tokens", "value": {"intValue": "1100"}},
        {"key": "gen_ai.usage.output_tokens", "value": {"intValue": "210"}}
      ]
    }]}]
  }]
}'

curl 'http://127.0.0.1:8000/api/genai/calls?service=support-bot'
```

The answer has `"cost_usd": 0.000291`.

## Chats

An app sends the whole history again with every call. Buggregator puts the calls that continue each other into one chat, so
you read each message once. An agent run is a chat too: the model asks for a tool, the app sends the result, and so on.

Open **LLM calls** in the menu. Each row is a chat: its first prompt and last answer, the number of calls, models, tokens, cost
and errors. Click it to read the whole conversation:

![A chat with a model: the conversation on the left, its calls on the right](/images/llm-chat.webp)

- **Every call stands at its place in the text**, with its tokens, cost and time. Click it for its settings, the tools it had,
  all the messages it sent, and links to its HTTP dump and trace.
- **A tool call and its result** are one block.
- **A retry** is the same request sent again, for example after a `429`. It is marked `retry of #3`, and the question is not
  shown twice.
- **A fork** is a second way on from the same answer. Example: the app asks for a text, then for a German version of it, and
  separately for a French one. You switch between the branches.

**Clear** at the top deletes all stored calls of the project. It asks first and cannot be undone; their HTTP dumps and traces
stay.

The tokens of a chat are the sum of its calls. The history counts again in each call, as the provider bills it.

### How calls find their chat

The first rule that fits decides. Only calls of one project are put together:

1. **A conversation id.** All calls with the same id are one chat. It is `gen_ai.conversation.id` of a span, or `conversation`
   of an OpenAI Responses call.
2. **`previous_response_id`** of an OpenAI Responses call: it continues the call that gave that answer.
3. **The history.** A call continues another one when its messages begin with that call's messages and answer. The system
   prompt, the model and white space may differ.

A call that fits nothing starts its own chat. A shared trace is not enough: one request of your app may hold several chats.

### Give a chat its id

Most apps need nothing: the history is enough. Set an id when your app shortens or rewrites the history, or when its spans
have no prompts. With the Sentry SDK, set it before the calls to the model, in each request of your app:

```python
from sentry_sdk.ai import set_conversation_id

set_conversation_id('order-1057')
```

```js
import * as Sentry from '@sentry/node'

Sentry.setConversationId('order-1057')
```

With OpenTelemetry, put the attribute `gen_ai.conversation.id` on the span of the model call.

The HTTP proxy alone has no setting for the id. If the same call also comes as a span, it gets the id of the span, unless it has a
`conversation` of its own.

### When a chat is split or mixed

Some calls stay apart although they belong together:

- spans without prompts and without a conversation id: each is a chat of one call;
- a history whose old messages were replaced by a summary. It is still linked when a recent message and its answer are kept
  as they were, and they have a tool call id of 8 or more characters, or at least 200 characters together, spaces not counted;
- the first answer failed or was cut off, and the app goes on with another text than the one Buggregator saw;
- the app asked for several first answers at once (`n` above 1) and goes on from another one than the first.

The first question sent again counts as a retry only within 2 minutes after it failed, with the same system prompt and not
from another trace. Otherwise it is a new chat, also when a retry has already got its answer.

Two chats can also be mixed up:

- They began with the same question and the same answer, more than 10 minutes apart, and both go on later. Both then go on in
  the newer chat, one of them as a fork. Different system prompts prevent this, and so does one trace for the whole chat.
- The history was shortened, and the provider numbers tool calls from the start in every chat instead of giving unique ids.

A conversation id prevents all of these.

## Tokens

Tokens are what the provider reports. `null` means it reported none.

- `input_tokens` already includes `cached_tokens` and `cache_write_tokens`.
- `output_tokens` already includes `reasoning_tokens`.

**Streams of OpenAI Chat Completions report no tokens unless you ask.** Without tokens there is no cost either. Ask for
them in the request:

```json
{"stream": true, "stream_options": {"include_usage": true}}
```

## Cost

`cost_usd` is an estimate: the tokens times the provider's public price, from a list built into Buggregator. Example:
1100 input tokens at $0.15 per million and 210 output tokens at $0.60 per million are $0.000291. Discounts, and tools
the provider bills on its own, are not in it. The provider's bill is what counts.

`cost_usd` is `null`, not `0`, when it is not known:

- the model or the provider is not in the list;
- the proxy saw a call to a server that speaks the OpenAI or Anthropic API on another host, such as vLLM or your own
  gateway;
- the call used a service tier with other prices;
- the answer has no tokens or was cut off.

A span is priced by the provider it names. Example: a span that says `openai` gets OpenAI's price, even when the call went
to your own gateway.

### Your own prices

Add prices to `buggregator.yaml`, in USD per million tokens. They go before the built-in list, and the first match wins. A
name with a date, such as `gpt-4o-2024-08-06`, is first looked up whole, then without the date:

```yaml
genai:
  prices:
    - model: my-model*              # * is any text
      provider: openai-compatible   # optional: only calls to this provider
      input: 0.5
      output: 1.5
      cache_read: 0.05              # default: input
      cache_write: 0.6              # default: input
```

`provider` is the value you see in the call: `openai`, `anthropic`, `gemini`, `azure`, `groq`, `ollama`. A server on a host
Buggregator does not know is `openai-compatible`, `anthropic-compatible`, `gemini-compatible` or `ollama-compatible`.

## API

With [SSO](/config/sso) on, these calls need a login.

| Request | What it does |
|---------|--------------|
| `GET /api/genai/chats` | chats, the last active first: how each began, its last answer, and the sums of all its calls |
| `GET /api/genai/chats/{id}` | one chat with its calls in `turns`, oldest first, without messages |
| `GET /api/genai/chats/{id}/messages` | its conversation: for each call only what is new in it |
| `GET /api/genai/calls` | calls, newest first, each with the start of its prompt and answer |
| `GET /api/genai/calls/{id}` | one call with its whole conversation |
| `GET /api/genai/stats` | totals, overall and by model: calls, errors, tokens, cost, median and 95th percentile (`p50`, `p95`) of the duration and of the time to the first token |
| `DELETE /api/genai/calls` | deletes the calls, with `project` only that project's. Their HTTP dumps and traces stay |

```bash
# failed calls of the last hour
curl 'http://127.0.0.1:8000/api/genai/calls?has_error=true&window=1h'

# calls that mention "refund" in the conversation or the error
curl 'http://127.0.0.1:8000/api/genai/calls?q=refund'

# what one request of your app spent on models
curl 'http://127.0.0.1:8000/api/genai/stats?trace_id=5b8efff798038103d269b633813fc60c'
```

The lists and the totals take the same filters. A chat is listed when one of its calls matches; its numbers still cover all its
calls, and `matched_calls` says how many match:

| Filter | Keeps |
|--------|-------|
| `project`, `provider`, `service`, `trace_id` | calls with this value. `service` is known only from spans |
| `model` | the exact name, asked for or answered |
| `source` | `proxy` or `span`. A call seen both ways is `proxy` |
| `conversation_id` | one conversation: `gen_ai.conversation.id` of a span, or `conversation` of an OpenAI Responses call |
| `chat_id` | the calls of one chat |
| `event_uuid` | the call of this HTTP dump |
| `q` | calls whose conversation or error contains the text |
| `has_error`, `has_tool_calls` | `true` or `false` |
| `from`, `to`, `window` | a period: unix seconds or ISO time; `window` is `15m`, `24h`, `7d` |

The lists also take `page` and `limit` (50, at most 500).

In the totals, `chats` is the number of chats. With `by=chat` the totals cover all calls of the matching chats, not only the
calls that match. Example: `/api/genai/stats?has_error=true&by=chat` is what the chats with a failed call cost.

In the totals, `unpriced_calls` is the number of calls missing from `cost_usd`, and `untokened_calls` the number missing
from the token sums. So `"cost_usd": 1.84, "unpriced_calls": 3` means: at least $1.84.

### Read one chat

`{id}` is the chat's `id` or the `id` of any of its calls. A chat may get another `id` when a call arrives late; the old one
still works.

```bash
# the chats that mention "refund"
curl 'http://127.0.0.1:8000/api/genai/chats?q=refund'

# the conversation of one of them
curl 'http://127.0.0.1:8000/api/genai/chats/CHAT_ID/messages'
```

Each entry of the conversation has `call_id`, `new_messages` (what the app added), `output` (the answer) and `system` (only
when the system prompt is new). It takes `offset` and `limit` (50 calls, at most 200), or `around=CALL_ID` for the part with
that call.

In `turns`, `parent_id` is the call that this one continues, empty when it is not known. `link` says how:

| `link` | The call |
|--------|----------|
| `first` | begins a conversation |
| `next` | goes on from its parent |
| `retry` | sends the same request again |
| `fork` | goes on from a call that was already continued |

All fields: tag **GenAI** in the [API spec](/api#the-full-spec).

## For AI assistants

Five [MCP](/config/mcp#llm-calls) tools read the same data: `genai_chats_list` and `genai_chat_get` for chats,
`genai_calls_list` and `genai_call_get` for single calls, and `genai_stats`. Ask your assistant: "Why did the last agent run
cost so much?"

## What is stored

- **Prompts and answers are stored as they are**, with any personal data in them.
- **API keys are masked** in the HTTP dump of a model call: `Bearer ***ijkl`. Other requests to the same provider, such
  as `/v1/embeddings`, keep the key in their dump. With the `genai` module off, every request does.
- A request that lacks a field its API requires, such as `max_tokens` for Anthropic, is kept with the provider's error, and
  its key is masked. This holds for the providers' own hosts, such as `api.anthropic.com`. On any other host, such as your own
  gateway, it is not taken for a model call: it is not in the inspector, and its dump keeps the key.
- A [replay](/config/http-dumps#send-a-request-again) of a model call that had a key needs the key again: in `headers`, or in
  `url` when Gemini's key was there. Without it you get `422`, and nothing is sent. The key you give is masked in the new dump too. A replay is not added to the inspector: it does not go
  through the proxy.
- Images and files in a message: only their type and size, not the bytes.
- A text longer than 64 KB is cut. Of a conversation longer than about 1 MB, the oldest messages are left out;
  `omitted_messages` says how many.
- A request or an answer over 16 MB is cut, so its conversation may be missing. `truncated` is then `true`.

**How long.** A call seen by the proxy is deleted together with its HTTP dump. `RETENTION_MAX_AGE` also deletes calls
that came from spans; `RETENTION_MAX_EVENTS` does not. See [Retention](/config/server#retention).

**Project.** Calls through the proxy are in the project `default`, unless a span of the same call names another one.
Calls from spans are in the project of their trace.

## Turn it off

```yaml
modules:
  genai: false
```

If you set `CLIENT_SUPPORTED_EVENTS`, only the modules named there are on. Add `genai` to keep the inspector (the
[HTTP proxy](/config/http-proxy#turn-it-off) stays on with it), and `sentry` to read spans:

```dotenv
CLIENT_SUPPORTED_EVENTS=sentry,http-dump,genai
```

## Not covered

Embeddings, image and audio APIs, realtime over WebSocket, Amazon Bedrock, and Vertex AI over gRPC.
