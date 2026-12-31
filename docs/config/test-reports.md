---
llms_description: "Reports of tests and linters as event cards, since server 2.24.0: one run = one card (event type plugin). Two ready Lua plugins inside the server, off until turned on: reports (JUnit XML, Checkstyle XML, SARIF over HTTP; also TeamCity over TCP port 4010) and eslint (ESLint's own JSON). Turn on: page Plugins → Ready plugins → Turn on; POST /api/plugins {\"example\":\"reports\"}; MCP plugin_save with example. Send over HTTP, works in Docker with no extra port: curl --data-binary @report.xml http://127.0.0.1:8000/reports/<name>, one path segment, the name becomes a label. PHPUnit by itself: vendor/bin/phpunit --log-junit socket://127.0.0.1:4010 (publish 4010 in Docker; PHPUnit exits with 1 when nobody listens there even if all tests pass, so not in CI). PHPStan --error-format=checkstyle, PHP_CodeSniffer --report=checkstyle, pytest --junitxml, Vitest --reporter=junit, node --test-reporter=junit, Ruff --output-format sarif. ESLint: npx eslint -f json . | curl --json @- http://127.0.0.1:8000/reports/eslint (exactly this path, plugin eslint). Project: header X-Buggregator-Project. Card of tests: counts, time, first 20 failures in full, 400 more in a table, 10 slowest, skipped; of a linter: problems by rule, first 400. SARIF of security scanners (Semgrep, Trivy) has a card of its own, the worst first, since 2.25.0: /plugins/security-scanners. Limits: XML over HTTP 4 MB and 100,000 elements, SARIF 4 MB (1 MB before 2.25.0), ESLint JSON 1 MB, port 1 MB. History since 2.25.0: page Checks (/checks) keeps the numbers of every run, also after the cards are cleared: red or green, what changed since the run before, charts of failures and time; the newest 500 runs of a check, 10,000 in all, in the database (in memory by default: gone at a restart). A check = project + plugin + series, e.g. «shop: PHPStan» from /reports/shop. A plugin turned on in 2.24.0 makes no history until refreshed: button on Checks, or POST /api/plugins {"example":"reports","overwrite":true}. API: GET /api/plugin-series, /api/plugin-series/runs, DELETE /api/plugin-series, see /config/plugins#history-api. A report that cannot be read stays an http-dump with plugin_error."
---

# Test and Linter Reports

