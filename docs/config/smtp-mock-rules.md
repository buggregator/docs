---
llms_description: "SMTP mock rules (since v2.20.0): Buggregator's SMTP server answers one step of a session with an error, a pause or a dropped connection, by rule, to test how an app handles mail failures. Stages: auth (AUTH; only when the client signs in), mail (MAIL FROM), rcpt (RCPT TO, once per recipient), data (after the message; default; only stage that sees subject and headers). Rules tried in order: config rules (buggregator.yaml smtp_mocks:, read-only, id config-N) first, then stored ones (UI, REST /api/smtp/rules, MCP) by position; an enabled rule whose stage, project and all conditions match rolls its probability (1-100, default 100) per step (each MAIL, each RCPT, each message); the first that matches and wins answers; a lost roll skips the rule and the next is tried; none = the step goes as usual (lost-roll fallthrough since server#536). action: reply (default; reply.code 400-599, reply.enhanced e.g. 4.2.2 starting with the code's first digit, reply.message one line ≤512 B, default «Rejected by a Buggregator SMTP rule»), disconnect (closes the connection), accept (only the delay; needs delay). delay_ms 0-60000 (yaml delay: 2s or delay_ms). Conditions: field from (stage mail on), to (rcpt: the recipient checked; data: any accepted recipient), subject and header (data only; header needs name); op equals (default), not_equals, contains, exists, not_exists; equals/not_equals take * as any text; case-insensitive; max 20 conditions, value 4 KB. yaml match: {from, to, subject} = equals; header: {Name: value} or {Name: {op: value}}; conditions: full form. project = SMTP AUTH user name (part before @), no AUTH = default (rules with project default answer it, server#536); rule project empty = every project. Max 500 stored rules per project. Refused mail still in the feed: refused at data → stored whole with payload.rejected {stage, action, code, enhanced, message, rule_id, rule_name}; refused before data → an attempt (payload.attempt true, envelope only, no body); refused recipients in payload.rejected_recipients [{email, …rejection}]. UI: Mail page tabs Inbox / «Rules · N on» (look Calm: a button), rule editor with the check «On the last 20 mails: N of 20 would be refused» (cut off / held back for disconnect / accept; probability below 100: «N of 20 match, about 30 % of them would be refused»; header conditions not checked in the browser), «Make a rule» on a mail page (stage rcpt, sender and recipient filled), feed filter All / Accepted / Rejected (some recipients refused counts as rejected). REST: GET/POST /api/smtp/rules, GET/PUT/DELETE /api/smtp/rules/{id} (PUT replaces the whole rule; enabled defaults true when absent), POST /api/smtp/rules/order {ids}; 422 {errors: {field: msg}}, 404, 409 for config rules. MCP: smtp_rules_list; smtp_rule_create/update/delete need mcp.mock_write (default true) and not read_only. Mailpit Chaos (--enable-chaos, triggers Sender/Recipient/Authentication with code and probability) users: the same plus conditions, the data stage, delays and disconnects."
---

# SMTP Mock Rules — Mail Errors on Purpose

Make Buggregator's SMTP server refuse, slow down or drop a mail, so you can test how your app handles it. For
example: «every mail to `*@full.example.com` gets `452 Mailbox full`», or «30% of mails fail with `451 Try again
later`».

> Available since server v2.20.0. The **Rules** tab of the **Mail** page comes with the frontend bundled with v2.20.0.

Without rules, the SMTP server accepts every mail, as before.

## Use cases

- **Retries and queues.** A `451` (temporary error) should make your queue retry the job. Does it?
- **Bounced addresses.** A `550` on one recipient: does your app mark the address as bad and still deliver to the
  others?
- **Slow mail servers.** A 10-second pause before the answer: does your request time out, or does the mail go to a
  queue?
- **Broken connections.** The server drops the line in the middle of a mail: does your app crash or retry?
- **Sign-in errors.** A `535` at sign-in: does your app show a clear error?

**Coming from Mailpit?** Mailpit's Chaos mode (`--enable-chaos`) fails the Sender, Recipient and Authentication
steps with a code and a probability. SMTP mock rules do the same, and also: rules per address, subject or header,
errors after the whole message (DATA), pauses, and dropped connections.

