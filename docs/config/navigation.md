---
llms_description: "Menu layout, since server 2.21.0: Settings › Menu › Navigation picks one of three layouts of the left menu, stored per browser in localStorage nav_variant (a|b|c, default a; follows the signed-in person with SSO). A «Observe on top»: group Observe with Errors (Sentry), Traces (Sentry), Logs (Monolog or Sentry) from every source, counts capped 999+, SDK groups below. B «By data kind»: groups Your app (Errors, Traces, Logs, Profiles, Dumps, HTTP requests, Function traces, HTML pages, Security reports, Inspector), Messages (Mail, SMS, Broadcast), Sentry extras, Tools (Mock server, Xdebug); the SDK is a source filter on the page (Dumps: Ray / VarDumper switch); /sentry/traces and /sentry/logs redirect to /traces and /logs with source=sentry. C «One Observability screen»: one menu link Observability (/traces) with tabs Errors | Traces | Logs (Traces and Logs share q, service and source; Errors keeps its own filters); at 1280 px and wider a picked trace opens a side panel with its errors and logs (Esc closes, Ctrl/⌘/Shift-click opens the trace page). In every layout, since 2.23.0: the last item of the menu shows Live, Paused, Reconnecting or Disconnected; a click or key p pauses live updates on every page at once except Xdebug and the server Metrics page (they stay live), again resumes; while paused the page header shows «Paused · 6 new · Resume»; nothing is lost, the server keeps storing; a page reload resumes."
---

# Menu Layout

Errors, traces and logs can come from several SDKs. Example: a log line can come from Monolog, from the Sentry SDK or
from OpenTelemetry. You pick how the left menu groups them: by SDK, by kind of data, or on one screen.

> Available since server `2.21.0`.

Open **Settings › Menu › Navigation** and pick a layout. The choice is kept in this browser. With
[SSO](./sso.md) on, it follows you to other browsers.

## A · Observe on top

The default. An **Observe** group sits on top of the menu:

- **Errors**: exceptions from the Sentry SDK.
- **[Traces](./traces.md)**: traces from Sentry and OpenTelemetry.
- **[Logs](./logs.md)**: logs from Monolog, Sentry and OpenTelemetry.

Each item shows how many came in. Below the group, the menu is by SDK, as before: Sentry, Ray, VarDumper, SMTP…

Pick A when you know which SDK sent what, and want the new sections one click away.

## B · By data kind

The whole menu is grouped by what the data is, not by who sent it:

| Group | Items |
|---|---|
| **Your app** | Errors, Traces, Logs, Profiles, Dumps, HTTP requests, Function traces, HTML pages, Security reports, Inspector |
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
menu stays by SDK.

- **Traces** and **Logs** share the search, the service and the source. Example: search `checkout` on **Traces**, switch to
  **Logs**, and the logs are filtered by `checkout` too. A source the other tab does not have is dropped: Monolog
  has no traces.
- On a wide screen (1280 px and more), a click on a trace opens a **panel** on the right instead of a new page. The
  panel shows the trace's duration, spans and services, a small waterfall, and the trace's **Errors** and **Logs**.
  - `↑` and `↓` move to the next trace; `Esc` closes the panel.
  - **Open full trace →** opens the trace page. So does Ctrl-, ⌘- or Shift-click on a row.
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

## What does not change

The pages themselves are the same in every layout: the [Traces](./traces.md) list, the trace page and the
[Logs](./logs.md) stream. The layout changes the menu and how you get there. Layout C adds the tabs and the trace
panel; layout B sends the Sentry **Traces** and **Logs** tabs to the shared pages.
