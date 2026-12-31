---
llms_description: "Menu layout, since server 2.21.0: Settings › Menu › Navigation picks one of three layouts of the left menu, stored per browser in localStorage nav_variant (a|b|c, default a; follows the signed-in person with SSO). A «Observe on top»: group Observe with Errors (Sentry), Traces (Sentry), Logs (Monolog or Sentry) from every source, counts capped 999+, SDK groups below. B «By data kind»: groups Your app (Errors, Traces, Logs, Profiles, Dumps, HTTP requests, Function traces, HTML pages, Security reports, Inspector), Messages (Mail, SMS, Broadcast), Sentry extras, Tools (Mock server, Xdebug); the SDK is a source filter on the page (Dumps: Ray / VarDumper switch); /sentry/traces and /sentry/logs redirect to /traces and /logs with source=sentry. C «One Observability screen»: one menu link Observability (/traces) with tabs Errors | Traces | Logs (Traces and Logs share q, service and source; Errors keeps its own filters); at 1280 px and wider a picked trace opens a side panel with its errors and logs (Esc closes, Ctrl/⌘/Shift-click opens the trace page). Since 2.24.0 the panel is in A and B too: button «Show a trace beside the list» on /traces. The layouts exist only in the look Classic (/config/looks). In every layout, since 2.23.0: the last item of the menu shows Live, Paused, Reconnecting or Disconnected; a click or key p pauses live updates on every page at once except Xdebug and the server Metrics page (they stay live), again resumes; while paused the page header shows «Paused · 6 new · Resume»; nothing is lost, the server keeps storing; a page reload resumes. Since 2.24.0 Clear and Delete ask nothing and offer Undo for 8 s (Ctrl/⌘ Z too); favorites stay; Clear on LLM calls asks and has no Undo."
---

# Menu Layout

Errors, traces and logs can come from several SDKs. Example: a log line can come from Monolog, from the Sentry SDK or
from OpenTelemetry. You pick how the left menu groups them: by SDK, by kind of data, or on one screen.

> Available since server `2.21.0`. The layouts are part of the look **Classic**, the default. **Calm** and **Desk** have one menu
> each: see [Looks](./looks.md).

Open **Settings › Menu › Navigation** and pick a layout. The choice is kept in this browser. With
[SSO](./sso.md) on, it follows you to other browsers.

## A · Observe on top

The default. An **Observe** group sits on top of the menu:

- **Errors**: exceptions from the Sentry SDK.
- **[Traces](./traces.md)**: traces from Sentry and OpenTelemetry.
- **[Logs](./logs.md)**: logs from Monolog, Sentry and OpenTelemetry.
- **[LLM calls](./llm-inspector.md)**: calls to language models.
- **[Checks](./test-reports.md#history-of-runs)**: the runs of your tests and linters, since server `2.25.0`.

Errors, traces and logs show how many came in. Below the group, the menu is by SDK:

| Group | Items |
|---|---|
| **Errors & performance** | Sentry, Profiler, Inspector, CSP reports |
| **Dumps** | Ray, HTTP, Var dump, Function traces, HTML pages |
| **Mail & logs** | Mail, SMS, Broadcast, Monolog |
| **Tools** | Mock server, Xdebug (when its proxy is on) |

Pick A when you know which SDK sent what, and want the new sections one click away.

## B · By data kind

The whole menu is grouped by what the data is, not by who sent it:

| Group | Items |
|---|---|
| **Your app** | Errors, Traces, Logs, Checks, Profiles, Dumps, HTTP requests, Function traces, HTML pages, Security reports, Inspector |
| **Messages** | Mail, SMS, Broadcast |
| **Sentry extras** | Metrics, crons, queues, feedback |
| **Tools** | Mock server, Xdebug |

Where a kind has several sources, the SDK becomes a filter on the page. Example: **Dumps** has a **Ray / VarDumper**
switch, and **Logs** has a **Source** filter. A kind with nothing in it is dimmed.

Old links keep working: `/sentry/traces` opens **Traces** with the source **Sentry**, and `/sentry/logs` opens
**Logs** the same way.

Pick B when you think in kinds of data: «show me the logs», whatever wrote them.

## C · One Observability screen

One **Observability** link in the menu opens a screen with three tabs: **Errors | Traces | Logs**. The rest of the
menu stays by SDK. **Checks** is under **Tools** here.

- **Traces** and **Logs** share the search, the service and the source. Example: search `checkout` on **Traces**, switch to
  **Logs**, and the logs are filtered by `checkout` too. A source the other tab does not have is dropped: Monolog
  has no traces.
- On a wide screen (1280 px and more), a click on a trace opens a **panel** on the right instead of a new page. In layouts
  A and B, turn it on with **Show a trace beside the list** at the top of **Traces** (since server `2.24.0`). The panel shows the trace's duration, spans and services, a small waterfall, and the trace's **Errors** and **Logs**.
  - `↑` and `↓` move to the next trace; `Esc` closes the panel.
  - **Open** opens the trace page. So does Ctrl-, ⌘- or Shift-click on a row.
  - **Logs of this trace** opens all its logs on the **Logs** tab, over all time.

Pick C when you go from an error to its trace to its logs many times a day.

## Pause live updates

New events come in by themselves. Since server `2.23.0` one switch stops that for every page at once. Only
**Xdebug** and the server's **Metrics** page stay live. Example: you read one log line while your app writes a hundred
more.

- Press <kbd>p</kbd>, or click **Live**, the last item of the menu. It then says **Paused**.
- While paused, the top of every page shows how much came in: **Paused · 6 new · Resume**.
- Press <kbd>p</kbd> again, or click **Resume**. The new events show up.

Nothing is lost during a pause: Buggregator goes on storing events. Reloading the page ends the pause.

The same menu item says **Reconnecting** or **Disconnected** when the page has no connection to the server. It tries again
by itself.

## Clear and delete

**Clear** at the top of a list and **Delete** on an event ask nothing. The events leave the screen at once, and a line at the
bottom says what is gone, with **Undo**.

- **Undo** stands for 8 seconds. <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Z</kbd> does the same.
- Several deletions in a row share one line: «3 events deleted». One **Undo** brings all of them back.
- After that the events are gone for good. Closing the page ends the wait too.
- Events in **favorites** stay. So do events that come in after your click.
- **Clear** takes all events of the page and the project, also those a filter or a search hides. The line then says so.
- **Clear** on **All events** also deletes the project's Sentry and OpenTelemetry traces, logs and metrics. On the page of one
  type they stay: see [Clearing data](./sentry.md#clearing-data).

Since server `2.24.0`. **Clear** on **LLM calls** is different: it asks first and cannot be undone.

## What does not change

The pages themselves are the same in every layout: the [Traces](./traces.md) list, the trace page and the
[Logs](./logs.md) stream. The layout changes the menu and how you get there. Layout C adds the tabs and the trace
panel; layout B sends the Sentry **Traces** and **Logs** tabs to the shared pages.
