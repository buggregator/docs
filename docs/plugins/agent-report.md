---
llms_description: "Plugin text agent-report.lua (Lua, server 2.24.0+): an AI agent (Claude Code, Codex, Cursor) sends a report of its finished task, and the person sees a card: what was done, changed files, checks, the question that waits for them. Data: POST /agent-report {agent, task, result, files[], checks[], question}. Has the rule to put into CLAUDE.md or AGENTS.md."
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

## The plugin

[Save it](/plugins/#save) as `agent-report`:

```lua
-- agent-report.lua: what an AI agent did, sent by the agent itself
local function cut(s, limit) -- never in the middle of a letter
  s = tostring(s or "")
  return (utf8.len(s) or 0) > limit and string.sub(s, 1, utf8.offset(s, limit + 1) - 1) .. "…" or s
end

return {
  api = 1,
  takes = { method = "POST", path = "/agent-report", body = { task = true, result = true } },
  parse = function(req)
    local report = req.body
    local question = report.question ~= "" and report.question
    local blocks = { { type = "text", title = "Result", text = report.result } }

    if question then
      blocks[#blocks + 1] = { type = "text", title = "Needs your decision", text = question }
    end

    local files = {}
    for i, f in ipairs(report.files or {}) do
      files[i] = type(f) == "table" and { f.path, f.why } or { f, "" }
    end
    if #files > 0 then
      blocks[#blocks + 1] = { type = "table", title = "Changed files", columns = { "File", "Why" }, rows = files }
    end

    local checks, broken = {}, false
    for i, c in ipairs(report.checks or {}) do
      checks[i] = { c.command, c.ok == true and "passed" or "failed" }
      broken = broken or c.ok ~= true
    end
    if #checks > 0 then
      blocks[#blocks + 1] = { type = "table", title = "Checks", columns = { "Command", "Outcome" }, rows = checks }
    end

    local state = question and { text = "waits for you", color = "yellow" } or { text = "done", color = "green" }
    local labels = { state, cut(report.agent or "agent", 90) }
    if broken then labels[#labels + 1] = { text = "a check failed", color = "red" } end
    return { title = cut(report.task, 280), labels = labels, blocks = blocks }
  end,
}
```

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
has `"ok": false`. Under it the result, the question, the files and the checks.

<img src="/images/plugins/agent-report.webp" alt="A card of an agent's report with a question for the person" width="692" height="488" loading="lazy">

## Limits

- The report is the agent's own words. Buggregator does not check them.
- An agent that forgets the rule or stops early sends nothing.
- You cannot answer on the card. Answer the agent where you talk to it.

## Change it

- **A pull request or a ticket.** Add `"link"` to the rule and a `keyvalue` block to the plugin.
- **Reports of several projects.** Add `-H 'X-Buggregator-Project: shop'` to `curl`, and each project has its own cards.
