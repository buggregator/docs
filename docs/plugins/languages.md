---
llms_description: "Commands by language to send test runs, linter findings, coverage and your own results to Buggregator plugins (server 2.24.0+). PHP: PHPUnit, Pest, PHPStan, PHP_CodeSniffer. JavaScript and TypeScript: Vitest, Jest (jest-junit), node --test, ESLint. Python: pytest, Ruff. Go: gotestsum, golangci-lint. Java and Kotlin: Maven, Gradle (JUnit XML files), Checkstyle. Ruby: RSpec (rspec_junit_formatter), RuboCop. C#: dotnet test (JunitXml.TestLogger), compiler warnings as SARIF. Each has a few lines of code that POST a result to /jobs/<name>."
---

# Commands by Language

Every language has the same three steps: a tool writes a report into a file, `curl` sends the file, you see a card. Buggregator
needs nothing in your project.

First, once:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports"}'
```

This turns on the ready plugin `reports`. What its card shows and why a card may be missing: [Test and linter
reports](/config/test-reports).

- `shop` in the address is your own name. It becomes a label on the card.
- A program in the same Docker network sends to `http://buggregator:8000`.
- In CI, [let only the tests decide](/config/test-reports#in-ci) whether the job is green.

The part «A result from code» sends a small JSON to the plugin `job`. [Turn it on](/plugins/job-result) first.

## PHP

**Tests** with PHPUnit. For Pest write `vendor/bin/pest`:

```bash
vendor/bin/phpunit --log-junit report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

**Linters:**

```bash
vendor/bin/phpstan analyse src --no-progress --error-format=checkstyle \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop

vendor/bin/phpcs --report=checkstyle src \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop
```

**A result from code:**

```php
file_get_contents('http://127.0.0.1:8000/jobs/export', false, stream_context_create(['http' => [
    'method' => 'POST',
    'header' => 'Content-Type: application/json',
    'content' => json_encode(['ok' => true, 'seconds' => 42, 'items' => ['orders sent' => 1211]]),
    'timeout' => 2,
]]));
```

## JavaScript and TypeScript

**Tests** with Vitest:

```bash
npx vitest run --reporter=junit --outputFile=report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

With Jest, which needs the package `jest-junit`:

```bash
npm install --save-dev jest-junit
JEST_JUNIT_OUTPUT_FILE=report.xml npx jest --reporters=default --reporters=jest-junit
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

With the tests built into Node.js:

```bash
node --test --test-reporter=junit > report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

**Linter:** ESLint has a plugin of its own and exactly this path.

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "eslint"}'
npx eslint -f json . | curl --json @- http://127.0.0.1:8000/reports/eslint
```

**A result from code:**

```js
await fetch('http://127.0.0.1:8000/jobs/export', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ok: true, seconds: 42, items: { 'orders sent': 1211 } }),
  signal: AbortSignal.timeout(2000),
}).catch(() => {}) // Buggregator is off: go on
```

## Python

**Tests:**

```bash
pytest --junitxml=report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

**Linter:**

```bash
ruff check --output-format sarif . \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop
```

**A result from code:**

```python
import json
import urllib.request

body = json.dumps({"ok": True, "seconds": 42, "items": {"orders sent": 1211}}).encode()
request = urllib.request.Request(
    "http://127.0.0.1:8000/jobs/export", body, {"Content-Type": "application/json"}
)
try:
    urllib.request.urlopen(request, timeout=2)
except OSError:
    pass  # Buggregator is off: go on
```

## Go

