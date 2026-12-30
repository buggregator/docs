---
llms_description: "XHProf profiling integration: Call Graph (since 2.16.0 a Collapse recursion toolbar toggle, remembered in the browser: one node per function instead of foo, foo@1, foo@2 per XHProf recursion level, label like foo (3x, 2 recursive) = calls of all levels and calls from deeper levels, cost of the outermost call, self-loop for direct recursion, a cycle's call back up drawn beside the nodes; API GET /api/profiler/{uuid}/call-graph?recursion=collapsed|levels, default levels, any other value = levels, response field recursion), Flame Graph, Top Functions table, profile comparison. Setup: pecl install xhprof, packages for Laravel (maantje/xhprof-buggregator-laravel), Spiral (spiral/profiler), generic PHP (spiral-packages/profiler). PHP built-in functions (PDOStatement::execute) are not in the profile by default: the client's XhprofDriver sets XHPROF_FLAGS_NO_BUILTINS; to see them pass an own DriverInterface class that calls xhprof_enable(XHPROF_FLAGS_CPU | XHPROF_FLAGS_MEMORY, ...) itself; do not wrap XhprofDriver with other flags: PHP can crash (segfault) when one process has made profiles with both. XHPROF_ENABLED=true (Laravel package, off by default), PROFILER_ENDPOINT (default path /api/profiler/store), Symfony bundle enabled: true, custom client via HTTP auth, X-Buggregator-Event header, or /api/profiler/store endpoint."
---

# XHProf — Performance Profiling

Your app is slow and you don't know why. Memory grows and you can't find the leak. XHProf profiling with
Buggregator lets you see exactly which functions consume CPU, wall time, and memory — without setting up
Blackfire or any paid profiling service. Profile data goes to the same Buggregator where you already see
your exceptions and logs.

