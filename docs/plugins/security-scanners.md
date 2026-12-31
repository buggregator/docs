---
llms_description: "Security scanner reports as a card, the worst first: the ready plugin reports (server 2.25.0+) reads SARIF of Semgrep, Trivy and others at POST /reports/<name>. Turn on: POST /api/plugins {\"example\":\"reports\"}. Severity from security-severity of the rule (CVSS borders 9, 7, 4), else from level; findings suppressed in the code are only counted. Commands for Semgrep and Trivy; SARIF over HTTP at most 4 MB. Each scan joins the history on the page Checks (/checks) with problems, critical, high, medium, low. Server 2.24 shows the same report as a linter card, limit 1 MB."
---

# Security Scanners

**Task:** Semgrep or Trivy finds fifty problems and prints a wall of text. You want the worst ones first.

Both can write SARIF, a common format for problems in code. The plugin sorts it by severity.

## The data

A SARIF file, `POST /reports/<name>`. Shortened:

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

## Turn it on

The ready plugin [`reports`](/config/test-reports) does it, the same that reads tests and linters. Press **Turn on** on the page
**Plugins**, or run:

```bash
curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports"}'
```

::: tip Turned it on in server 2.24?
Then you have the text of that version, with a card made for linters and no history. Take the new one:
`curl http://127.0.0.1:8000/api/plugins --json '{"example": "reports", "overwrite": true}'`. This replaces your own changes in it.
:::

## Send

::: code-group

```bash [Semgrep]
semgrep scan --config p/python --sarif --output semgrep.sarif .
curl --data-binary @semgrep.sarif http://127.0.0.1:8000/reports/shop
```

```bash [Trivy]
trivy fs --format sarif --output trivy.sarif .
curl --data-binary @trivy.sarif http://127.0.0.1:8000/reports/shop
```

:::

## The card

How many problems of each severity, then the ten worst in full with a link to read more, then up to 400 others in a table.
Problems you silenced in the code, for example with `nosemgrep`, are only counted: «3 suppressed».

<img src="/images/plugins/security-scanners.webp" alt="A card of a Trivy report with the critical problems first" width="692" height="686" loading="lazy">

The severity comes from the number `security-severity` that the scanner gives to a rule: from 9 critical, from 7 high, from 4
medium. Without it the level counts: `error` is high, `warning` medium, `note` low.

The plugin knows a security scanner by its name, by `security-severity` or by the tag `security` in its rules. SARIF of other tools gets
[the card for linters](/config/test-reports#what-the-card-shows).

Each scan also joins the [history](/config/test-reports#history-of-runs) on the page **Checks**, for example as `shop: Trivy`, with the number of problems of each severity. A scan with
a critical or high problem is red.

## Limits

- **SARIF is at most 4 MB,** with server `2.24` 1 MB. The file also has the description of every rule of the scanner. In our check one
  problem of Semgrep made a file of about 320 KB. A larger report stays an [HTTP dump](/config/http-dumps). Scan with fewer rules, or one
  folder at a time.
- The history has only numbers: it says «+2 since the last run», not which two are new.

## Change it

Once on, it is [a file of yours](/config/plugins#where-plugins-are-kept): change it or ask your agent to.

- **A scanner the plugin takes for a linter.** Add its name to the list `scanners`.
- **A scanner with levels of its own.** Change `fromLevel`.
