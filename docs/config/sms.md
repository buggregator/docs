---
llms_description: "SMS gateway interceptor: /sms endpoint with auto-detection for 40+ providers (Twilio, Vonage, Plivo, Sinch, Infobip, MessageBird, Telnyx, etc.). Explicit provider URLs (/sms/twilio) for field validation (missing fields → warnings on the stored event, HTTP 200). Twilio send API POST /2010-04-01/Accounts/{SID}/Messages.json (since server v2.10.0; 201 + sid SM…, status queued; missing To/From/Body → 400 Twilio 21604/21603/21602, still stored; num_segments = real number of parts since 2.23.0; project default). Since 2.23.0: nested and list payloads read (Infobip messages.destinations, MessageBird recipients, MessageMedia, GatewayAPI, TurboSMS, PHP form keys); one message to several recipients = one event, to = \"+111, +222\"; batch in messages (Infobip, ClickSend, MessageMedia, iqsms) = one event per message, max 1000 per request, rest dropped with a server log warning; GET /api/events/preview?type=sms&window=all&q=<url-encoded phone or words> finds SMS by from, to, text (not SMS stored before the upgrade). UI since 2.23.0: SMS page draws the message on an iPhone or Android phone: notification (Locked, Short, Full), list of messages, open message; facts Length (parts, 160/153 GSM-7, 70/67 Unicode), Letters (Basic = GSM-7, or Unicode), Code, Link, Sender; warnings for missing fields and unfilled {{ var }} / ${var}; drawn approximation, cut place is an estimate. Symfony: only the Twilio bridge works, via a TLS proxy (bridge always uses https; socat recipe; DSN + as %2B; dev verify_peer/verify_host false); other bridges cannot reach Buggregator. Laravel HTTP example, generic curl. Supports JSON and form-urlencoded payloads, project URL segments. Tests, since server 2.23.0: GET /api/sms/messages/wait (to, from, message_contains, gateway, project, since, timeout, count), GET /api/sms/message/{uuid}/codes?pattern=, see /guides/testing."
---

# SMS Gateway Interceptor

Your app sends SMS messages — OTP codes, delivery notifications, alerts. During development you don't want to send
real messages through Twilio or Vonage. Buggregator acts as a fake SMS gateway: point your app's SMS webhook URL at
Buggregator and every message shows up in the UI — with sender, recipient, message text, and detected provider.
You also see it the way a person would: as a notification, in the list of messages, and opened on a phone.

![An SMS shown on a phone: notification, list of messages, open message](/images/sms.webp)

## Use cases

- **OTP testing** — verify that verification codes are generated and sent correctly.
- **Notification preview** — see the exact text your users will receive, and whether the code is still visible in a
  short notification.
- **Cost check** — see how many parts a text is sent as. Providers bill each part.
- **Provider migration** — switch between Twilio, Vonage, Plivo etc. and verify the payload format.
- **Validation feedback** — use explicit provider URLs to catch missing required fields before going to production.

## How it works

Buggregator exposes a single `/sms` endpoint. When your app sends an HTTP POST with SMS data, Buggregator:

1. **Auto-detects the provider** by inspecting request body fields (e.g. `MessageSid` → Twilio, `api_key`+`api_secret` → Vonage).
2. **Extracts** `from`, `to`, and `message` using provider-specific field mappings.
3. **Displays** the SMS in the UI with a colored provider badge.

If the payload doesn't match any known provider, the generic fallback tries common field names (`from`/`to`/`message`/`body`/`text`).

### Several recipients and batches

Since server 2.23.0, Buggregator also reads requests where the recipients are a list or the texts are nested, as
Infobip, MessageBird and ClickSend send them.

- **One message to several people** is one event. All the numbers are in `to`: `+15550002222, +15550003333`.
- **Several messages in one request** (the `messages` list of Infobip, ClickSend, MessageMedia and iqsms) are one
  event each. Buggregator stores the first 1000 messages of a request and drops the rest, with a warning in the server
  log.

```bash
# Two events: one for each message
curl -X POST http://127.0.0.1:8000/sms/clicksend \
  -H "Content-Type: application/json" \
  -d '{"messages":[
    {"from":"Shop","to":"+15550002222","body":"Your code is 4821"},
    {"from":"Shop","to":"+15550003333","body":"Your parcel is here"}
  ]}'
```

### Explicit provider URL

You can also specify the provider in the URL for stricter validation:

```
POST /sms/twilio       → forces Twilio field mapping + validates required fields (From, To, Body)
POST /sms/vonage       → forces Vonage field mapping + validates required fields
POST /sms              → auto-detects provider from payload
```

When using an explicit provider URL, Buggregator checks that the provider's required fields are present. If something
is missing, the event is still stored and the UI shows the missing fields as warnings. The HTTP answer is `200` either
way, so your app does not see an error: check the warnings in Buggregator.

