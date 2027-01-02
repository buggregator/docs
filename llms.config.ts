/**
 * Configuration for llms.txt generation.
 *
 * This file contains project-level metadata that can't be specified
 * in individual documentation files' frontmatter.
 *
 * Individual pages control their inclusion via frontmatter:
 *   llms: true (default) | "optional" | false
 *   llms_description: "Short description for LLM context"
 */

export const llmsConfig = {
  /**
   * Project name — used as H1 heading in llms.txt
   */
  title: 'Buggregator',

  /**
   * Brief project summary — rendered as blockquote after H1
   */
  summary:
    'Buggregator is a free, open-source debugging server in one binary. One command installs it: no Docker, no PHP, no Node.js, no npm, no account, nothing to configure. It shows what an app sends in development: exceptions, OpenTelemetry traces, LLM calls, dumps, emails, HTTP calls, profiles, cron jobs and logs, in one real-time UI, over MCP for AI agents, and over an HTTP API for end-to-end tests. Runs beside your app, not inside it. AI agents: follow /agent-setup.md.',

  /**
   * Key facts about the project — rendered as a list before doc sections.
   * Keep concise and factual, oriented at what an LLM needs to know.
   */
  details: [
    'Install (binary, recommended; no Docker needed): Linux and macOS `curl -fsSL https://raw.githubusercontent.com/buggregator/server/master/scripts/install.sh | sh`, then run `~/.local/bin/buggregator`; Windows PowerShell `irm https://raw.githubusercontent.com/buggregator/server/master/scripts/install.ps1 | iex`. No sudo. By hand: https://github.com/buggregator/server/releases/latest/download/buggregator-<os>-<arch> (linux-amd64, linux-arm64, darwin-arm64, darwin-amd64, windows-amd64.exe, windows-arm64.exe). AI agents: follow /agent-setup.md',
    'MCP server for AI agents: on by default since 2.24.0 at http://127.0.0.1:8000/mcp. Claude Code: `claude mcp add --transport http buggregator http://127.0.0.1:8000/mcp`. See /config/mcp.md',
    'Install (Docker): `docker run --pull always -p 127.0.0.1:8000:8000 -p 127.0.0.1:1025:1025 -p 127.0.0.1:9912:9912 -p 127.0.0.1:9913:9913 -p 127.0.0.1:4317:4317 -p 127.0.0.1:4318:4318 ghcr.io/buggregator/server:latest`',
    'GitHub: https://github.com/buggregator/server',
    'Lightweight CLI alternative for PHP projects: `composer require --dev buggregator/trap`',
    'JetBrains IDE plugin: https://plugins.jetbrains.com/plugin/26344-buggregator',
    'Supported integrations: Sentry SDK, OpenTelemetry (OTLP: gRPC :4317, HTTP :4318), Symfony VarDumper, Monolog, Spatie Ray, Inspector, SMTP, HTTP dumps, XHProf, SMS',
    'LLM calls (OpenAI, Anthropic, Gemini, Ollama): prompts, answers, tools, tokens, estimated cost; through the HTTP proxy :8080 or gen_ai spans. See /config/llm-inspector.md',
    'MCP debugger (server 2.25.0+): records the calls of an AI agent to your own MCP servers and why one did not start: `buggregator mcp attach claude` (codex, cursor, vscode, copilot), undo with `buggregator mcp detach`. See /config/mcp-debugger.md',
    'MQTT (server 2.25.0+): Buggregator is an MQTT broker on port 1883, no login by default; MQTT_UPSTREAM=<your broker>:1883 puts it in front of your own. Shows messages, refusals, broken connections. See /config/mqtt.md',
    'Cron monitoring: missed, failed and stuck jobs, through Sentry Crons or a ping URL (/ping/<slug>). See /config/crons.md',
    'Testing API: wait for an event, email or SMS, then assert that there were no errors (/api/events/wait, /api/smtp/messages/wait, /api/sms/messages/wait, /api/assert/no-errors; since server 2.25.0 also /api/traces/find/wait and /api/logs/wait). See /guides/testing.md; conditions, deletes and errors: /api.md',
    'Lua plugins (server 2.24.0+): turn any JSON, XML or TCP message into a card; test runs and linters of any language, webhooks, job results, agent reports. Tasks with texts to copy: /plugins/index.md. AI agents that write a plugin: /plugins/for-agents.md',
    'Also built in: HTTP proxy, mock server under /mock/, Xdebug proxy (off by default)',
    'Works with: Laravel, Symfony, Spiral, WordPress, Yii, Drupal — and JS, Python, Ruby, Go via Sentry SDK',
  ],

  /**
   * Base URL for documentation links in llms.txt.
   * Page paths from frontmatter are appended to this.
   */
  baseUrl: '',

  /**
   * Section name for documentation pages
   */
  docsSection: 'Docs',

  /**
   * Section name for pages with llms: "optional"
   */
  optionalSection: 'Optional',
}
