---
llms_description: "Start here for what Lua plugins of Buggregator can do (server 2.24.0+): a table of tasks, each with its page. Ready plugins, one call to turn on: test runs (JUnit XML of any language), linters (Checkstyle, SARIF), security scanners (Semgrep, Trivy), ESLint, Stripe, Grafana, GitHub Actions, syslog, SMS over SMPP; since 2.25.0 also result of a cron job or background job, report of an AI agent, test coverage (Cobertura), k6 load test, GitLab. Plugin texts to copy: webhook of an unknown service, Telegram bot, computed answer in place of an API, binary protocol of a device. Commands for PHP, JavaScript, Python, Go, Java, Kotlin, Ruby, C#: /plugins/languages. History of runs since 2.25.0: page Checks (/checks), /config/test-reports#history-of-runs. Agents writing a plugin: /plugins/for-agents."
---

# What to Do with Plugins

A [plugin](/config/plugins) turns data that a program sends into a readable card. Example: a night job sends
`{"ok": false, "output": "…"}`, and you see a red card «export: failed» with the end of its log.

Find your task in the tables. Each page has all you need: the data, the plugin, the command and the card.

Available since server `2.24.0`.

::: tip Are you an AI agent?
Read [Write a plugin: instructions for AI agents](/plugins/for-agents). You need no other page.
:::

## Turn on a ready plugin

These are inside the server. Press **Turn on** on the page **Plugins**, or run
`curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports"}'` with the name from the table.

`job`, `agent-report`, `coverage`, `k6` and `gitlab` are inside since `2.25.0`; their pages say what to do with `2.24`.

| Task | Plugin | How to |
|------|--------|--------|
| See a test run as one card, in any language | `reports` | [Test and linter reports](/config/test-reports), [commands by language](/plugins/languages) |
| See what a linter found | `reports`, for ESLint `eslint` | [Test and linter reports](/config/test-reports#linters), [commands by language](/plugins/languages) |
| See how test, linter and other runs change over time | `reports`, `eslint`, `coverage`, `k6`, `job` | [History of runs](/config/test-reports#history-of-runs), since `2.25.0` |
| Know how a cron job, a migration or a deploy ended | `job` | [Result of a background job](/plugins/job-result) |
| Get a report from an AI agent when it is done | `agent-report` | [Report of an AI agent](/plugins/agent-report) |
| Read what Semgrep or Trivy found, the worst first | `reports` | [Security scanners](/plugins/security-scanners) |
| See which lines no test runs | `coverage` | [Test coverage](/plugins/coverage) |
| See whether a load test kept its limits | `k6` | [k6 load test](/plugins/load-test) |
| Read webhooks of GitLab | `gitlab` | [Webhooks of any service](/plugins/webhooks) |
| Read webhooks of Stripe, Grafana alerts, GitHub Actions | `stripe`, `grafana`, `github-actions` | [Ready plugins](/config/plugins#ready-plugins) |
| Read syslog | `syslog` | [Plugins with a port](/config/plugin-ports#ready-examples) |
| Catch SMS that go to a provider over SMPP | `smpp` | [Plugins with a port](/config/plugin-ports#ready-examples) |

## Copy a plugin and make it yours

These are texts to start from. Save one, send the example, then change it to fit your data.

| Task | How to |
|------|--------|
| Read webhooks of a service Buggregator does not know | [Webhooks of any service](/plugins/webhooks), with GitLab as the example |
| See and answer messages to a Telegram bot | [Telegram bot](/plugins/telegram) |
| Answer in place of an API, with an answer that depends on the data | [Computed answer](/plugins/computed-answer) |
| Read the bytes of a device | [Protocol of a device](/plugins/device-protocol) |

## Save a plugin text {#save}

Copy the text from the page into a file, for example `telegram.lua`. Then do one of these:

- **Give it to your agent:** «Save this plugin in Buggregator as `telegram`».
- **Put the file** into the [plugins folder](/config/plugins#where-plugins-are-kept).
- **Send it** from a terminal (with [jq](https://jqlang.org/)):

  ```bash
  jq -n --rawfile source telegram.lua '{name: "telegram", source: $source, overwrite: true}' \
    | curl --json @- http://127.0.0.1:8000/api/plugins
  ```

It works from the next request. In Docker, [keep the plugins on a volume](/config/plugins#docker).

`curl --json` needs curl 7.82 or newer. With an older one write `-H 'Content-Type: application/json' -d` instead.

## Good to know

- **Programs in the same Docker network** send to the service name: `http://buggregator:8000/jobs/export`.
- **To put a card into a [project](/config/projects)**, send the header `X-Buggregator-Project: shop`.
- **No card came?** Nothing is lost: the request is an [HTTP dump](/config/http-dumps). See
  [why](/config/plugins#when-a-plugin-fails).
- **To follow a number over time,** for example the rows of an import, a plugin of yours can [keep a history](/config/plugins#history).
- **What a plugin cannot do:** read earlier events, show pages of its own, read a file over
  [the limits](/config/plugins#limits), or notice that a job did not start.