### Project support

Append a project name as an additional URL segment:

```
POST /sms/twilio/myproject    → explicit provider + project
POST /sms/myproject           → auto-detect + project
```

## See the SMS on a phone

Since server 2.23.0. Open an SMS in the UI, and the page shows three phone screens side by side:

| Screen | What you see |
|--------|--------------|
| **Notification** | The SMS as it arrives. Switch between **Locked** (the phone is locked), **Short** (the usual notification) and **Full** (the notification opened) |
| **In the list** | The SMS among the others your app sent to the same number before it, one row per sender. Click a row to open that SMS |
| **Opened** | The conversation: this SMS and the earlier ones from the same sender |

Switch between **iPhone** and **Android** above the phones. The sun or moon button turns the phone dark or light. If one
SMS went to several people, you see the phone of the first one.

Under a phone, a line says how much of the text fits. Example: «About 57 of 139 characters fit. The code is cut off.»
Then move the code closer to the start of the text.

**Locked** often hides the text. An iPhone usually shows it only after unlocking. Android 16 can hide a text with a
one-time code.

### Hints about the text

| Hint | What it tells you |
|------|-------------------|
| **Length** | How many parts the SMS is sent as, and how many characters are left in the last one |
| **Letters** | **Basic** (the basic SMS alphabet, GSM-7) or **Unicode**, and the characters that made it Unicode |
| **Code** | The one-time code, with a copy button, and whether a short notification shows it. It is there only when the text has a code |
| **Link** | How many links there are, and whether they open over `https`. With a code and no link it is left out |
| **Sender** | A phone number, a name, a Twilio Messaging Service, a channel address such as `whatsapp:+15550001111`, or nothing. A name can have up to 11 characters, and nobody can reply to it: you get a warning when the text has the word `reply` |

One character can make an SMS more expensive. A part holds 160 characters of the basic alphabet, but only 70 if a single
character is outside it, such as the curly quote `’` or an emoji. A longer text is cut into parts of 153 or 67. If plain
quotes or dashes would save parts, **Letters** says so.

A few characters of the basic alphabet, `€ [ ] { } ~ ^ \ |`, take two places each. Example: for `5€`, **Length** says
«2 characters, sent as 3».

Below the phones, **Text** marks where a short notification ends on each phone and where each new part starts.

A code is 4 to 8 digits in a text that also has a word like `code`, `PIN`, `OTP` or `password`, in English or
Russian. Without such a word, the digits can be an order number, so they are not marked.

### Warnings

- **Twilio would refuse this SMS** (or another gateway). A required field is missing. The page names it.
- **The template is not filled in.** The text still has a variable, such as <code v-pre>{{ name }}</code> or `${name}`.

The card in the event list shows the code, the number of parts, links and both warnings too.

### Good to know

- The phones are drawings, not real devices. Where the text is cut depends on the phone and its font size, so take that
  place as an estimate.
- The number of parts is counted for the text as your app sent it. Some providers replace characters before sending, so
  they can bill fewer parts.
- The list and the conversation look at the 500 SMS before this one in the same project.
- Buggregator never opens a link from an SMS by itself, and shows the text as plain text, not as HTML.

## Find an SMS

Since server 2.23.0, `q` finds SMS by sender, recipient and text. Write `+` as `%2B`:

```bash
curl "http://127.0.0.1:8000/api/events/preview?type=sms&window=all&q=%2B15550002222"
```

SMS stored before an upgrade to 2.23.0 are not found this way. Server 2.24.0 finds them too: it indexes them in the
background after its first start.

## Wait for an SMS in a test

Since server 2.23.0 a test can wait for a message and read the code from it:

```bash
UUID=$(curl -s -G http://127.0.0.1:8000/api/sms/messages/wait \
  --data-urlencode "to=+15550002222" | jq -r .uuid)

curl -s http://127.0.0.1:8000/api/sms/message/$UUID/codes
# {"data":["482913"],"pattern":"\\b\\d{4,8}\\b"}
```