Run your tests or a linter, and the result comes to Buggregator as one card: how many tests failed, which ones, why, and how
long it took. It works for PHPUnit, Pest, pytest, Vitest, PHPStan, ESLint and any tool that writes one of the
[known formats](#formats).

Example: 3 of 11 tests fail. The card says «Shop: 3 of 11 tests failed» and shows the message of each of the three.

Available since server `2.24.0`. Since `2.25.0` the page **Checks** also shows [how the runs changed over time](#history-of-runs).

## Turn it on

Two [plugins](/config/plugins) do the work. They are inside the server, you only turn them on:

- `reports` for tests and most linters;
- `eslint` for ESLint.

Open the page **Plugins** (`/plugins`), find them under **Ready plugins** and press **Turn on**.

The same from a terminal:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports"}'
curl http://127.0.0.1:8000/api/plugins --json '{"example": "eslint"}'
```

Or tell your [AI agent](/config/mcp): «Turn on the ready plugins `reports` and `eslint` in Buggregator».

::: warning Docker
Without a volume, plugins go away with the container. See [how to keep them](/config/plugins#docker).
:::

::: tip Turned them on in server 2.24?
They go on making cards, but keep no history. [Refresh them](#from-2-24) once.
:::

`curl --json` needs curl 7.82 or newer. With an older one write `-H 'Content-Type: application/json' -d` instead.

## Send a report

Write the report to a file and send it to `/reports/<name>`. The name is yours, for example the name of the app. It becomes
a label on the card.

### Tests

::: code-group

```bash [PHPUnit]
vendor/bin/phpunit --log-junit report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

```bash [pytest]
pytest --junitxml=report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

```bash [Vitest]
npx vitest run --reporter=junit --outputFile=report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

```bash [Node.js]
node --test --test-reporter=junit > report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

:::

Go, Java, Kotlin, Ruby, C# and more tools: [commands by language](/plugins/languages).

### Linters

::: code-group

```bash [PHPStan]
vendor/bin/phpstan analyse src --no-progress --error-format=checkstyle \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop
```

```bash [PHP_CodeSniffer]
vendor/bin/phpcs --report=checkstyle src \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop
```

```bash [ESLint]
npx eslint -f json . | curl --json @- http://127.0.0.1:8000/reports/eslint
```

```bash [Ruff]
ruff check --output-format sarif . \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop
```

:::

ESLint needs exactly the path `/reports/eslint` and the plugin `eslint`.

Tools that run in a container of the same Docker network use the service name:
`http://buggregator:8000/reports/shop`.

To put the card into a [project](/config/projects), add `-H 'X-Buggregator-Project: shop'` to `curl`.

### PHPUnit without curl

PHPUnit can send the report by itself, to the port `4010` of the plugin `reports`:

```bash
vendor/bin/phpunit --log-junit socket://127.0.0.1:4010
```

- **Buggregator in Docker:** publish the port when you start the container, `-p 127.0.0.1:4010:4010`.
  [More about ports](/config/plugin-ports#docker).
- **PHPUnit in a container of the same network:** `socket://buggregator:4010`, nothing to publish.

::: warning Not in CI and not in `phpunit.xml`
When nobody listens on the port, PHPUnit exits with `1`, even if all tests pass. Where Buggregator may be off, use the
[file and `curl`](#in-ci).
:::

There is no path here, so these cards have no label with your name. They always go to the project `default`.

### In CI

Turn the plugin on, send the file after the tests, and let only the tests decide whether the job is green:

```bash
status=0
vendor/bin/phpunit --log-junit report.xml || status=$?
curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports"}' || true
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop || true
exit $status
```

In a fresh container the plugin is off, so the script turns it on each time. When it is on already, the answer is an error `409`,
and nothing changes.

[Use in CI](/guides/ci) shows how to start Buggregator next to the job. Its examples name an older image: reports need `2.24.0`
or newer. Such a container goes away with the job, and its cards too. To look at them later, put the address of a Buggregator
that keeps running in place of `127.0.0.1:8000`. The [history](#history-of-runs) needs that too: a fresh container has none.

## What the card shows

The cards are in the feed and under **Dumps › Plugins**.

**Tests**

- a green or red label (yellow when no test ran), the number of tests, passed, failed and skipped, and the time;
- the first 20 failures with their messages, and up to 400 more in a table;
- the 10 slowest tests, from 10 ms up;
- up to 100 skipped tests, with the reason if the report has it. PHPUnit writes no reason into JUnit XML; its TeamCity
  report has it: `--log-teamcity socket://127.0.0.1:4010`.

The title begins with the name of the test suite, when the run has only one.

**Linters**

- the number of problems by level: errors, warnings;
- which rules are broken most often;
- the first 400 problems: file and line, message, rule.

**Security scanners** such as Semgrep and Trivy have a card of their own since `2.25.0`, [the worst first](/plugins/security-scanners).

Each run is a card of its own. To compare runs, open the page **Checks**.

## History of runs

Since server `2.25.0`. The page **Checks** (`/checks`) answers three questions: what is red now, what changed since the last run,
and does it get slower? Example: PHPStan had 12 errors yesterday and has 9 now. The page says «3 fewer than the run before.»

<img src="/images/checks.webp" alt="The page Checks: three checks on the left, the runs of ESLint with a chart on the right" width="1400" height="972" loading="lazy">

### The first run

1. Open **Checks** in the menu. While there are no runs, the page helps you to start.
2. Press **Turn on**. This turns on the plugin `reports`.
3. Pick your tool and copy the command. The address of your Buggregator is already in it. Or pick **AI agent** and give the text
   to your agent.
4. Run it. The run shows up by itself.

You have sent reports as [described above](#send-a-report)? Then there is nothing more to do.

### What the page shows

On the left are your checks, each with its last result and a strip of the runs before it. A check is one thing you run again and
again, for example PHPStan of the project `shop`. Pick one to see:

- **the last result** and what changed since the run before, for how many runs it is not red, or when it was green last;
- **what failed**, as long as the card of that run is there. **Copy for your AI agent** gives the same as a text that asks the agent
  to fix it;
- **charts** of the last 30 or 100 runs, from the second run on: failed tests and the time; for linters the errors. Click a bar to see that
  run;
- **all runs** in a table, each with a link to its card.

A run is red when a test failed or a linter found an error. A linter that found only warnings is yellow.

### Which runs belong together

The name in the address and the name of the tool make a check: PHPStan sent to `/reports/shop` is `shop: PHPStan`. For tests, the
name of the test suite stands in place of the tool, when the run has only one. So:

- **Send always the same way.** Another name in the address starts a new history. So does the port `4010`: it knows no
  name, and the check is only `PHPStan`.
- **Two projects with ESLint** come to the same address and share one history. Keep them apart with the header
  `X-Buggregator-Project`: each [project](/config/projects) has checks of its own.

### How long it is kept

- The newest 500 runs of a check, and 10,000 runs in all.
- **Clear**, **Delete** and the [retention](/config/server#retention) take away the cards, not the history. The numbers stay, what failed
  goes with the card.
- The history is in the [database](/config/database). By default the database is in memory, and a restart empties it. To keep the
  history, use a database file.
- The bin at the top right deletes the history of one check. Its cards stay.

A report that could not be read is no run. The page says that one came, once the plugin has at least one run. Is your very first
report missing? See [No card?](#no-card).

### Turned on in 2.24 {#from-2-24}

A plugin you turned on is a file of yours, and an update of the server does not change it. The text from `2.24.0` makes cards and no
history. Take the new one, once for each plugin:

- on the page **Checks**, press **Refresh the plugin**;
- or from a terminal:

  ```bash
  curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports", "overwrite": true}'
  curl http://127.0.0.1:8000/api/plugins --json '{"example": "eslint", "overwrite": true}'
  ```

The history begins with the next run. The old text stays among the plugin's versions.

**You changed the plugin?** Then the page does not offer to replace it, and your text stays. Add the
[two fields for a history](/config/plugins#history) to it yourself, or ask your agent to. The command above replaces your changes too.

### Other checks

The ready plugins [`coverage`](/plugins/coverage), [`k6`](/plugins/load-test) and [`job`](/plugins/job-result) keep a history on the same
page, and [security scanners](/plugins/security-scanners) do too. So can [a plugin of your own](/config/plugins#history).

## Formats

| Format | Over HTTP | Over port `4010` | Who writes it |
|--------|-----------|------------------|---------------|
| JUnit XML | yes | yes | most test tools |
| Checkstyle XML | yes | yes | PHPStan, PHP_CodeSniffer and other linters |
| SARIF | yes | yes | Ruff and other linters, Semgrep, Trivy |
| TeamCity | no | yes | `phpunit --log-teamcity socket://127.0.0.1:4010` |
| ESLint JSON | yes, plugin `eslint` | no | `eslint -f json` |

Checkstyle XML does not name the tool that wrote it. The plugin tells PHPStan and PHP_CodeSniffer by their rules and calls
the others «Linter».

Something is missing on the card? A plugin is a text file: [change it](/config/plugins#where-to-see-it) or ask your agent to.

## Limits

| What | Limit |
|------|-------|
| XML over HTTP | 4 MB and 100,000 elements |
| SARIF over HTTP | 4 MB, before `2.25.0` 1 MB |
| ESLint JSON | 1 MB |
| Anything over the port | 1 MB |
| Time to read one report | half a second |

For scale: a report of 20,000 passed tests is about 3.4 MB and fits. For a large run use HTTP, not the port.

## No card?

Over HTTP a report is never lost: without a card it is an [HTTP dump](/config/http-dumps).

| What you see | Why |
|--------------|-----|
| An HTTP dump without `plugin_error` | The plugin is off, the report is over the size limit, or the path is not `/reports/<name>` with one name. Or the body is not clean XML or JSON: a cut SARIF or ESLint report, or a line of other text before the report |
| `the body: xml: …` | The words after it say what is wrong. The XML is cut or broken, often because the tool stopped before it finished the file; or it has `over 100000 elements` |
| `ran longer than 500ms` | The report is too large to read in time. Send it in parts, for example one test suite at a time |
| `not a report this plugin knows` | The format is not in [the table](#formats). For ESLint: the plugin `eslint` is off, or the path is not `/reports/eslint` |
| A card «could not read a message» | The same for the port: its text says what is wrong, for example `the message is over 1024 KB` |
| The card is there, but nothing on the page **Checks** | The plugin has the text of server `2.24.0`: [refresh it](#from-2-24). Or you changed it, and it has no [`series`](/config/plugins#history) |
| PHPUnit says `Cannot open socket` | The plugin `reports` is off, or the port is [not published](/config/plugin-ports#docker) |
