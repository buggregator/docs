---
llms_description: "Test coverage as a card: Cobertura XML at POST /coverage/<name>: total percent, files from the least covered, numbers of the lines no test ran. Ready plugin coverage inside the server since 2.25.0: POST /api/plugins {\"example\":\"coverage\"}; with 2.24 save its text from github.com/buggregator/server examples/plugins/coverage.lua. Each report adds its percent to the history on the page Checks (/checks). Commands for pytest-cov, PHPUnit, Vitest, Go and C#; limits."
---

# Test Coverage

**Task:** you want to know which lines no test runs, without a service for it.

The plugin reads Cobertura XML, a common format for coverage.

## The data

`POST /coverage/<name>`, shortened:

```xml
<coverage line-rate="0.75">
  <packages><package name="shop"><classes>
    <class name="cart.py" filename="cart.py" line-rate="0.75">
      <lines>
        <line number="1" hits="1"/>
        <line number="2" hits="1"/>
        <line number="3" hits="0"/>
        <line number="5" hits="4"/>
      </lines>
    </class>
  </classes></package></packages>
</coverage>
```

## Turn it on

The plugin `coverage` is inside the server since `2.25.0`. Press **Turn on** on the page **Plugins**, or run:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "coverage"}'
```

With server `2.24`, [save](/plugins/#save) [its text](https://raw.githubusercontent.com/buggregator/server/master/examples/plugins/coverage.lua) as `coverage`.

## Send

**Python**, with the package `pytest-cov`:

```bash
pytest --cov=. --cov-report=xml:coverage.xml
curl --data-binary @coverage.xml http://127.0.0.1:8000/coverage/shop
```

**PHP**, with the extension PCOV or Xdebug:

```bash
vendor/bin/phpunit --coverage-cobertura coverage.xml
curl --data-binary @coverage.xml http://127.0.0.1:8000/coverage/shop
```

**JavaScript and TypeScript**, Vitest with the package `@vitest/coverage-v8`:

```bash
npx vitest run --coverage --coverage.reporter=cobertura --coverage.reportOnFailure
curl --data-binary @coverage/cobertura-coverage.xml http://127.0.0.1:8000/coverage/shop
```

**Go**, through [gocover-cobertura](https://github.com/boumenot/gocover-cobertura):

```bash
go test -coverprofile=cover.out ./...
go run github.com/boumenot/gocover-cobertura@latest < cover.out > coverage.xml
curl --data-binary @coverage.xml http://127.0.0.1:8000/coverage/shop
```

**C#**, in the folder of the test project. New xUnit projects have the package it needs, `coverlet.collector`:

```bash
rm -rf TestResults
dotnet test --collect "XPlat Code Coverage"
curl --data-binary @"$(ls TestResults/*/coverage.cobertura.xml)" http://127.0.0.1:8000/coverage/shop
```

Another tool works too if it can write Cobertura XML. JaCoCo for Java writes a format of its own, and this plugin does not read
it.

## The card

The total, the files from the least covered to the best, and the lines that did not run. Green from 80 %, yellow from 50 %.

<img src="/images/plugins/coverage.webp" alt="A coverage card with the least covered file first" width="692" height="230" loading="lazy">

Each report also adds its total to the [history](/config/test-reports#history-of-runs) on the page **Checks**, as `shop: Coverage`: you see whether it goes up or down. A run is
red below 50 %.

## Limits

- **About 30,000 lines of code in one report,** which is about 1 MB of XML. A plugin has 500 ms for a report. With more lines no card
  comes: the report stays an [HTTP dump](/config/http-dumps) with the message `ran longer than 500ms`, and the plugin is
  [paused](/config/plugins#when-a-plugin-fails), first for 5 seconds. Send a large project in parts.
- The first 300 files are shown.
- Lines only, no branches.

## Change it

Once on, it is [a file of yours](/config/plugins#where-plugins-are-kept).

- **Your own limits.** Change `80` and `50`.
- **Without files that are covered in full.** Skip them: `if #missed > 0 then … end` around the line with `rows[#rows + 1]`.
