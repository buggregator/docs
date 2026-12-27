---
llms_description: "Fake SMTP server on port 1025: (since 2.14.0) other body parts kept and shown as tabs — text/watch-html Apple Watch, text/x-amp-html AMP (static, scripts off), text/calendar/application/ics Calendar, delivery-status, read receipt, rfc822-headers, enriched/richtext/markdown, any text/*; payload.parts [{type,label,content,size,truncated}] (1 MB cut per part), payload.calendar {method,summary,start,end,tz,all_day,location,description,url,status,uid,sequence,rrule,organizer,attendees[{name,email,status,role}]} from a text/calendar part or .ics attachment (CANCEL/CANCELLED = cancelled; since 2.24.0 end is counted from DURATION when there is no DTEND; all_day end = day after the last one; absent when neither is readable); list badges Watch/AMP/Invite/Cancelled; only mail received after the upgrade; text/html unchanged; MCP event_get includes them. Since 2.24.0 the UI draws the invite in a calendar (day/week/month, first event only, approximate) and text/watch-html on an Apple Watch (notification, opened, scrolled to the end; 41/45 mm, approximate); before: invite card and phone width. (since 2.13.0) Send to inbox: release one caught email via a real SMTP relay — smtp_relay: host/port/tls(starttls|tls|none)/username/password/password_file/from/allowed_recipients (globs, *@domain)/insecure_skip_verify or SMTP_RELAY_* env; auth off: localhost only, no proxy headers, allowed_recipients required with exact domains (* or *@* turns it off); auth on: any signed-in user, list optional; another browser page is refused (no Origin, e.g. curl, passes: localhost without SSO, token with SSO); a proxy that adds no X-Forwarded-*/X-Real-IP/Forwarded looks local; insecure_skip_verify with a login only for a loopback relay; POST /api/smtp/release/{uuid} {to, rewrite_to}, GET /api/smtp/relay; raw message sent as caught, rewrite_to replaces To and drops Cc; 20 recipients, 10 mails/min. (since 2.20.0) SMTP mock rules: refuse/pause/drop steps by rule, see /config/smtp-mock-rules; refused mails stay in the feed (payload.rejected, payload.attempt, payload.rejected_recipients). Base: captures outgoing emails with HTML preview (desktop/mobile viewport), plain text, addresses (From/To/CC/BCC), attachments, raw MIME source. Project via the SMTP AUTH user name (any password; since v2.5.0). Config for Laravel (MAIL_HOST/MAIL_PORT), Spiral (MAILER_DSN), Symfony, Magento 2, WordPress (mu-plugin phpmailer_init hook). Testing API for e2e tests: GET /api/smtp/cursor, /api/smtp/messages (filters to, from, cc, subject, subject_contains, subject_regex, body_contains, project, since, until; order, limit, offset), /api/smtp/messages/wait (long poll, timeout max 60s, 408), /api/smtp/stats, DELETE /api/smtp/messages, /api/smtp/message/{uuid}/raw|links|codes (since 2.23.0 links have entities decoded, codes skip style, script and comments); X-Auth-Token with SSO. Since 2.24.0 feed search and GET /api/events?q= find mails by the first 2-4 KB of their text (HTML as text when there is no text part; older mails indexed in the background); preview payload has excerpt (600 characters), has_html, attachments {count,names≤5}. MCP since 2.23.0: smtp_list, smtp_get, smtp_wait, smtp_extract."
---

# SMTP — Email Testing

Your app sends emails — registration confirmations, password resets, notifications. You need to verify they look
correct without actually delivering them. Buggregator includes a fake SMTP server: point your app's mail config at
port `1025` and every email shows up in the UI. No Mailhog, no Mailtrap, no external services — just another
module in the same Buggregator instance where you already see your logs and exceptions.

![A captured email with HTML preview](/images/smtp.webp)

## Use cases

- **Email template testing** — preview HTML emails with a desktop/mobile viewport switcher to check responsive layouts.
- **Transactional email verification** — make sure the right recipients, subject, and content are set before going to production.
- **Attachment testing** — verify that attachments are generated correctly and can be downloaded.
- **All in one place** — see emails in the same UI as your exceptions, logs, and dumps.
- **Mail errors on purpose** — refuse, slow down or drop mails by rule to test retries and bounces, see
  [SMTP mock rules](/config/smtp-mock-rules) (since v2.20.0).

