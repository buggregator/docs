---
llms_description: "The result of a cron job, background job, migration, backup or deploy as a card. Ready plugin job inside the server since 2.25.0: POST /api/plugins {\"example\":\"job\"}; with 2.24 save its text from github.com/buggregator/server examples/plugins/job.lua. Data: POST /jobs/<name> {ok (required, true|false), seconds, items, output}. With seconds each run joins the history on the page Checks (/checks). Has a wrapper for shell scripts that sends the exit code and the end of the output, limits. The same call in PHP, JavaScript, Python, Go, Java, Kotlin, Ruby, C#: /plugins/languages."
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

## Turn it on

The plugin `job` is inside the server since `2.25.0`. Press **Turn on** on the page **Plugins**, or run:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "job"}'
```

With server `2.24`, [save](/plugins/#save) [its text](https://raw.githubusercontent.com/buggregator/server/master/examples/plugins/job.lua) as `job`.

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

When the job sends `seconds`, the run also joins the [history](/config/test-reports#history-of-runs) on the page **Checks**, under the name of the job. There you see that the export took
42 seconds last week and takes 5 minutes now. Without `seconds` there is a card and no history.

## Limits

- **A job that did not start sends nothing,** so there is no card. To notice missed runs, use
  [Cron Monitoring](/config/crons).
- The request is at most 1 MB. The card shows the last 20,000 bytes of `output` and the first 400 `items`.

## Change it

Once on, it is [a file of yours](/config/plugins#where-plugins-are-kept): change it or ask your agent to.

- **More fields.** Add a row for your own field: `rows[#rows + 1] = { "Server", job.server }`.
- **A third state.** Send `"state": "partial"` and choose a yellow label for it.