Filters, the cursor that skips older messages, and clients for TypeScript, PHP and Go:
[End-to-End Testing](/guides/testing#sms).

## Supported providers

Over 40 providers are auto-detected. Here are the most common ones:

| Provider | Detect fields | From | To | Message |
|----------|--------------|------|-----|---------|
| Twilio | `MessageSid`, `Body` | `From` | `To` | `Body` |
| Vonage | `api_key`, `api_secret` | `from`, `msisdn` | `to` | `text` |
| Plivo | `MessageUUID` | `From`, `src` | `To`, `dst` | `Text` |
| Sinch | `batch_id`, `body` | `from` | `to` | `body` |
| Infobip | `messages` with `destinations` | `from`, `sender` | `destinations` → `to` | `text`, `content` → `text` |
| MessageBird | `originator`, `recipients` | `originator` | `recipients` | `body` |
| Telnyx | `messaging_profile_id` | `from` | `to` | `text` |
| Bandwidth | `applicationId`, `text` | `from` | `to` | `text` |
| Brevo | `sender`, `recipient`, `content` | `sender` | `recipient` | `content` |
| Clickatell | `from`, `to`, `text` | `from` | `to` | `text` |
| SMS.ru | `api_id`, `msg` | `from` | `to` | `msg` |
| SMSC | `login`, `psw`, `phones` | `sender` | `phones` | `mes` |
| Generic | _(always matches)_ | `from`/`From`/`sender` | `to`/`To`/`recipient` | `message`/`body`/`text` |

Full list: Twilio, Vonage, Plivo, Sinch, Infobip, MessageBird, Telnyx, Bandwidth, Brevo, Termii, Clickatell, MessageMedia, Lox24, Unifonic, Yunpian, Octopush, GatewayApi, SevenIo, SmsFactor, Redlink, OvhCloud, Smsc, 46elks, Mobyt, Smsapi, Sendberry, TurboSms, SimpleTextin, Isendpro, RingCentral, ClickSend, SMS.ru, SMS Aero, Devino, IQSms, MTS, Beeline, Megafon.

## Configuration

### Twilio API

Since server v2.10.0, Buggregator also answers Twilio's own send API, so a Twilio client can talk to it
unchanged:

```
POST /2010-04-01/Accounts/{AccountSid}/Messages.json
```

It takes a form or JSON body with `To`, `From` (or `MessagingServiceSid`) and `Body`, and answers like Twilio:

- **All fields present:** `201` with a Twilio message: `sid` (`SM…`), `status: "queued"`, `to`, `from`, `body`, `uri`.
  Since server 2.23.0, `num_segments` is the real number of parts; before, it was always `"1"`.
- **A field missing:** `400` with a Twilio error: `21604` (no `To`), `21603` (no `From`), `21602` (no `Body`). The
  message is still stored, with a warning.

These messages go to the `default` project.

```bash
curl -X POST http://127.0.0.1:8000/2010-04-01/Accounts/AC123/Messages.json \
  --data-urlencode 'To=+15550002222' --data-urlencode 'From=+15550001111' \
  --data-urlencode 'Body=Your code is 1234'
```

### Symfony Notifier

Only the Twilio bridge can reach Buggregator, through the Twilio API above. The other bridges (Vonage, Plivo, Sinch, …)
call their provider's own API path, so a DSN pointed at Buggregator does not work for them.

The Twilio bridge always uses HTTPS. A DSN pointing at plain `127.0.0.1:8000` fails at the TLS handshake. Put a TLS
proxy in front of Buggregator, e.g. with `socat` and a self-signed certificate:

```bash
openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 365 -subj /CN=localhost
socat OPENSSL-LISTEN:8443,cert=cert.pem,key=key.pem,verify=0,fork,reuseaddr TCP:127.0.0.1:8000
```

Point the DSN at the proxy. Write `+` in the number as `%2B`, or Symfony rejects it:

```dotenv
TWILIO_DSN=twilio://ACxxx:token@localhost:8443?from=%2B15550001111
```

In dev, let the HTTP client accept the self-signed certificate:

```yaml
# config/packages/dev/framework.yaml
framework:
  http_client:
    default_options:
      verify_peer: false
      verify_host: false
```

Tested with `symfony/twilio-notifier` 8.1.7.

### Laravel

Laravel doesn't have built-in SMS, but if you use an HTTP-based SMS package, you can override the API base URL:

```php
// Example: sending directly via HTTP
Http::post('http://127.0.0.1:8000/sms/twilio', [
    'MessageSid' => Str::uuid(),
    'From' => '+1234567890',
    'To' => $user->phone,
    'Body' => "Your code is {$code}",
]);
```

### Any language / any framework

Send an HTTP POST to Buggregator with the provider's payload format:

```bash
# Twilio format
curl -X POST http://127.0.0.1:8000/sms/twilio \
  -H "Content-Type: application/json" \
  -d '{"MessageSid":"SM123","From":"+1234","To":"+5678","Body":"Hello!"}'

# Plain fields (auto-detect: the badge shows a provider that uses the same fields, here 46elks)
curl -X POST http://127.0.0.1:8000/sms \
  -H "Content-Type: application/json" \
  -d '{"from":"+1234","to":"+5678","message":"Hello!"}'

# Test validation (missing required fields)
curl -X POST http://127.0.0.1:8000/sms/twilio \
  -H "Content-Type: application/json" \
  -d '{"From":"+1234","To":"+5678"}'
# Returns 200; the event shows the missing fields as warnings in the UI
```

Both `application/json` and `application/x-www-form-urlencoded` are accepted.