## What you see in the UI

- **HTML preview** — rendered email with desktop/mobile device viewport switcher.
- **Plain text** — the plain text version of the email.
- **Addresses** — From, To, CC, BCC, Reply-To organized by type.
- **Attachments** — download or preview any attached file. Inline images display correctly in the HTML preview.
- **Raw source** — the raw MIME source for debugging encoding or header issues.
- **Other versions** — Apple Watch, AMP, calendar invites and delivery reports, each in its own tab, see
  [Other versions of an email](#other-versions-of-an-email).

## Other versions of an email

An email can carry more than an HTML and a plain-text body. Example: an order email from Apple Mail also has a short
version for the Apple Watch, and a Google Calendar invite has the event itself as `text/calendar`. Since server
`2.14.0`, Buggregator keeps these versions and shows each in its own tab. Nothing to set up: send the email
as usual.

| Part in the email | Tab |
|-------------------|-----|
| `text/watch-html` | **Apple Watch**: the email [on a watch](#on-an-apple-watch), with a **Source** view |
| `text/x-amp-html` | **AMP**: a static view, AMP scripts do not run; with a **Source** view |
| `text/calendar`, `application/ics` | **Calendar**: the event [in a calendar](#calendar-invites) |
| `message/delivery-status` | **Delivery status** (a bounce report) |
| `message/disposition-notification` | **Read receipt** |
| `text/rfc822-headers` | **Original headers** |
| `text/enriched`, `text/richtext`, `text/markdown` | **Enriched text**, **Rich text**, **Markdown** |
| any other `text/*` | the media type, e.g. `text/x-custom` |

**Calendar** and **Apple Watch** stand right after **HTML Preview** (after **Text** when the email has no HTML), the
other versions before **Raw**. The tree of all parts is on the same page, under **Message › Parts**. A calendar part
without an event is not drawn: its tab stands before **Raw** and has only the source.

> The drawings of a calendar and a watch come with server 2.24.0. Before it, the watch version was shown at phone width,
> the invite as a card above the email, and the **Calendar** tab had only the source.

### Calendar invites

When an email has a `text/calendar` part or an `.ics` attachment with an event, a strip above the email says what it
invites to and when. **See in the calendar** opens the **Calendar** tab: the event in its place, and opened, with the
place, the organizer, the guests and their answers (**Accepted**, **Declined**, **Maybe**, **No answer**).

![An invite in the week of its receiver, with the event opened](/images/smtp-calendar.webp)

Example: your app invites to «Release sync» on 1 December 2026 from 09:00 to 09:30 UTC. A viewer in Berlin sees it on
Tuesday, from 10:00 to 10:30 (CET).

- **Day**, **Week** and **Month** change the view. The sun or moon button shows the calendar in the other theme. A
  narrow window has neither **Week** nor this button.
- The event looks like the receiver's answer: filled when accepted, an outline with no answer, hatched for «Maybe»,
  struck through when declined. A cancelled event (`METHOD:CANCEL` or `STATUS:CANCELLED`) is struck through and marked
  **Cancelled**.
- The time is shown in your time zone. When the invite names a zone the server does not know (Outlook names such as
  `W. Europe Standard Time`), you see the sender's time with that name, and the line under the calendar says so.
- The end comes from `DTEND`, or from the start and `DURATION` (since server 2.24.0). Example: 14:00 and `PT1H30M` give
  15:30. With neither, the event is drawn half an hour long and the line under the calendar says that it has no end time.
  An all-day event without an end takes one day.
- **Source** shows the text of the calendar part. An invite that came only as an attached `.ics` file has no **Source**: the
  file is under **Files**.
- **Yes**, **Maybe** and **No** in the opened event are a picture: they send nothing.

What is approximate: the drawing is a calendar in general, not Google Calendar or Outlook. Only the first event of the
invite is read. A repeating event is drawn on its first date, with its rule in words. Reminders and skipped dates are not
read. A link in the invite is clickable only when it is `http` or `https`.

### On an Apple Watch

The **Apple Watch** tab is there when the email has a `text/watch-html` part. It shows three watches: the
**Notification**, the email **Opened**, and the email **Scrolled to the end**. Scroll the second one as on the wrist.
**41 mm** and **45 mm** change the size of the watch.

![An email on three watches: notification, opened, scrolled to the end](/images/smtp-watch.webp)

The notification has the sender, the subject and the beginning of the plain text. Without a plain-text part, the text
comes from the HTML.

What is approximate: a real watch may look different. It depends on the watch, its version and the text size its owner
chose. What is wider than the screen is cut off here. Scripts in the email do not run.

### Try it

One email with both parts. Save it as `mail.eml`:

```text
From: Shop <orders@shop.test>
To: Anna <anna@example.com>
Subject: Your delivery on 1 December
MIME-Version: 1.0
Content-Type: multipart/alternative; boundary="mail"

--mail
Content-Type: text/plain; charset=utf-8

Hi Anna, your order comes on Tuesday, 1 December, from 14:00.

--mail
Content-Type: text/watch-html; charset=utf-8

<p>Your order comes on <b>Tuesday at 14:00</b>.</p>

--mail
Content-Type: text/html; charset=utf-8

<h1>Your order is on its way</h1>
<p>It comes on Tuesday, 1 December, from 14:00.</p>

--mail
Content-Type: text/calendar; charset=utf-8; method=REQUEST

BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Shop//Delivery//EN
METHOD:REQUEST
BEGIN:VEVENT
UID:delivery-1@shop.test
DTSTAMP:20261127T090000Z
DTSTART;TZID=Europe/Berlin:20261201T140000
DURATION:PT1H30M
SUMMARY:Delivery of your order
LOCATION:Lindenstr. 5, Berlin
ORGANIZER;CN=Shop:mailto:orders@shop.test
ATTENDEE;CN=Anna;PARTSTAT=NEEDS-ACTION:mailto:anna@example.com
END:VEVENT
END:VCALENDAR
--mail--
```

Send it:

```bash
curl --crlf smtp://127.0.0.1:1025 --mail-from orders@shop.test --mail-rcpt anna@example.com --upload-file mail.eml
```

Open the email: the tabs **Calendar** and **Apple Watch** are next to **HTML Preview**.

### In the list

The email list marks emails with **Watch**, **AMP**, **Invite** or **Cancelled**, and shows the invite's title and
time in one line.

### Limits

- Only emails received by server 2.14.0 or newer have these tabs. Older emails stay as they were.
- An end counted from `DURATION` is there only for emails received by server 2.24.0 or newer.
- Each version is kept up to 1 MB. A longer one is cut, the tab says so, and the whole email stays in **Raw**.
- The `text` and `html` fields do not change: codes, links and `body_contains` read them as before.

## Find an email by its text

Since server 2.24.0 the search field above the list finds an email by the words of its text, not only by subject and
addresses. Example: type `half price` to find the newsletter that says it. An email without a plain-text part is searched
by its HTML as text: styles and hidden elements are left out.

`q` does the same through the API, for emails stored before the upgrade too. They are indexed in the background after the
first start:

```bash
curl "http://127.0.0.1:8000/api/events/preview?type=smtp&window=all&q=half+price"
```

Only the beginning of a long email is searched, about 2 to 4 KB of text. The search looks for every word of `q`, the
search field for the text as you typed it.

### The email in a list

`GET /api/events/preview` and live events carry the beginning of the email since server 2.24.0:

```json
{
  "subject": "Your order is on its way",
  "from": [{"email": "orders@shop.test", "name": "Shop"}],
  "to": [{"email": "anna@example.com", "name": "Anna"}],
  "excerpt": "Hi Anna,\n\nyour order left our warehouse today.",
  "has_html": true,
  "attachments": {"count": 1, "names": ["invoice.pdf"]}
}
```

- `excerpt`: up to 600 characters, with `…` at the end when the email goes on. Absent when the email has no text.
- `attachments`: at most 5 names, `count` has them all. Pictures shown inside the HTML are not counted. Absent when there
  are none.

## Configuration

Point your app's SMTP settings to `127.0.0.1:1025`. A user name and password are optional: Buggregator accepts
any. The user name can choose the [project](#projects).

> In Docker Compose, replace `127.0.0.1` with the Buggregator service name (e.g., `buggregator`).

### Laravel

```dotenv
MAIL_MAILER=smtp
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
```

### Spiral Framework

```dotenv
MAILER_DSN=smtp://127.0.0.1:1025
```

### Symfony

```dotenv
MAILER_DSN=smtp://127.0.0.1:1025
```

### Magento 2

```dotenv
CONFIG__DEFAULT__SYSTEM__SMTP__TRANSPORT="smtp"
CONFIG__DEFAULT__SYSTEM__SMTP__HOST="127.0.0.1"
CONFIG__DEFAULT__SYSTEM__SMTP__PORT="1025"
```

or via CLI:

```bash
bin/magento config:set system/smtp/transport smtp
bin/magento config:set system/smtp/host 127.0.0.1
bin/magento config:set system/smtp/port 1025
```

### WordPress

Save to the [mu-plugins](https://developer.wordpress.org/advanced-administration/plugins/mu-plugins/) directory (e.g., `smtp.php`):

```php
<?php
/**
 * Plugin Name: MU Buggregator SMTP
 */

if (! defined('WP_ENVIRONMENT_TYPE') || 'local' !== WP_ENVIRONMENT_TYPE) {
	return;
}

add_action( 'phpmailer_init', function( $phpmailer ) : void {
	$phpmailer->isSMTP();
    $phpmailer->Host = '127.0.0.1';
    $phpmailer->Port = 1025;
}  );
```

### Any other app

Any application that can send email via SMTP works. Set host to `127.0.0.1` and port to `1025`.

### Projects

Since server v2.5.0, the SMTP user name chooses the [project](/config/projects). The password can be anything.
Mail sent without a user name lands in `default`.

For example, mail sent with the user name `shop` lands in the project `shop`:

```dotenv
# Laravel
MAIL_USERNAME=shop
MAIL_PASSWORD=any

# Symfony, Spiral
MAILER_DSN=smtp://shop:any@127.0.0.1:1025
```

A user name like `shop@example.com` works too: the part before `@` is the project key.

## Send to a real inbox

Sometimes you want to see a caught email in a real mail client: how Gmail or Outlook shows it, whether a link works
on your phone. Since server 2.13.0 the button **Send to inbox** on an email's page sends that one
message on through a real SMTP server you set up. Nothing is forwarded by itself: only the message you send, only to
the addresses you type.

### Setup

Add the outgoing server to `buggregator.yaml`. Example for Gmail (it needs an
[app password](https://support.google.com/accounts/answer/185833)):

```yaml
smtp_relay:
  host: smtp.gmail.com
  port: 587
  tls: starttls
  username: me@gmail.com
  password_file: /run/secrets/smtp_password
  allowed_recipients: ["me@gmail.com", "*@mycompany.com"]
```

Or the same with environment variables:

```bash
SMTP_RELAY_HOST=smtp.gmail.com \
SMTP_RELAY_USERNAME=me@gmail.com \
SMTP_RELAY_PASSWORD=app-password \
SMTP_RELAY_ALLOWED_RECIPIENTS=me@gmail.com,*@mycompany.com \
./buggregator
```

| Key | Environment variable | Default |
|-----|----------------------|---------|
| `host` | `SMTP_RELAY_HOST` | empty: the button is off |
| `port` | `SMTP_RELAY_PORT` | `587` for `starttls`, `465` for `tls`, `25` for `none` |
| `tls` | `SMTP_RELAY_TLS` | `starttls`; or `tls`, `none` |
| `username`, `password` | `SMTP_RELAY_USERNAME`, `SMTP_RELAY_PASSWORD` | no login |
| `password_file` | `SMTP_RELAY_PASSWORD_FILE` | read the password from a file (Docker or Kubernetes secret) |
| `from` | `SMTP_RELAY_FROM` | the sender address given to the server; empty: the login if it is an address, else the email's From |
| `allowed_recipients` | `SMTP_RELAY_ALLOWED_RECIPIENTS` (comma-separated) | who may get mail, see below |
| `insecure_skip_verify` | `SMTP_RELAY_INSECURE_SKIP_VERIFY` | `false`; `true` accepts any certificate. With a login, only for a relay on this machine: to a remote relay it then refuses to send |

Environment variables win over the file. The password is never sent over an unencrypted connection to another
machine: use `starttls` or `tls`.

`allowed_recipients` takes patterns, case does not matter: `me@gmail.com` is one address, `*@mycompany.com` is
everyone at that domain (not its subdomains).

### Who can send

**Without login ([SSO](/config/sso) off)**, two rules protect you:

- The button works only from this machine, with the UI opened as `localhost` or `127.0.0.1`. From another machine,
  from Docker, or through a proxy that adds `X-Forwarded-For`, `X-Forwarded-Host`, `X-Real-IP` or `Forwarded`, you
  get «without auth, release works only from this machine». A proxy on this machine that adds none of these headers
  looks local, so the button works through it. Behind any proxy, turn on SSO.
- `allowed_recipients` must be set, and each pattern must name a real domain. `*`, `*@*` or `*@*.com` would let
  anyone mail anyone, so they turn the button off. One such pattern turns off the whole list.

**With SSO on**, any signed-in user can send from anywhere. `allowed_recipients` is optional; without it any address
is allowed.

In both cases another web page open in the same browser cannot send: it gets an error. A request without a
browser's `Origin`, like curl or a script, is not blocked by this: without SSO it works from this machine, with SSO
it needs a token.

### What is sent

In the dialog, type the addresses to send to. The email's original recipients never get it.

- By default the message goes exactly as it was caught: same headers (the original To and Cc stay in it), same
  attachments.
- Check **Put these addresses in To** to replace To with your addresses and drop Cc. The rest stays as it was.

Limits: 20 addresses per email, 10 emails a minute for the whole server.

**Settings › Email relay** shows whether sending is on, the server, the allowed recipients and, when it is off, why.

## Testing API

End-to-end tests often need to check an email: "did the reset mail arrive, and what is the code in it?" The
testing API answers that over plain HTTP. Example: your test clicks "Forgot password", waits for the email to
`alice@example.com`, and reads the 6-digit code from it.

All routes below need the same login as the rest of `/api` when [SSO](/config/sso) is on: send the
`X-Auth-Token` header (see [Calling the API from scripts](/config/sso#calling-the-api-from-scripts)).

Since server 2.23.0 a test can wait for any other event too, such as an SMS or a webhook, and check that the app
reported no errors: see [End-to-End Testing](/guides/testing).

| Method | Path | Answer |
|--------|------|--------|
| `GET` | `/api/smtp/cursor` | `{"cursor": "2026-11-07T08:30:09.123456789Z"}`: the server time now |
| `GET` | `/api/smtp/messages` | messages that match the filters: `{"data": [event, …], "meta": {"total", "limit", "offset"}}` |
| `GET` | `/api/smtp/messages/wait` | the first message that matches, as soon as there is one; `408` on timeout |
| `GET` | `/api/smtp/stats?project=` | `{"count": 3, "last_received_at": "2026-11-07T08:30:09Z"}`; `last_received_at` is `null` with no mail |
| `DELETE` | `/api/smtp/messages?project=` | deletes the messages (of one project, or all): `{"status": true}` |
| `GET` | `/api/smtp/message/{uuid}/raw` | the original message source (`Content-Type: message/rfc822`) |
| `GET` | `/api/smtp/message/{uuid}/links` | links from the HTML and text parts: `{"data": [{"url", "text", "source"}]}`; `source` is `html` or `text`. Since server 2.23.0 HTML entities in a URL are decoded: `&`, not `&amp;` |
| `GET` | `/api/smtp/message/{uuid}/codes?pattern=` | codes found in the text and HTML parts: `{"data": ["482913"], "pattern": "\\b\\d{4,8}\\b"}` |

An `event` is a normal Buggregator event: `uuid`, `type` (`smtp`), `timestamp`, `project` and `payload`. The
`payload` has `subject`, `from`, `to`, `cc`, `reply_to` (lists of `{"email", "name"}`), `bcc`, `text`, `html` and
`raw`. Since server `2.14.0`, two optional fields, absent on an ordinary email:

- `parts`: the [other versions](#other-versions-of-an-email), `[{"type", "label", "content", "size", "truncated"}]`
  in message order. `size` is in bytes before the 1 MB cut; `truncated` is `true` when the content was cut.
- `calendar`: the invite, `{"method", "summary", "start", "end", "tz", "all_day", "location", "description", "url",
  "status", "uid", "sequence", "rrule", "organizer": {"name", "email"}, "attendees": [{"name", "email", "status",
  "role"}]}`. `start` and `end` are RFC 3339 when the zone is known (`2026-12-01T09:00:00Z`); a local time plus `tz`
  when it is not (`2026-12-03T14:00:00`, `W. Europe Standard Time`); a date when `all_day` is `true`, and `end` is then
  the day after the last one. Since server 2.24.0 `end` is counted from `DURATION` when the invite has no `DTEND`. `end`
  is absent when the invite has neither, or the duration cannot be read.

The MCP tool `event_get` returns the same payload, so an AI assistant sees the other versions and the invite too.

Errors are `{"message", "code"}`. An unknown `uuid` gets `404`.

### Filters

`/messages` and `/messages/wait` take the same filters. Every filter you pass must match.

| Parameter | Matches when |
|-----------|--------------|
| `to`, `from`, `cc` | any address or name in that field contains the value, ignoring case (`to=alice` finds `Alice <alice@example.com>`) |
| `subject` | the subject is exactly the value |
| `subject_contains` | the subject contains the value (case matters) |
| `subject_regex` | the subject matches the [Go regular expression](https://pkg.go.dev/regexp/syntax); an invalid one matches nothing |
| `body_contains` | the text or the HTML part contains the value (case matters) |
| `project` | the message belongs to that [project](/config/projects) |
| `since`, `until` | received at or after / at or before this time: RFC 3339 (`2026-11-07T08:30:00Z`), unix seconds, or unix milliseconds. A value that does not parse is ignored |

`/messages` also takes:

- `order`: `desc` (newest first, the default) or `asc`.
- `limit` and `offset` for pages. No `limit` returns all matches. `meta.total` counts all matches before the page.

### Waiting for an email

`/messages/wait` holds the request open until a matching message arrives. It also takes `timeout`: a Go
duration such as `10s` or `1m`, default `30s`, at most `60s`.

A message that is already stored and matches comes back at once. So take a cursor before the action, and pass it
as `since`. Otherwise an old email from an earlier test can match.

Example — a password reset test:

```bash
# 1. Remember "now"
CURSOR=$(curl -s http://127.0.0.1:8000/api/smtp/cursor | jq -r .cursor)

# 2. Your test asks the app to send the reset email to alice@example.com

# 3. Wait up to 20 seconds for it
UUID=$(curl -s -G http://127.0.0.1:8000/api/smtp/messages/wait \
  --data-urlencode "since=$CURSOR" \
  --data-urlencode "to=alice@example.com" \
  --data-urlencode "subject_contains=Reset" \
  --data-urlencode "timeout=20s" | jq -r .uuid)

# 4. Read the code from it
curl -s http://127.0.0.1:8000/api/smtp/message/$UUID/codes
# {"data":["482913"],"pattern":"\\b\\d{4,8}\\b"}
```

### Codes

`/codes` looks for a regular expression in the text part and in the HTML part (tags removed). Since server 2.23.0 it
skips `<style>`, `<script>` and HTML comments, so a color such as `#123456` is not reported as a code. The default
`pattern` finds numbers of 4 to 8 digits. Each code is listed once. Pass your own `pattern` for other codes, for
example `pattern=[A-Z0-9]{6}`. An invalid pattern gets `400`.

### For AI assistants

Since server 2.23.0 the [MCP](./mcp.md#mail) tools `smtp_list`, `smtp_get`, `smtp_wait` and `smtp_extract` do the same
for an AI agent. See [the example](./mcp.md#example-test-a-mail).

### Attachments

`GET /api/smtp/attachments/{uuid}` lists the attachments of a message: `{"data": [{"uuid", "name", "path", "size",
"mime"}]}`. It needs the login like the routes above. The download (`/api/smtp/attachments/{event uuid}/{attachment
uuid}`) and the preview (`/api/smtp/attachments/{event uuid}/preview/{attachment uuid}`) links stay open: they work
only with both ids, which only the protected API gives out.
