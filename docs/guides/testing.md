---
llms_description: "End-to-end testing with Buggregator, since server 2.23.0. Flow: GET /api/events/cursor → {cursor,timestamp}; act; GET /api/events/wait?type=http-dump&q=order.paid&since=<cursor> → the event; GET /api/assert/no-errors?since=<cursor> → {ok,error_count,violations}. /api/events/wait: type required (* = any), project, since, q (every word somewhere in the payload's keys or values, any case), timeout (default 15s, max 60s), count (1-100), feed filters level, env, host, user, channel, release, trace, tag=name:value and not.*; without count the answer is the event, with count {data:[…]} oldest first (the newest N if more are stored); 408 on timeout, 400 on no type, a bad since/timeout/count, a tag that is not name:value, an unknown or an empty parameter (since= with an unset variable; same on the SMS wait and no-errors), since later than the server's clock (no-errors: also until before since); an unknown type is not an error, it ends in 408. Stored matches answer at once: always pass since. /api/assert/no-errors: since, until, project, include=sentry (default),monolog_error,proxy_5xx (comma-separated), fail_status=400..599 (default: always 200; with 417 curl -f fails); violations = first 100 {source,uuid,type,project,timestamp,message}; sentry = any level but debug, info, log, warning (no level counts); monolog_error = ERROR and above, by level_name or level >= 400; proxy_5xx = proxied or mock-forwarded calls with 5xx or no answer; not counted: a mock rule's own 500, what a proxy rule did itself (its 5xx, reset, timeout), a call whose client left during a rule's delay, a replayed request; a pass rule's call counts by the real API's answer; the HTTP proxy knows no project, so with project it also checks all proxied calls in default; module off → 400. SMS: /api/sms/messages/wait (to, from, message_contains, gateway, project, since, timeout, count), /api/sms/message/{uuid}/codes?pattern=. Mail: /api/smtp/messages/wait. Not seen by wait: traces, spans, Sentry logs and metrics. Numeric project in a Sentry DSN is stored as default. SDKs may send late: settle or a short pause before the check. Auth on: header X-Auth-Token. Clients: Go testing/bgtest, sdk/js, sdk/php in buggregator/server, read BUGGREGATOR_URL and BUGGREGATOR_TOKEN; take them from GitHub at tag v2.23.0: sdk/js/index.js + index.d.ts, sdk/php/src (JS: ES module; Jest must transform it: Babel preset-env, or ts-jest/presets/js-with-ts + allowJs)."
---

# End-to-End Testing

An end-to-end test clicks through your app like a user. But a lot happens where the browser cannot see it: the app
sends an email, an SMS or a webhook, or reports an error. Buggregator catches all of that, and your test can ask it
over HTTP.

Example: a test buys something in the shop. Then it asks Buggregator two questions. Did the `order.paid` webhook go
out? Did the app report any errors on the way?

