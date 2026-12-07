---
llms_description: "Sentry profiles (since server [version: to fill]): the Sentry PHP SDK with the Excimer extension sends a profile envelope item (format v1, sampled) with each sampled transaction; Buggregator turns it into an ordinary profiler event (Call Graph, Flame Graph, Top Functions). Setup: pecl install excimer, traces_sample_rate + profiles_sample_rate (Laravel SENTRY_TRACES_SAMPLE_RATE / SENTRY_PROFILES_SAMPLE_RATE). Only the sampled v1 `profile` item (tested with the PHP SDK; profile_chunk of continuous profiling dropped). Only when the profiler module is enabled (CLIENT_SUPPORTED_EVENTS / modules); off = profile items dropped. Wall time only: cpu/mu/pmu are 0, ct = samples; each sample counts for the time until the next one (last: the mean interval); main() root; recursion named fn, fn@1. Only the transaction's active thread; fewer than 2 samples = no event; only the first profile item per envelope; an envelope that also has an error event keeps the error and drops the profile. Payload: source sentry, sampled true, period_ns, samples, trace_id, transaction_id, transaction; tags sentry.trace_id, sentry.transaction_id, environment, release, platform. GET /api/sentry/traces/{traceId} transaction.profile_uuid (null without a profile or when its event was deleted). UI: «Profile» link in the trace header; profiler page note «Sampled by Sentry: wall time only · N samples, one every X ms» with «Open trace»; stats Samples and Wall time; no metric switch; Top Functions hides CPU and memory, calls column named Samples; feed card label sentry."
---

# Sentry Profiles

The Sentry PHP SDK can profile every traced request with the Excimer extension. Since server
[version: to fill], Buggregator shows these profiles in its profiler, next to the trace of the same request.
You get a call graph without installing XHProf.

## How it works

Excimer looks at your PHP code about every 10 ms and writes down which functions are running. Each look is
a **sample**. The SDK sends the samples to Buggregator together with the transaction of the request.

Buggregator turns them into a profiler event. Example: `fib()` is on the stack in 60 of 100 samples taken
10 ms apart. The profiler then shows about 600 ms of wall time for `fib()` and 60 as its sample count.

## Setup

### 1. Install the Excimer extension

```bash
pecl install excimer
```

In a Docker image based on `php`:

```dockerfile
RUN pecl install excimer && docker-php-ext-enable excimer
```

### 2. Turn on traces and profiles in the Sentry SDK

Point the DSN at Buggregator as in [Sentry](./sentry.md#configuration). Then set both sample rates. A profile
is sent only for a transaction that is sampled too.

```php
\Sentry\init([
    'dsn' => 'http://sentry@127.0.0.1:8000/1',
    'traces_sample_rate' => 1.0,
    'profiles_sample_rate' => 1.0,
]);
```

In Laravel (`sentry/sentry-laravel`):

```dotenv
SENTRY_LARAVEL_DSN=http://sentry@127.0.0.1:8000/1
SENTRY_TRACES_SAMPLE_RATE=1.0
SENTRY_PROFILES_SAMPLE_RATE=1.0
```

`1.0` profiles every request. That is fine on your machine; lower it on a shared server.

### 3. Keep the profiler module on

Buggregator keeps the profiles only while the **profiler** module is on. It is on by default. If you list
modules in `CLIENT_SUPPORTED_EVENTS` (see [Disabling Modules](./server.md#disabling-modules)), keep both
`sentry` and `profiler`. Without `profiler`, profiles are dropped and traces work as before.

## Where you see it

- **Events feed.** Each profile is a profiler card, marked `sentry`. It shows the transaction name as the app
  name, e.g. `GET /report`.
- **Trace page.** A trace with a profile has a **Profile** link in its header. It opens the profile.
- **Profiler page.** A note on top says **Sampled by Sentry: wall time only**, with the number of samples and
  how often they were taken, e.g. «120 samples, one every 10.1 ms». **Open trace** goes back to the trace.

The [Call Graph, Flame Graph and Top Functions](./xhprof.md#analysis-modes) work as for XHProf, with these
differences:

- Only wall time is measured. CPU and memory are not shown.
- The call count is the number of samples. Top Functions names that column **Samples**.
- The Call Graph and Flame Graph have no metric switch: wall time is the only metric.

## Limits

- **Sampled, not exact.** A function that runs for less than one sample interval (about 10 ms) may not show
  up at all. Run the code longer or more often to see it.
- **One thread.** Only the samples of the transaction's own thread are kept.
- **Short requests.** A profile with fewer than two samples is dropped.
- **Errors win.** An envelope that holds both an error and a profile shows the error; the profile is dropped.
  The PHP SDK sends errors and transactions in separate envelopes, so this is rare.
- **Format.** Only the sampled profile format v1 (the `profile` item). Tested with the Sentry PHP SDK.
  Continuous profiling (the `profile_chunk` item) is not read.

## API

`GET /api/sentry/traces/{traceId}` returns `transaction.profile_uuid`: the UUID of the profiler event, or
`null` when the transaction has no profile or the profile was deleted. Open it with `GET /api/event/{uuid}`.

The profiler event payload has, besides the usual profiler fields:

| Field | Meaning |
|---|---|
| `source` | `sentry` |
| `sampled` | `true` |
| `samples` | number of samples |
| `period_ns` | mean time between samples, in nanoseconds |
| `trace_id`, `transaction_id`, `transaction` | the transaction the profile belongs to |

Tags: `sentry.trace_id`, `sentry.transaction_id`, and `environment`, `release`, `platform` when the SDK sends
them.
