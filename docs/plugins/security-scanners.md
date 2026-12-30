---
llms_description: "Security scanner reports as a card, the worst first: plugin text security.lua (Lua, server 2.24.0+) for SARIF of Semgrep, Trivy and others. POST /security/<name> with the SARIF file. Severity from security-severity of the rule (CVSS borders 9, 7, 4), else from level. Has commands for Semgrep and Trivy, limit of 1 MB for SARIF and how to stay under it."
---

# Security Scanners

**Task:** Semgrep or Trivy finds fifty problems and prints a wall of text. You want the worst ones first.

Both can write SARIF, a common format for problems in code. This plugin sorts it by severity.

::: tip Without a text to copy
The ready plugin [`reports`](/config/test-reports) reads SARIF too: send the same file to `/reports/<name>`. Its card is made for
linters: a table in the order of the report.
:::

## The data

A SARIF file, `POST /security/<name>`. Shortened:

```json
{
  "version": "2.1.0",
  "runs": [{
    "tool": {"driver": {"name": "Trivy", "rules": [
      {"id": "CVE-2019-19844", "helpUri": "https://avd.aquasec.com/nvd/cve-2019-19844",
       "properties": {"security-severity": "9.8"}}
    ]}},
    "results": [{
      "ruleId": "CVE-2019-19844", "level": "error",
      "message": {"text": "Package: django\nInstalled Version: 2.2.0\nFixed Version: 1.11.27, 2.2.9, 3.0.1"},
      "locations": [{"physicalLocation": {"artifactLocation": {"uri": "requirements.txt"}, "region": {"startLine": 1}}}]
    }]
  }]
}
```

## The plugin

[Save it](/plugins/#save) as `security`:

```lua
-- security.lua: a SARIF report of a security scanner, the worst first
local colors = { critical = "red", high = "red", medium = "yellow", low = "blue" }
local fromLevel = { error = 7, warning = 4, note = 1, none = 0 }

local function cut(s, limit) -- never in the middle of a letter
  s = s or ""
  return (utf8.len(s) or 0) > limit and string.sub(s, 1, utf8.offset(s, limit + 1) - 1) .. "…" or s
end

local function severity(score) -- the borders of CVSS
  return score >= 9 and "critical" or score >= 7 and "high" or score >= 4 and "medium" or "low"
end

return {
  api = 1,
  takes = { method = "POST", path = "/security/{name}", body = { ["runs.0.tool.driver.name"] = true } },
  parse = function(req)
    local found, count = {}, {}
    for _, run in ipairs(req.body.runs) do
      local rules = {}
      for _, rule in ipairs(run.tool.driver.rules or {}) do rules[rule.id] = rule end
      for _, r in ipairs(run.results or {}) do
        local rule = rules[r.ruleId] or {}
        local level = r.level or rule.defaultConfiguration and rule.defaultConfiguration.level or "warning"
        local score = tonumber(rule.properties and rule.properties["security-severity"]) or fromLevel[level] or 4
        local place = r.locations and r.locations[1] and r.locations[1].physicalLocation or {}
        local file = place.artifactLocation and place.artifactLocation.uri or "?"
        local line = place.region and place.region.startLine
        found[#found + 1] = {
          score = score, severity = severity(score), rule = r.ruleId or "?",
          place = file .. (line and ":" .. line or ""),
          message = r.message and r.message.text or "", help = rule.helpUri,
        }
        count[severity(score)] = (count[severity(score)] or 0) + 1
      end
    end
    table.sort(found, function(a, b)
      if a.score ~= b.score then return a.score > b.score end
      return a.rule .. a.place < b.rule .. b.place
    end)

    local labels, blocks = { "security" }, {}
    for _, name in ipairs({ "critical", "high", "medium", "low" }) do
      if count[name] then labels[#labels + 1] = { text = count[name] .. " " .. name, color = colors[name] } end
    end
    if #found == 0 then labels[2] = { text = "clean", color = "green" } end

    -- The ten worst in full, the others in a table.
    for i = 1, math.min(#found, 10) do
      local f = found[i]
      blocks[i] = {
        type = "text", title = cut(f.severity .. " · " .. f.rule .. " · " .. f.place, 200),
        text = cut(f.message, 3000) .. (f.help and "\n" .. f.help or ""),
      }
    end
    local rows = {}
    for i = 11, math.min(#found, 410) do
      local f = found[i]
      rows[#rows + 1] = { f.severity, cut(f.rule, 100), f.place, cut(string.match(f.message, "^[^\n]*"), 200) }
    end
    if #rows > 0 then
      blocks[#blocks + 1] = {
        type = "table", title = "More: " .. #rows .. " of " .. #found - 10,
        columns = { "Severity", "Rule", "Place", "Message" }, rows = rows,
      }
    end
    return {
      title = req.body.runs[1].tool.driver.name .. " " .. string.match(req.path, "[^/]+$") .. ": "
        .. (#found == 0 and "nothing found" or #found .. " found"),
      labels = labels, blocks = blocks,
    }
  end,
}
```

## Send

::: code-group

```bash [Semgrep]
semgrep scan --config p/python --sarif --output semgrep.sarif .
curl --data-binary @semgrep.sarif http://127.0.0.1:8000/security/shop
```

```bash [Trivy]
trivy fs --format sarif --output trivy.sarif .
curl --data-binary @trivy.sarif http://127.0.0.1:8000/security/shop
```

:::

## The card

How many problems of each severity, then the ten worst in full with a link to read more, then up to 400 others in a table.

<img src="/images/plugins/security-scanners.webp" alt="A card of a Trivy report with the critical problems first" width="692" height="686" loading="lazy">

The severity comes from the number `security-severity` that the scanner gives to a rule: from 9 critical, from 7 high, from 4
medium. Without it the level counts: `error` is high, `warning` medium, `note` low.

## Limits

- **SARIF is at most 1 MB.** The file also has the description of every rule of the scanner. In our check one problem of Semgrep
  made a file of about 320 KB. A larger report stays an [HTTP dump](/config/http-dumps). Scan with fewer rules, or one folder at a time.
- Each scan is a card of its own. What is new since the last scan is not marked.

## Change it

- **Only the bad ones.** Before `table.sort` skip what is below your limit: `if score >= 7 then … end` around both `found[#found + 1] = { … }`
  and the line `count[…] = …` after it. «Nothing found» and `clean` then mean: nothing at your limit or above.
- **A scanner with levels of its own.** Change `fromLevel`.