> Available since server `2.23.0`. Email has had its own [testing API](/config/smtp#testing-api) for longer, and it
> works as before.

## The flow

1. **Take a cursor.** It is the server's time now. Everything older is not part of your test.
2. **Act.** Your test does its thing: opens a page, calls an API, runs a job.
3. **Wait for the event.** The request stays open until the event arrives, so you need no `sleep` and no retry loop.
4. **Check that there were no errors.**

With `curl`:

```bash
# 1. Remember "now"
CURSOR=$(curl -s http://127.0.0.1:8000/api/events/cursor | jq -r .cursor)

# 2. Your test pays for an order, and the app sends a webhook to Buggregator

# 3. Wait for the webhook, up to 15 seconds
curl -s -G http://127.0.0.1:8000/api/events/wait \
  --data-urlencode "type=http-dump" \
  --data-urlencode "q=order.paid" \
  --data-urlencode "since=$CURSOR"
# {"uuid":"9ca5fbb4-…","type":"http-dump","payload":{"request":{"method":"POST",…}},"timestamp":1797983572.6,…}

# 4. Did the app report errors meanwhile?
curl -s -G http://127.0.0.1:8000/api/assert/no-errors \
  --data-urlencode "since=$CURSOR"
# {"error_count":0,"ok":true,"violations":[]}
```

For the webhook to land in Buggregator, point its URL there in the test environment: see
[HTTP Dumps](/config/http-dumps#configuration).

There are ready [clients](#clients) for TypeScript, PHP and Go, so you do not have to write these calls yourself.

## Wait for an event

`GET /api/events/wait` answers as soon as an event matches.

An event that is already stored and matches comes back at once. So always pass `since`. Without it, an event left from
an earlier test can match.

| Parameter | Meaning |
|-----------|---------|
| `type` | Required. The event type: `http-dump`, `sentry`, `monolog`, `sms`, `smtp`, … (all of them: [API reference](/api#list-events-of-one-type)). `*` is any type |
| `since` | Only events from this moment on: a cursor, an RFC 3339 time, unix seconds or unix milliseconds |
| `q` | Words to find in the event. Every word must be there, in any order and any case |
| `project` | Only events of this [project](/config/projects) |
| `timeout` | How long to wait: `10s`, `500ms` or plain seconds. Default `15s`, at most `60s` |
| `count` | Wait for this many events, 1 to 100. If more are stored already, you get the newest ones |
| `level`, `env`, `host`, `user`, `channel`, `release`, `trace`, `tag` | The [feed filters](/config/feed-filters#filter-through-the-api), also with `not.` in front |

`q` reads the whole event, field names included. Example: `q=order.paid 1042` finds the webhook with the body
`{"event": "order.paid", "id": 1042}`.

More examples:

```bash
# a Monolog record of level WARNING in the channel "payments"
curl -G http://127.0.0.1:8000/api/events/wait --data-urlencode "since=$CURSOR" \
  -d type=monolog -d level=warning -d channel=payments

# three webhooks, not one
curl -G http://127.0.0.1:8000/api/events/wait --data-urlencode "since=$CURSOR" \
  -d type=http-dump -d q=order.paid -d count=3
```

The answer:

- **`200`**: the event itself. If you passed `count`, it is a list, oldest first: `{"data": [event, …]}`. That is so
  for `count=1` too.
- **`408`**: the time is up. The message says how many events came:
  `{"code":408,"message":"timeout: 1 of 3 matching events after 15s"}`.
- **`400`**: something is wrong with the parameters. `type` is missing, a value cannot be read, a `tag` is not
  `name:value`, a parameter is misspelled or empty. Example: `since=$CURSOR` when the variable `CURSOR` is not set.
  A `since` in the future is a `400` too. So take it from `/api/events/cursor`, not from the clock of the test machine.

A misspelled type, such as `httpdump`, is not a `400`: apps can send events of their own types, so Buggregator cannot
tell a typo. No event has that type, and the call ends with `408`.

## Check that there were no errors

`GET /api/assert/no-errors` tells whether the app reported errors in a period of time.

| Parameter | Meaning |
|-----------|---------|
| `since`, `until` | The period. Same formats as above. Without them, all stored events are checked |
| `project` | Only this project |
| `include` | What to check, separated by commas. Default: `sentry` |
| `fail_status` | The HTTP status to answer with when there are errors, 400 to 599. Without it the answer is `200` either way |

`include` takes:

| Value | What counts as an error |
|-------|-------------------------|
| `sentry` | Sentry events of any level except `debug`, `info`, `log` and `warning`. An event without a level counts too |
| `monolog_error` | Monolog records of level `ERROR`, `CRITICAL`, `ALERT` or `EMERGENCY` |
| `proxy_5xx` | Calls to other services through the [HTTP Proxy](/config/http-proxy), or forwarded by a [mock rule](/config/mock-server), that got a 5xx or no answer |

What your test asked for is not an error. `proxy_5xx` does not count:

- a `500` that a mock rule answers itself;
- what a [proxy rule](/config/http-proxy#proxy-rules-fake-answers-delays-broken-connections) does itself: its own 5xx, a
  dropped connection, no answer;
- a call that your app gave up during a rule's delay;
- a [replayed request](/config/http-dumps#send-a-request-again).

A proxy rule with `action: pass` only delays the call. If the real API then answers `503`, that is an error.

The HTTP Proxy does not know projects and stores its calls in `default`. So with `project=shop`, `proxy_5xx` checks the
calls of `shop` and also every proxied call in `default`.

The answer lists what went wrong:

```json
{
  "ok": false,
  "error_count": 1,
  "violations": [
    {
      "source": "sentry",
      "uuid": "9ec79c33ec9942ab8353589fcb2e04dc",
      "type": "sentry",
      "project": "default",
      "timestamp": 1797983557.458549,
      "message": "RuntimeException: Payment failed"
    }
  ]
}
```

`violations` has the first 100 errors. `error_count` counts them all.

A mistake in the parameters gets `400`, not «no errors»: a value that cannot be read, a misspelled or an empty
parameter, a `since` in the future, an `until` before `since`. So does a source whose module is turned off on the server.

### Fail a CI job

`curl -f` exits with an error when the HTTP status is 400 or higher. Together with `fail_status`, one line at the end
of the job is enough:

```bash
curl -f -G http://127.0.0.1:8000/api/assert/no-errors \
  --data-urlencode "since=$CURSOR" -d include=sentry,monolog_error -d fail_status=417
```

With `-f`, curl does not print the list of errors. Use `--fail-with-body` instead (curl 7.76 or newer) to see it in
the job's log.

## SMS

`GET /api/sms/messages/wait` waits for a text message.

| Parameter | Matches when |
|-----------|--------------|
| `to`, `from` | the number contains the value. `+` and spaces do not matter, and neither does case |
| `message_contains` | the text contains the value (case matters) |
| `gateway` | the [provider](/config/sms#supported-providers) is this one, e.g. `twilio`, in any case |
| `project`, `since`, `timeout`, `count` | as in [Wait for an event](#wait-for-an-event) |

The answers are the same too: `200`, `408` or `400`.

`GET /api/sms/message/{uuid}/codes` reads the one-time codes from it:

```bash
UUID=$(curl -s -G http://127.0.0.1:8000/api/sms/messages/wait \
  --data-urlencode "since=$CURSOR" \
  --data-urlencode "to=+15550002222" | jq -r .uuid)

curl -s http://127.0.0.1:8000/api/sms/message/$UUID/codes
# {"data":["482913"],"pattern":"\\b\\d{4,8}\\b"}
```

By default a code is a number of 4 to 8 digits. For other codes, pass your own `pattern`, a
[Go regular expression](https://pkg.go.dev/regexp/syntax), for example `pattern=[A-Z0-9]{6}`.

Use `gateway` only when the app sends to a provider's own URL, such as `/sms/twilio`. On plain `/sms` Buggregator
guesses the provider from the fields, and the guess can be another one with the same fields.

## Email

Use [`/api/smtp/messages/wait`](/config/smtp#waiting-for-an-email). It can filter by address and subject, and the
message's links and codes have their own calls. The cursor from `/api/events/cursor` works there too.

## Clients

The clients wrap the calls above. They live in the server's repository and have no dependencies.

All three find Buggregator the same way: `BUGGREGATOR_URL`, or `http://localhost:8000` when it is not set.

| | TypeScript | PHP | Go |
|---|---|---|---|
| Any event | `waitForEvent`, `waitForEvents` | `waitForEvent`, `waitForEvents` | `WaitForEvent`, `WaitForEvents` |
| Email, SMS | `waitForEmail`, `waitForSms` | `waitForEmail`, `waitForSms` | `WaitForEmail`, `WaitForSMS` |
| Codes, links | `extractCodes`, `extractLinks` | `extractCodes`, `extractLinks` | `Codes`, `Links` |
| No errors | `expectNoErrors` | `assertNoBuggregatorErrors` | `AssertNoErrors`, `FailOnErrors` |
| Timeouts in | milliseconds | seconds | `time.Duration` |

### Playwright, Vitest, Jest

Node 18 or newer. The client is one file with its types, in
[`sdk/js`](https://github.com/buggregator/server/tree/v2.23.0/sdk/js) of the server's repository. Download both into your
tests, for example into `tests/buggregator`:

```bash
mkdir -p tests/buggregator
curl -fsSL -o tests/buggregator/index.js https://raw.githubusercontent.com/buggregator/server/v2.23.0/sdk/js/index.js
curl -fsSL -o tests/buggregator/index.d.ts https://raw.githubusercontent.com/buggregator/server/v2.23.0/sdk/js/index.d.ts
```

Then import it by its path:

```ts
import { test } from '@playwright/test';
import { Buggregator } from './buggregator/index.js';

const bg = new Buggregator();

test('sign up', async ({ page }) => {
  const since = await bg.cursor();

  await page.goto('/signup');
  await page.getByLabel('Email').fill('user@example.com');
  await page.getByRole('button', { name: 'Sign up' }).click();

  const mail = await bg.waitForEmail({ to: 'user@example.com', since });
  const [code] = await bg.extractCodes(mail);
  await page.getByLabel('Code').fill(code);

  await bg.waitForEvent({ type: 'http-dump', q: 'user.created', since });
  await bg.expectNoErrors({ since, settle: 500 });
});
```

The example is for Playwright. In Vitest the file works as is. Jest must also transform it, because the client is an
ES module:

- with Babel, use `@babel/preset-env`;
- with `ts-jest`, use the preset `ts-jest/presets/js-with-ts` and set `allowJs: true` in `tsconfig.json`.

### PHPUnit, Pest

PHP 8.1 or newer. The client is three files in
[`sdk/php/src`](https://github.com/buggregator/server/tree/v2.23.0/sdk/php/src) of the server's repository. Download them
into your tests, for example into `tests/Buggregator`:

```bash
mkdir -p tests/Buggregator
curl -fsSL https://github.com/buggregator/server/archive/refs/tags/v2.23.0.tar.gz \
  | tar -xz --strip-components=4 -C tests/Buggregator server-2.23.0/sdk/php/src
```

Tell Composer about the folder:

```json
{
  "autoload-dev": {
    "psr-4": { "Buggregator\\Testing\\": "tests/Buggregator/" }
  }
}
```

Run `composer dump-autoload`, then use the trait:

```php
use Buggregator\Testing\InteractsWithBuggregator;

final class SignupTest extends TestCase
{
    use InteractsWithBuggregator;

    public function testSignup(): void
    {
        $since = $this->buggregator()->cursor();

        $this->post('/signup', ['email' => 'user@example.com']);

        $mail = $this->buggregator()->waitForEmail(to: 'user@example.com', since: $since);
        [$code] = $this->buggregator()->extractCodes($mail);

        $this->assertNoBuggregatorErrors($since, settle: 0.5);
    }
}
```

In Pest, write `uses(InteractsWithBuggregator::class);` at the top of the test file.

### Go

```bash
go get github.com/buggregator/server/v2/testing/bgtest
```

It is a part of the server's module, so your `go.mod` needs at least the Go version of the server.

```go
import "github.com/buggregator/server/v2/testing/bgtest"

func TestSignup(t *testing.T) {
	bg := bgtest.New(t)
	bg.FailOnErrors(bgtest.Errors{Settle: 500 * time.Millisecond})

	signUp("user@example.com") // your code

	mail := bg.WaitForEmail(bgtest.Email{To: "user@example.com"})
	code := bg.Codes(mail)[0]
	// …
}
```

There is no cursor to pass around: `bgtest.New` takes it, and `bg.Reset()` takes a new one. `FailOnErrors` checks for
errors when the test ends.

## Good to know

- **Errors can arrive late.** Many SDKs send an error after the request that caused it has been answered. Give them a
  moment before the check: `settle` in the clients, or a short `sleep` in a shell script.
- **Traces and logs of Sentry are not events.** `/api/events/wait` sees what the event feed shows. It does not see
  traces, spans, Sentry logs and metrics.
- **A number in a Sentry DSN is not a project.** Events sent to `http://sentry@localhost:8000/1` are stored in the
  project `default`. So `project=1` finds nothing, and `/api/assert/no-errors?project=1` says `ok`. Leave `project`
  out, or see [Projects in Sentry](/config/sentry#projects).
- **Parallel tests see each other's events.** Search for something only your test has, such as its own email address.
  Or give each job its own [project](/config/projects).
- **With [SSO](/config/sso) on**, send the `X-Auth-Token` header with every call. The clients take the token from
  `BUGGREGATOR_TOKEN`.

To run Buggregator next to your tests in GitHub Actions or GitLab CI, see [Use in CI](/guides/ci).
