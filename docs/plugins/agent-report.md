---
llms_description: "An AI agent (Claude Code, Codex, Cursor) sends a report of its finished task, and the person sees a card: what was done, changed files, checks, the question that waits for them. Ready plugin agent-report inside the server since 2.25.0: POST /api/plugins {\"example\":\"agent-report\"}; with 2.24 save its text from github.com/buggregator/server examples/plugins/agent-report.lua. Data: POST /agent-report {agent, task, result, files[], checks[], question}; task and result required. Has the rule to put into CLAUDE.md or AGENTS.md."
---

# Report of an AI Agent

**Task:** agents work for you, and the outcome drowns in a long chat. You want one card for each finished task, and to see at
once where an agent waits for you.

The agent sends the report itself at the end of its work.

## The data

`POST /agent-report`:

```json
{
  "agent": "claude",
  "task": "Fix the rounding of refunds",
  "result": "Refunds are rounded once, at the end. The cause was a second round() in the tax step.",
  "files": [{"path": "src/Refund.php", "why": "one rounding instead of two"}],
  "checks": [{"command": "vendor/bin/phpunit --filter Refund", "ok": true}],
  "question": "Old refunds are off by a cent. Correct them too?"
}
```

`task` and `result` are required.

## Turn it on

The plugin `agent-report` is inside the server since `2.25.0`. Press **Turn on** on the page **Plugins**, or run:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "agent-report"}'
```

With server `2.24`, [save](/plugins/#save) [its text](https://raw.githubusercontent.com/buggregator/server/master/examples/plugins/agent-report.lua) as `agent-report`.

## Send

Add this rule to `CLAUDE.md` or `AGENTS.md` of your project:

````markdown
## Report

When you finish a task, send a report. If the call fails, go on: it is not part of the task.

```bash
curl -m 2 http://127.0.0.1:8000/agent-report --json @- <<'JSON' || true
{
  "agent": "your name",
  "task": "the task in one line",
  "result": "what you did, in two or three plain sentences",
  "files": [{"path": "...", "why": "..."}],
  "checks": [{"command": "...", "ok": true}],
  "question": "only if a person must decide something"
}
JSON
```

Put in `checks` only commands you really ran, with their real outcome. No passwords or tokens.
````

## The card

A yellow label `waits for you` when there is a question, else a green `done`. A red `a check failed` when one of the checks
has `"ok": false`; a check without `ok` is `not said`. Under it the result, the question, the files and the checks.

<img src="/images/plugins/agent-report.webp" alt="A card of an agent's report with a question for the person" width="692" height="488" loading="lazy">

## Limits

- The report is the agent's own words. Buggregator does not check them.
- An agent that forgets the rule or stops early sends nothing.
- You cannot answer on the card. Answer the agent where you talk to it.

## Change it

- **A pull request or a ticket.** Add `"link"` to the rule and a `keyvalue` block to the plugin.
- **Reports of several projects.** Add `-H 'X-Buggregator-Project: shop'` to `curl`, and each project has its own cards.
