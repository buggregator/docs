---
llms_description: "Webhook of a service Buggregator has no module for (GitLab, Shopify, a payment provider, your own service) as a card, server 2.24.0+: how to catch one request, let an AI agent write the plugin or copy gitlab.lua. Has the GitLab plugin in full (header X-Gitlab-Event; pipeline, merge_request, others by name), a sample to send, how to point the service here, limits (signature is not checked, tunnel for services on the internet), how to change it for another service."
---

# Webhooks of Any Service

**Task:** a service sends webhooks to your app, a hundred lines of JSON each. You want to see what happened in one line.

The example here is GitLab. For another service change three things: [what to take, the title and the rows](#change-it).

::: tip Ready ones
Stripe, Grafana and GitHub Actions need no text: [turn them on](/config/plugins#ready-plugins). SMS providers such as Twilio
have [a module of their own](/config/sms).
:::

## The data

GitLab names the event in a header, `X-Gitlab-Event`. A pipeline, shortened:

```json
{
  "object_kind": "pipeline",
  "object_attributes": {
    "id": 31, "ref": "main", "status": "failed",
    "url": "https://gitlab.example.com/shop/api/-/pipelines/31"
  },
  "user": {"name": "Anna", "username": "anna"},
  "project": {"path_with_namespace": "shop/api"},
  "builds": [
    {"stage": "build", "name": "image", "status": "success", "duration": 48.2},
    {"stage": "test", "name": "phpunit", "status": "failed", "duration": 131.7}
  ]
}
```

This sample follows the format in the GitLab documentation. It was not sent by a live GitLab.

## The plugin

[Save it](/plugins/#save) as `gitlab`:

```lua
-- gitlab.lua: GitLab webhooks. Pipelines and merge requests in detail, any other event by its name
local colors = { success = "green", merged = "green", failed = "red", running = "blue", opened = "blue" }

return {
  api = 1,
  takes = { method = "POST", headers = { ["x-gitlab-event"] = true }, body = { object_kind = true } },
  parse = function(req)
    local event, about = req.body, req.body.object_attributes or {}
    local state = about.status or about.state

    local title = req.headers["x-gitlab-event"]
    if event.object_kind == "pipeline" then title = "Pipeline #" .. about.id .. ": " .. (state or "?") end
    if event.object_kind == "merge_request" then title = "Merge request !" .. about.iid .. ": " .. about.title end

    local blocks = { { type = "keyvalue", items = {
      { "Project", event.project and event.project.path_with_namespace },
      { "Branch", about.ref or about.source_branch or event.ref },
      { "Author", event.user and event.user.name or event.user_name },
      { "Link", about.url },
    } } }

    if event.builds then
      local rows = {}
      for i, job in ipairs(event.builds) do
        rows[i] = { job.stage, job.name, job.status, job.duration and string.format("%.0f s", job.duration) }
      end
      blocks[2] = { type = "table", title = "Jobs", columns = { "Stage", "Job", "Status", "Time" }, rows = rows }
    else
      blocks[2] = { type = "code", title = "Everything", language = "json", code = json.encode(event) }
    end

    local labels = { "gitlab" }
    if state then labels[2] = { text = state, color = colors[state] or "gray" } end
    return { title = title, labels = labels, blocks = blocks }
  end,
}
```

## Send

Put the sample into `pipeline.json` and send it:

```bash
curl http://127.0.0.1:8000/webhooks/gitlab -H 'X-Gitlab-Event: Pipeline Hook' --json @pipeline.json
```

Then give the service the address of Buggregator as the webhook URL. Any path will do.

- **The service runs in the same Docker network:** `http://buggregator:8000/webhooks/gitlab`.
- **The service is on the internet:** it cannot reach your computer. You need a tunnel. Whoever knows its address can
  send to Buggregator and open it, so close it when you are done.

## The card

The number of the pipeline and how it ended, a red or green label with its state, the project, the branch, the author, and a table of the jobs. A
merge request has its title. Any other event has its name and the whole JSON.

<img src="/images/plugins/webhook-gitlab.webp" alt="A card of a failed GitLab pipeline with its jobs" width="692" height="351" loading="lazy">

## Limits

- The plugin does not check the signature or the secret token of the service.
- Your app does not get the webhook, only Buggregator does. [Replay](/config/http-dumps) sends a request that came as an HTTP dump
  on to your app.
- A webhook with a user name and password in its address (Basic Auth) does not reach plugins:
  [why](/config/plugins#no-card-and-no-error).
- The JSON is at most 1 MB.

## Change it

Easiest is to let your agent do it: send one webhook, open it, press **Make a card** and give the sentence to the agent.
[The page for agents](/plugins/for-agents) has all it needs.

By hand:

1. **What to take.** Find what only this service sends: a header or a field. Shopify, for example, names the event in the header
   `X-Shopify-Topic`, so write `headers = { ["x-shopify-topic"] = true }`.
2. **The title.** One line with the outcome: `"Order #" .. req.body.id .. ": paid"`.
3. **The rows.** The few fields you look for. Leave the rest in the `code` block.

The service waits for an answer of its own? Add [`reply`](/config/plugins#answer-the-sender).