**Tests.** `go test` does not write JUnit XML, [gotestsum](https://github.com/gotestyourself/gotestsum) does. It runs `go test` for
you, and nothing goes into your `go.mod`:

```bash
go run gotest.tools/gotestsum@latest --junitfile report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

The top test of subtests is not counted itself, so a broken subtest is one failure on the card. A group of subtests inside it is
counted when it passed or printed something. With server `2.24` every level is counted, as Go does.

**Linter** golangci-lint, version 2:

```bash
golangci-lint run --output.checkstyle.path stdout --show-stats=false \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop
```

**A result from code:**

```go
body := `{"ok": true, "seconds": 42, "items": {"orders sent": 1211}}`
client := http.Client{Timeout: 2 * time.Second}
if res, err := client.Post("http://127.0.0.1:8000/jobs/export", "application/json", strings.NewReader(body)); err == nil {
	res.Body.Close()
}
```

## Java and Kotlin

**Tests.** Maven and Gradle write JUnit XML by themselves, one file for each test class. So there is one card for each class.

With Maven:

```bash
mvn test
for f in target/surefire-reports/TEST-*.xml; do
  curl --data-binary @"$f" http://127.0.0.1:8000/reports/shop
done
```

With Gradle:

```bash
./gradlew test
for f in build/test-results/test/TEST-*.xml; do
  curl --data-binary @"$f" http://127.0.0.1:8000/reports/shop
done
```

**Linter** Checkstyle, through Maven:

```bash
mvn checkstyle:checkstyle
curl --data-binary @target/checkstyle-result.xml http://127.0.0.1:8000/reports/shop
```

**A result from code**, Java:

```java
var body = """
    {"ok": true, "seconds": 42, "items": {"orders sent": 1211}}""";
HttpClient.newHttpClient().send(
    HttpRequest.newBuilder(URI.create("http://127.0.0.1:8000/jobs/export"))
        .header("Content-Type", "application/json")
        .timeout(Duration.ofSeconds(2))
        .POST(HttpRequest.BodyPublishers.ofString(body)).build(),
    HttpResponse.BodyHandlers.discarding());
```

Kotlin:

```kotlin
val body = """{"ok": true, "seconds": 42, "items": {"orders sent": 1211}}"""
HttpClient.newHttpClient().send(
    HttpRequest.newBuilder(URI.create("http://127.0.0.1:8000/jobs/export"))
        .header("Content-Type", "application/json")
        .timeout(Duration.ofSeconds(2))
        .POST(HttpRequest.BodyPublishers.ofString(body)).build(),
    HttpResponse.BodyHandlers.discarding()
)
```

Both need `java.net.URI`, `java.net.http.*` and `java.time.Duration`, and throw an exception when Buggregator is off.

## Ruby

**Tests** with RSpec and the gem `rspec_junit_formatter`:

```bash
gem install rspec_junit_formatter
rspec --format progress --format RspecJunitFormatter --out report.xml
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

**Linter** RuboCop with the gem `rubocop-checkstyle_formatter`:

```bash
gem install rubocop-checkstyle_formatter
rubocop --require rubocop/formatter/checkstyle_formatter --format RuboCop::Formatter::CheckstyleFormatter \
  | curl --data-binary @- http://127.0.0.1:8000/reports/shop
```

**A result from code:**

```ruby
require 'json'
require 'net/http'

begin
  Net::HTTP.post(URI('http://127.0.0.1:8000/jobs/export'),
                 { ok: true, seconds: 42, items: { 'orders sent' => 1211 } }.to_json,
                 'Content-Type' => 'application/json')
rescue SystemCallError
  # Buggregator is off: go on
end
```

## C#

**Tests** need the package `JunitXml.TestLogger` in the test project:

```bash
dotnet add package JunitXml.TestLogger
dotnet test --logger "junit;LogFilePath=report.xml"
curl --data-binary @report.xml http://127.0.0.1:8000/reports/shop
```

The report lands beside the test project, so run this in its folder.

**Warnings of the compiler** and its analyzers, as SARIF:

```bash
dotnet build --no-incremental "-p:ErrorLog=build.sarif%2cversion=2.1"
curl --data-binary @build.sarif http://127.0.0.1:8000/reports/shop
```

**A result from code:**

```csharp
using System.Net.Http.Json;

using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
await http.PostAsJsonAsync("http://127.0.0.1:8000/jobs/export",
    new { ok = true, seconds = 42, items = new { sent = 1211 } });
```

## Another tool

Look in its documentation for JUnit XML, Checkstyle XML or SARIF: the plugin `reports` reads all three. The tool writes only a
format of its own? [Let your agent write a plugin](/plugins/for-agents) for it.
