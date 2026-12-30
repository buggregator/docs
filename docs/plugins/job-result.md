---
llms_description: "Plugin text job.lua (Lua, server 2.24.0+): the result of a cron job, background job, migration, backup or deploy as a card. Data: POST /jobs/<name> {ok, seconds, items, output}. Has the plugin in full, a wrapper for shell scripts that sends the exit code and the end of the output, limits. The same call in PHP, JavaScript, Python, Go, Java, Kotlin, Ruby, C#: /plugins/languages."
---

# Result of a Background Job

**Task:** a cron job, a migration or a deploy runs where nobody looks. You want to see how it ended.

The job sends one small JSON at its end, and you get a green or a red card.

## The data

`POST /jobs/<name>`. The name is yours and stands in the title.

```json
{
  "ok": false,
  "seconds": 42,
  "items": {"orders sent": 1211, "orders skipped": 3},
  "output": "SQLSTATE[HY000]: General error: 1205 Lock wait timeout exceeded"
}
```

Only `ok` is required: `true` or `false`.

## The plugin

[Save it](/plugins/#save) as `job`:

```lua
-- job.lua: the result of a cron job, a migration or a deploy
local function text(v) return type(v) == "table" and json.encode(v) or v end

return {
  api = 1,
  takes = { method = "POST", path = "/jobs/{name}", body = { ok = true } }, -- true: "ok" is there, also when it is false
  parse = function(req)
    local job, ok = req.body, req.body.ok == true
    local blocks = {}

    if type(job.items) == "table" then
      local rows = {}
      for key, value in pairs(job.items) do rows[#rows + 1] = { tostring(key), text(value) } end
      table.sort(rows, function(a, b) return a[1] < b[1] end)
      blocks[#blocks + 1] = { type = "keyvalue", items = rows }
    end
    if job.output then
      -- The end of a log says what went wrong.
      blocks[#blocks + 1] = { type = "code", title = "Output", code = string.sub(text(job.output), -20000) }
    end

    local labels = { { text = ok and "ok" or "failed", color = ok and "green" or "red" }, "job" }
    if job.seconds then labels[#labels + 1] = text(job.seconds) .. " s" end
    return {
      title = string.match(req.path, "[^/]+$") .. (ok and ": done" or ": failed"),
      labels = labels,
      blocks = blocks,
    }
  end,
}
```

## Send

```bash
curl -m 2 http://127.0.0.1:8000/jobs/export \
  --json '{"ok": true, "seconds": 42, "items": {"orders sent": 1211}}' || true
```

`-m 2` and `|| true` keep your script safe: when Buggregator is off, the script goes on.

To send what a command printed and whether it failed (with [jq](https://jqlang.org/)):

```bash
start=$(date +%s)
status=0
output=$(./export.sh 2>&1) || status=$?
jq -n --arg output "$(printf '%s' "$output" | tail -c 20000)" \
  --argjson ok "$([ $status = 0 ] && echo true || echo false)" \
  --argjson seconds "$(( $(date +%s) - start ))" \
  '{ok: $ok, seconds: $seconds, output: $output}' \
  | curl -m 2 --json @- http://127.0.0.1:8000/jobs/export || true
exit $status
```

From the code of your app: [PHP](/plugins/languages#php), [JavaScript](/plugins/languages#javascript-and-typescript),
[Python](/plugins/languages#python), [Go](/plugins/languages#go), [Java and Kotlin](/plugins/languages#java-and-kotlin),
[Ruby](/plugins/languages#ruby), [C#](/plugins/languages#c).

## The card

A green label `ok` or a red one `failed`, the time, your numbers from `items`, and the end of `output`.

<img src="/images/plugins/job-result.webp" alt="A red card of a failed export with its numbers and output" width="692" height="259" loading="lazy">

## Limits

- **A job that did not start sends nothing,** so there is no card. To notice missed runs, use
  [Cron Monitoring](/config/crons).
- The request is at most 1 MB. The card shows the last 20,000 bytes of `output`.

## Change it

- **More fields.** Add a row for your own field: `rows[#rows + 1] = { "Server", job.server }`.
- **A third state.** Send `"state": "partial"` and choose a yellow label for it.