## How it works

An SMTP session has steps. A rule answers one of them, its **stage**:

| Stage  | The step                      | What the rule can check            |
|--------|-------------------------------|------------------------------------|
| `auth` | Sign-in (`AUTH`)              | project only                       |
| `mail` | Sender (`MAIL FROM`)          | `from`                             |
| `rcpt` | Each recipient (`RCPT TO`)    | `from`, `to` (this recipient)      |
| `data` | The whole message (default)   | `from`, `to` (any recipient), `subject`, headers |

- An `auth` rule fires only when the app signs in. An app that sends without a user name never reaches it.
- A `rcpt` rule is checked once for each recipient. Example: a mail to `a@shop.test` and `b@full.example.com` with a
  rule `to: *@full.example.com` — `a` is accepted, `b` is refused, and the mail goes to `a` only.

What a rule does, its **action**:

- `reply` (default) — answer with an SMTP error: a code, an optional enhanced code and a message. Codes `4xx` are
  temporary (the sender should try again later), `5xx` are permanent. Without an enhanced code, the server adds a
  generic one: `451 4.0.0 Try again later`.
- `disconnect` — close the connection without an answer.
- `accept` — answer as usual, only after the pause. Needs a `delay`.

Any rule can have a **delay** (a pause before the answer, up to 60 seconds) and a **probability** (how often it fires,
1–100%, default 100).

### Which rule answers

1. Rules are tried in order: rules from `buggregator.yaml` first, then the ones from the UI, REST API or MCP, in
   their order on the **Rules** tab.
2. An enabled rule whose stage, project and all conditions match rolls its probability, once per step: each sender, each
   recipient, each message.
3. The first rule that matches and wins its roll answers. A rule that loses its roll is skipped, and the next one is
   tried. If none answers, the step goes on as usual.

Example: a rule «30% of mails get `451`» and, below it, a rule «drop mails about invoices». An invoice mail gets the
`451` three times in ten; the other seven times it is dropped.

Put specific rules above general ones, and rules without conditions last.

### Conditions

A condition checks one field of the mail. All conditions of a rule must hold.

| Field     | What it is                                  | From stage |
|-----------|---------------------------------------------|------------|
| `from`    | The sender address (`MAIL FROM`)            | `mail`     |
| `to`      | At `rcpt`: the recipient being checked. At `data`: any accepted recipient | `rcpt` |
| `subject` | The decoded subject                         | `data` only |
| `header`  | A header by name, e.g. `X-Tag`              | `data` only |

Comparisons (`op`): `equals` (default), `not_equals`, `contains`, `exists`, `not_exists`. All ignore case. In
`equals` and `not_equals`, `*` means any text: `*@example.com` matches every address at `example.com`.

A rule with a field its stage cannot see is refused. Example: `subject` on a `rcpt` rule gives «subject is known
only at stage data».

### Projects

