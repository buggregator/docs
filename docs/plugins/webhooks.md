---
llms_description: "Webhook of a service Buggregator has no module for (Shopify, a payment provider, your own service) as a card: how to catch one request, let an AI agent write the plugin or start from gitlab.lua. GitLab itself: Ready plugin gitlab inside the server since 2.25.0: POST /api/plugins {\"example\":\"gitlab\"}; with 2.24 save its text from github.com/buggregator/server examples/plugins/gitlab.lua. It takes the header X-Gitlab-Event; pipeline, merge_request, issue, build in detail, others by name. Has a sample to send, how to point the service here, limits (signature is not checked, tunnel for services on the internet), how to change it for another service."
---

# Webhooks of Any Service

**Task:** a service sends webhooks to your app, a hundred lines of JSON each. You want to see what happened in one line.

The example here is GitLab, which is ready inside the server. For another service take its text and change three things:
[what to take, the title and the rows](#change-it).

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

## Turn it on

The plugin `gitlab` is inside the server since `2.25.0`. Press **Turn on** on the page **Plugins**, or run:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "gitlab"}'
```

With server `2.24`, [save](/plugins/#save) [its text](https://raw.githubusercontent.com/buggregator/server/master/examples/plugins/gitlab.lua) as `gitlab`.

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
merge request or an issue has its title. Any other event has its name and the whole JSON.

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

By hand, starting from [the text for GitLab](https://raw.githubusercontent.com/buggregator/server/master/examples/plugins/gitlab.lua):

1. **What to take.** Find what only this service sends: a header or a field. Shopify, for example, names the event in the header
   `X-Shopify-Topic`, so write `headers = { ["x-shopify-topic"] = true }`.
2. **The title.** One line with the outcome: `"Order #" .. req.body.id .. ": paid"`.
3. **The rows.** The few fields you look for. Leave the rest in the `code` block.

The service waits for an answer of its own? Add [`reply`](/config/plugins#answer-the-sender).