Watch introduction video on [YouTube](https://www.youtube.com/watch?v=2QbgjIVnz78).

## Use cases

- **Find slow functions** — the Call Graph and Top Functions table show exactly where time is spent.
- **Detect memory leaks** — track memory allocation per function in long-running workers and daemons.
- **Measure optimizations** — compare two profiler runs side-by-side to verify your changes actually helped.
- **Profile any request** — works with web requests, CLI commands, queue jobs, and any PHP code.
- **All in one place** — profiling data next to exceptions, logs, and dumps in the same dashboard.

Using the Sentry PHP SDK? With the Excimer extension, its profiles show up here too, without XHProf: see
[Sentry Profiles](./sentry-profiles.md).

## Analysis modes

### Call graph

Function calls as a tree. The bar in a node shows its part of the whole. **Longest path** marks the way to the function where
the most is spent; click a node to see its numbers and who calls it. Switch between wall time, CPU, memory and calls above
the graph.

![XHProf call graph](/images/xhprof-callgraph.webp)

#### Collapse recursion

Since server v2.16.0. XHProf records each level of a recursive function as its own function: `foo`, `foo@1`,
`foo@2`, … A deep recursion then fills the graph with a long chain of copies of one function.

Click **Collapse recursion** in the call graph toolbar to show one node per function instead. Example: `foo` that
calls itself two levels deep becomes one node `foo (3x, 2 recursive)`:

- `3x` counts the calls of all levels; `2 recursive` is how many of them came from deeper levels.
- The node costs what its outermost call costs. That cost already includes the deeper levels, so nothing is
  counted twice.
- A function that calls itself gets an arrow from the node back to itself (a loop).
- A cycle through other functions (`a` calls `b`, `b` calls `a` again) gets one arrow back up, drawn beside the
  nodes.

Click the button again to see the levels as XHProf wrote them. The choice is remembered in your browser and applies
to every profile you open.

The same in the API: `GET /api/profiler/{uuid}/call-graph?recursion=collapsed`. Without it, or with any other value,
the graph has a node per level (`recursion=levels`). The answer says which one it is in the field `recursion`:
`"levels"` or `"collapsed"`.

### Flame graph

Tab **Flame**. Stacked function calls showing where time is spent. Useful for spotting repetitive or time-consuming operations.

![XHProf flame graph](/images/xhprof-flamegraph.webp)

### Top functions

Ranked table of the most expensive function calls — CPU time, wall time, memory, and call count.

![XHProf top functions](/images/xhprof-top-functions.webp)

### Profile Comparison

Compare two profiler runs: click **Compare with another** on a profile, or **Compare** on two cards in the list. For each
function, see its own time, its memory and its calls before and after, and the difference: green is less, red is more.

## Setup

### 1. Install the XHProf extension

```bash
pear channel-update pear.php.net
pecl install xhprof
```

### 2. Install the profiler package

#### Laravel

```bash
composer require --dev maantje/xhprof-buggregator-laravel
```

[Package documentation](https://github.com/maantje/xhprof-buggregator-laravel)

#### Spiral Framework

```bash
composer require --dev spiral/profiler:^3.0
```

[Package documentation](https://github.com/spiral/profiler/tree/3.0)

#### Symfony Framework

Please mind, bundle in early development stage - feedback much appreciated

```bash
composer require --dev velpl/buggregator-profiler-bundle:^0.3
```

[Package documentation](https://github.com/velPL/buggregator-profiler-bundle)

#### Any PHP project

```bash
composer require --dev spiral-packages/profiler
```

```php
use SpiralPackages\Profiler\Profiler;
use SpiralPackages\Profiler\DriverFactory;
use SpiralPackages\Profiler\Storage\WebStorage;
use Symfony\Component\HttpClient\NativeHttpClient;

$storage = new WebStorage(
    new NativeHttpClient(),
    'http://127.0.0.1:8000/api/profiler/store',
);

$profiler = new Profiler(
    storage: $storage,
    driver: DriverFactory::detect(),
    appName: 'My app',
    tags: ['env' => 'local'],
);

$profiler->start();

// Your code here

$profiler->end();
```

##### See PHP's own functions

The example above profiles only the functions written in PHP: yours and those of your packages. PHP's built-in
functions, such as `PDOStatement::execute` or `NumberFormatter::__construct`, get no row. Their time counts as the own
time of the function that called them. The reason: the client's XHProf driver starts with the flag
`XHPROF_FLAGS_NO_BUILTINS`.

To see them, give the profiler a driver without that flag:

```php
use SpiralPackages\Profiler\Driver\DriverInterface;
use SpiralPackages\Profiler\Profiler;

final class BuiltinsDriver implements DriverInterface
{
    public function start(array $context = []): void
    {
        // The flags of the client's XhprofDriver, without XHPROF_FLAGS_NO_BUILTINS
        \xhprof_enable(XHPROF_FLAGS_CPU | XHPROF_FLAGS_MEMORY, [
            'ignored_functions' => [
                'xhprof_disable',
                self::class . '::end',
                ...$context[Profiler::IGNORED_FUNCTIONS_KEY] ?? [],
            ],
        ]);
    }

    public function end(): array
    {
        return \xhprof_disable() ?? [];
    }
}
```

Then change one line of the example:

```php
$profiler = new Profiler(
    storage: $storage,
    driver: new BuiltinsDriver(), // was DriverFactory::detect()
    appName: 'My app',
    tags: ['env' => 'local'],
);
```

Example: a function `price()` that creates a `NumberFormatter` on every call. Without the built-in functions you see
that `price()` is slow. With them you see that the time goes to `NumberFormatter::__construct`.

Every call to a built-in function is now recorded too, so code that makes many small ones (`ord`, `trim`) runs much
slower while it is profiled. Compare two profiles only when both were made with the same driver.

The Laravel, Spiral and Symfony packages use the client's driver too, so their profiles have no built-in functions
either. None of them has a setting for it in `.env` or its config file.

### 3. Turn profiling on and set the endpoint

The packages differ here. The Laravel package and the Symfony bundle send nothing until you turn them on.

#### Laravel

Profiling is off by default (`XHPROF_ENABLED` defaults to `false`). Turn it on and set the endpoint:

```dotenv
XHPROF_ENABLED=true
PROFILER_ENDPOINT=http://127.0.0.1:8000/api/profiler/store
```

The profile is named after your app's `APP_NAME`. Turn profiling off when you do not need it: it slows every
request down. The package can also switch it per request with the `X-Xhprof-Enabled` header, see its
[documentation](https://github.com/maantje/xhprof-buggregator-laravel).

#### Spiral Framework

Profiling is on by default (`PROFILER_ENABLE=true`). Set the endpoint and the app name:

```dotenv
PROFILER_ENDPOINT=http://127.0.0.1:8000/api/profiler/store
PROFILER_APP_NAME="My app"
```

#### Symfony Framework

The bundle is off by default. Turn it on in `config/packages/buggregator_profiler.yaml`:

```yaml
buggregator_profiler:
    enabled: true
    application_name: 'My app'
    profiler_url: 'http://127.0.0.1:8000'
```

#### Any PHP project

The endpoint is the second argument of `WebStorage` in the example above.

> In Docker Compose, replace `127.0.0.1` with the Buggregator service name.

## Custom client integration

If you're building a custom profiler client, there are three ways to send data:

- **HTTP auth** — add `profiler` to the URL: `http://profiler@127.0.0.1:8000`
- **Header** — send `X-Buggregator-Event: profiler` or `X-Profiler-Dump: true`
- **Endpoint** — POST to `/api/profiler/store`
