---
llms_description: "Looks of the UI, since server 2.24.0: Settings › Appearance › Look picks one of three: Classic (default), Calm (preview), Desk (preview). Changes at once, no reload; back = pick Classic. Events, filters, URLs and the API are the same in every look. Stored per browser; follows the signed-in person with SSO. Classic: collapsible left menu, menu layouts A/B/C (/config/navigation). Calm: one left menu, Observe on top (Errors, Traces, Logs, Metrics, «Crons, queues», LLM calls), below «Events by type» in two columns (Mail, SMS, HTTP, Ray, Dumps, HTML, Monolog, Broadcast, Profiler, Inspector, CSP, Fn traces, Mock API); mail and proxy rules behind a button in the page header. Desk: a line of words on top (Stream, Errors, Traces, Logs, Metrics, Mail, SMS, HTTP, Dumps, LLM, Profiles, Jobs, Broadcast, Inspector, CSP, Mock), only for data that is there; list on the left, the open request on the right. Desk keys: j/k next/previous, e next error not opened, n show new events, w wide list, [ and ] sections of the open event, 0-9 words of the line. Calm and Desk have no Navigation (A/B/C) and no Pin header setting, Desk also no Event counts."
---

# Looks: Classic, Calm, Desk

Buggregator can look three ways. You pick one in Settings, and the page changes at once. Your events, filters and
links stay the same: a look only changes where things stand.

> Available since server `2.24.0`. **Classic** is the default. **Calm** and **Desk** are previews: they work, and they
> still change.

## Pick a look

1. Open **Settings › Appearance › Look**.
2. Click **Classic**, **Calm** or **Desk**.

To go back, click **Classic** in the same place.

![The choice of the look in Settings](/images/looks.webp)

The choice is kept in this browser. With [SSO](./sso.md) on, it follows you to other browsers.

## Classic

Buggregator as you know it: the menu on the left, the feed or a page on the right. The menu can be narrow or wide, and
has three layouts: see [Menu Layout](./navigation.md).

![Classic: the menu on the left, the feed on the right](/images/look-classic.webp)

## Calm

The same pages, redrawn, with one menu:

- **Observe** on top: Errors, Traces, Logs, Metrics, Crons and queues, LLM calls, Checks.
- **Events by type** below, in two columns: Mail, SMS, HTTP, Ray, Dumps and the rest. A type with events says how many.
- The rules for mail and for the proxy are behind a button at the top of the **Mail** and **HTTP** pages.

![Calm: Observe and Events by type in the menu](/images/look-calm.webp)

Pick Calm when you want every section in sight.

## Desk

The list stands on the left, and what you open from it on the right. You go through events without leaving the list.

- **One line of words on top** is the menu: Stream (all events), Errors, Traces, Logs, Mail and so on. A word stands there
  once Buggregator has such data. Example: with no SMS stored, **SMS** waits behind a button at the end of the line. **Mock** and **Checks** are always there. Words that do not
  fit are under **More**.
- **The whole request in one place.** Open an error of a request with a trace, and tabs lead to its trace, logs,
  queries, HTTP calls and mail.

![Desk: the list of errors on the left, one request on the right](/images/look-desk.webp)

Desk has keys of its own:

| Key | What it does |
|---|---|
| <kbd>j</kbd> / <kbd>k</kbd> | the next / previous event |
| <kbd>e</kbd> | the next error you have not opened |
| <kbd>n</kbd> | show the new events |
| <kbd>w</kbd> | the list alone, wide; again: beside the open event |
| <kbd>[</kbd> / <kbd>]</kbd> | the previous / next section of the open event |
| <kbd>0</kbd>–<kbd>9</kbd> | the words of the line on top, from the left |

Press <kbd>?</kbd> for the whole list.

Pick Desk when you go from one failed request to the next.

## Names in the menu

A few sections have shorter names in Calm and Desk:

| Classic | Calm | Desk |
|---|---|---|
| All events | All events | Stream |
| Var dump | Dumps | Dumps, tab **Dump** |
| Ray | Ray | Dumps, tab **Ray** |
| HTML pages | HTML | Dumps, tab **HTML** |
| Profiler | Profiler | Profiles |
| Function traces | Fn traces | Profiles, tab **Functions** |
| Sentry › Crons, Queues | Crons, queues | Jobs |
| CSP reports | CSP | CSP |
| LLM calls | LLM calls | LLM |
| Mock server | Mock API | Mock |

These docs use the names of Classic.

## What is different in Settings

- **Menu › Navigation** (layouts A, B and C) and **Appearance › Pin header** are there only in Classic.
- **Appearance › Event counts** is there in Classic and Calm. The menu of Desk marks only what is new.