The project is the SMTP user name (the part before `@`), as for [projects](/config/smtp#projects) in general. Example: an app
that signs in as `shop` sends to the project `shop`. An app that sends without a user name sends to `default`.
A rule with a `project` fires only for that project; a rule without one fires for all.

### Refused mail stays in the feed

Every mail a rule answered is stored and marked, so you see what happened:

- **Refused at `data`** — the mail is stored whole, with a note «Mail received in full, then refused».
- **Refused before `data`** (`auth`, `mail` or every recipient) — an attempt is stored: sender, recipients and the
  answer, no body.
- **Some recipients refused** — the mail is stored for the others, with the refused ones listed.

The feed filter **All · Accepted · Rejected** at the top of the **Mail** page shows only one kind. A mail with some
recipients refused counts as rejected.

In the event payload: `payload.rejected` (stage, action, code, enhanced, message, rule id and name),
`payload.attempt: true` for an attempt, `payload.rejected_recipients` for refused recipients.

### Limits

- Delay: up to 60 seconds (the server's read timeout).
- Reply code: `400`–`599`. Enhanced code: like `5.1.1`, starting with the same digit as the code. Message: one line,
  up to 512 bytes; empty = «Rejected by a Buggregator SMTP rule».
- Up to 20 conditions per rule, 4 KB per value.
- Up to 500 stored rules per project.

## The Rules tab

The **Mail** page has two tabs: **Inbox** and **Rules**. When rules are on, the tab says how many, e.g. **Rules · 2 on**.

- **New rule** opens the editor: stage, conditions, action, reply, delay, probability. **Create rule** saves it.
- The editor checks the rule against your stored mails: «On the last 20 mails: 3 of 20 would be refused». A rule that hangs
  up says «cut off», one that only waits says «held back». With a probability below 100 % it says, for example, «3 of 20
  match, about 30 % of them would be refused».
- Header conditions cannot be checked in the browser; such a rule says so.
- Rules from `buggregator.yaml` are listed first and cannot be changed here.
- **Make a rule**, on a mail's page, opens a new `rcpt` rule with that mail's sender and recipient
  filled in. Pick the stage and the reply, then save.

## Rules in `buggregator.yaml`

```yaml
smtp_mocks:
  - name: mailbox-full
    stage: rcpt
    match: { to: "*@full.example.com" }
    reply: { code: 452, enhanced: "4.2.2", message: "Mailbox full" }
    delay: 2s                                   # pause before the answer, up to 60s

  - name: drop-on-invoices
    match:
      header: { Subject: { contains: "Invoice" } }   # or header: { X-Tag: "value" }
    action: disconnect                          # reply (default) | disconnect | accept

  - name: flaky-relay                           # no conditions: every message; keep it last
    stage: data
    reply: { code: 451, message: "Try again later" }
    probability: 30                             # % of matching messages, default 100
```

- `match` is the short form: `from`, `to` and `subject` compare with `equals` (so `*` works). `header` maps a header
  name to a value, or to `{op: value}`.
- `conditions` takes the full form, as in the REST API: `[{field, name, op, value}]`.
- `delay` takes a duration (`500ms`, `2s`); `delay_ms` takes milliseconds.
- `flaky-relay` has no conditions, so it is last. Placed above `drop-on-invoices`, it would answer 30% of invoice
  mails with `451` before they reach the drop rule.
- `project` limits the rule to one project.
- Rules from the file are always on and read-only. A rule with an error is skipped, and the log says why:
  `smtp_mocks: skipping config rule`.

## REST API

| Method   | Path                      | What it does |
|----------|---------------------------|--------------|
| `GET`    | `/api/smtp/rules`         | All rules in matching order: `{"data": [...]}` |
| `POST`   | `/api/smtp/rules`         | Create a rule → `201` |
| `GET`    | `/api/smtp/rules/{id}`    | One rule |
| `PUT`    | `/api/smtp/rules/{id}`    | Replace a rule (send all its fields) |
| `DELETE` | `/api/smtp/rules/{id}`    | Delete a rule → `{"status": true}` |
| `POST`   | `/api/smtp/rules/order`   | Reorder: `{"ids": [...]}`; listed rules go first |

```bash
curl -X POST http://127.0.0.1:8000/api/smtp/rules \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "mailbox-full",
    "stage": "rcpt",
    "conditions": [{"field": "to", "op": "equals", "value": "*@full.example.com"}],
    "reply": {"code": 452, "enhanced": "4.2.2", "message": "Mailbox full"},
    "delay_ms": 2000
  }'
```

- `enabled` is `true` when you leave it out.
- Errors: `422` with `errors` per field (e.g. `{"reply.code": "must be a 4xx or 5xx SMTP code"}`), `404` for an
  unknown id, `409` when you change or delete a rule from `buggregator.yaml` (ids `config-1`, `config-2`, …).
- With [SSO](/config/sso) on, send the `X-Auth-Token` header.

## MCP

With [MCP](/config/mcp) on, agents get `smtp_rules_list`, and, to change rules, `smtp_rule_create`,
`smtp_rule_update` (only the given fields change) and `smtp_rule_delete`. The three write tools follow
`mcp.mock_write` (default `true`) and are off with `mcp.read_only`.

## See also

[SMTP Server](/config/smtp) · [Mock Server](/config/mock-server) · [MCP](/config/mcp)
