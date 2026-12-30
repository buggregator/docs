---
llms_description: "Test coverage as a card: plugin text coverage.lua (Lua, server 2.24.0+) reads Cobertura XML at POST /coverage/<name>: total percent, files from the least covered, numbers of the lines no test ran. Has the plugin in full and commands for pytest-cov, PHPUnit, Vitest, Go and C#; limits."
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

## The plugin

[Save it](/plugins/#save) as `coverage`:

```lua
-- coverage.lua: test coverage, Cobertura XML
local function percent(rate) return math.floor((tonumber(rate) or 0) * 1000 + 0.5) / 10 end

-- { 3, 4, 5, 9 } becomes "3-5, 9"
local function ranges(lines)
  local out, from = {}, nil
  for i, n in ipairs(lines) do
    from = from or n
    if lines[i + 1] ~= n + 1 then
      out[#out + 1] = from == n and tostring(n) or from .. "-" .. n
      from = nil
    end
  end
  local text = table.concat(out, ", ")
  return #text > 300 and string.sub(text, 1, 300) .. " …" or text
end

return {
  api = 1,
  takes = { format = "xml", method = "POST", path = "/coverage/{name}", body = { name = "coverage" } },
  parse = function(req)
    -- A file may hold several classes: count its lines once.
    local files = {}
    local function walk(element, file)
      if element.name == "class" then file = element.attributes.filename end
      if element.name == "line" and file then
        files[file] = files[file] or {}
        local n, hits = tonumber(element.attributes.number), tonumber(element.attributes.hits) or 0
        files[file][n] = math.max(files[file][n] or 0, hits)
      end
      for _, child in ipairs(element.children) do walk(child, file) end
    end
    walk(req.body)

    local rows = {}
    for file, lines in pairs(files) do
      local all, missed = 0, {}
      for n, hits in pairs(lines) do
        all = all + 1
        if hits == 0 then missed[#missed + 1] = n end
      end
      table.sort(missed)
      rows[#rows + 1] = { file, percent((all - #missed) / all), ranges(missed) }
    end
    table.sort(rows, function(a, b) return a[2] < b[2] or a[2] == b[2] and a[1] < b[1] end)
    local count = #rows
    for i = count, 301, -1 do rows[i] = nil end
    for _, row in ipairs(rows) do row[2] = row[2] .. " %" end

    local total = percent(req.body.attributes["line-rate"])
    return {
      title = "Coverage " .. string.match(req.path, "[^/]+$") .. ": " .. total .. " %",
      labels = { { text = total .. " %", color = total >= 80 and "green" or total >= 50 and "yellow" or "red" }, "coverage" },
      blocks = { {
        type = "table", title = "Least covered first: " .. #rows .. " of " .. count .. " files",
        columns = { "File", "Lines", "Not run" }, rows = rows,
      } },
    }
  end,
}
```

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

## Limits

- **About 30,000 lines of code in one report,** which is about 1 MB of XML. A plugin has 500 ms for a report. With more lines no card
  comes: the report stays an [HTTP dump](/config/http-dumps) with the message `ran longer than 500ms`, and the plugin is
  [paused](/config/plugins#when-a-plugin-fails), first for 5 seconds. Send a large project in parts.
- The first 300 files are shown.
- Lines only, no branches. The card does not compare with the last run.

## Change it

- **Your own limits.** Change `80` and `50`.
- **Without files that are covered in full.** Skip them: `if #missed > 0 then … end` around `rows[#rows + 1]`.
