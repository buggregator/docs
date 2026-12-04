---
llms_description: "Symfony VarDumper integration via TCP port 9912: VAR_DUMPER_FORMAT=server, VAR_DUMPER_SERVER=host:9912. UI shows dumped values as interactive tree, source location with IDE click-to-open (link order: Settings editor/path mapping if set > app's context.source.file_link if an editor scheme like phpstorm:// or vscode://, file:// and http(s) skipped > VS Code default; app link via SYMFONY_IDE, xdebug.file_link_format or framework.ide, path map suffix &/container/>/local/), variable labels. Server presets for the editor (since [version: to fill]): env EDITOR_NAME (Settings editor key, unknown = not set), EDITOR_HOST + EDITOR_LOCAL (both needed; one path mapping, turned on), yaml editor.name/host/local, env wins, no CLI flag, Unix EDITOR not read; written into browser localStorage on every page load, unset keys untouched, a set mapping replaces the whole mapping list. Without SSO the server's values win on every load. With SSO the first sign-in saves the server's values to the account, then the account's values win: a later EDITOR_* change does not reach people who signed in before (they change it in Settings). Not available on Windows (binary skips the module; use Docker or WSL). Syntax highlighting via trap() context(language:). Buggregator Trap alternative with trap()/tr()/td() helpers."
---

# VarDumper — Variable Dumps

You call `dump()` or `dd()` and the output lands in the browser response, mixes with HTML, or gets lost in CLI
output. With Buggregator, dumps go to a dedicated TCP server and show up in a clean UI — alongside your logs,
exceptions, and everything else. No browser pollution, no output buffering issues, no lost dumps in long-running
processes.

![VarDumper dumps](/images/var-dumper.webp)

## Use cases

- **Long-running apps** (RoadRunner, Swoole, queue workers) — `dd()` doesn't print to a browser here, but Buggregator catches it.
- **API development** — dump variables without breaking JSON responses.
- **Microservices** — collect dumps from all services in one place.
- **IDE integration** — click the source location to jump straight to the file in your editor.

## What you see in the UI

- **Dumped value** — full variable content with type information, rendered as an interactive expandable tree.
- **Source location** — file and line where `dump()` was called. Clickable — opens in your IDE
  (see [Open the source in your editor](#open-the-source-in-your-editor)).
- **Variable name and label** — custom labels if provided.
- **Syntax highlighting** — for text-only dumps (see below).

## Open the source in your editor

The source location of a dump is a link. Since server v2.8.0, Buggregator picks the link in this order:

1. **Your Settings.** You picked an editor in **Settings → Editor Integration**, or turned on **Custom File Path
   Mapping** with at least one mapping. Then Buggregator builds the link from these settings. Example: editor
   PhpStorm, mapping `/var/www/` → `/home/me/project/`. A dump from `/var/www/src/Foo.php:12` opens
   `/home/me/project/src/Foo.php` at line 12. When several mappings match, the longest one wins.
2. **The link your app sends.** Otherwise Buggregator uses the link from the dump as is, if it opens an editor.
   If your app's link template maps the path (see below), this works when the app runs in Docker.
3. **The default.** Otherwise the link is built for VS Code (the Settings default) with the path as the app sees it.

Buggregator uses the app's link only when it starts with an editor scheme: `phpstorm`, `idea`, `vscode`,
`vscode-insiders`, `vscodium`, `cursor`, `windsurf`, `zed`, `subl`, `txmt`, `mvim`, `emacs`, `editor`, `atom`, `nova`,
`fleet`, `netbeans`. Other links are skipped. Example: with no editor set, Symfony sends
`file:///var/www/src/Foo.php#L12`. That path is inside the container, so Buggregator skips it.

### Set the link in your app

The app sends this link only when `symfony/error-handler` is installed. Symfony and Laravel apps have it; otherwise
run `composer require --dev symfony/error-handler`.

Symfony VarDumper builds the link from the first of these that is set:

- **`SYMFONY_IDE`** env variable: an editor name (`phpstorm`, `vscode`, `sublime`, `textmate`, `macvim`, `emacs`,
  `atom`) or a link template.
- **`xdebug.file_link_format`** in `php.ini`: a link template.

In a Symfony app, **`framework.ide`** in the config takes the place of `SYMFONY_IDE`. In debug mode it reads
`SYMFONY_IDE` by default.

A template uses `%f` for the file and `%l` for the line. To map a container path to your local one, add
`&<container path>><local path>` at the end. Example for PhpStorm with the app in `/var/www/`:

```dotenv
SYMFONY_IDE="phpstorm://open?file=%f&line=%l&/var/www/>/home/me/project/"
```

An editor name alone maps no paths. Use a template when the app runs in Docker.

The Settings are kept in your browser, so each browser has its own.

### Set the editor on the server

Since server [version: to fill], the server can set the editor and one path mapping for every browser that opens
the UI. Use it when the whole team runs the same Docker setup: nobody has to fill in the Settings by hand.

| Env variable | `buggregator.yaml` | What it sets |
|---|---|---|
| `EDITOR_NAME` | `editor.name` | **Code editor** in Settings, e.g. `phpstorm` |
| `EDITOR_HOST` | `editor.host` | Path prefix as the app sees it, e.g. `/var/www/html` |
| `EDITOR_LOCAL` | `editor.local` | The same folder on your machine, e.g. `/Users/me/projects/app` |

Example for Docker Compose. The project folder is mounted at `/var/www/html` in the app container:

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports:
      - "8000:8000"
    environment:
      EDITOR_NAME: phpstorm
      EDITOR_HOST: /var/www/html
      EDITOR_LOCAL: ${PWD}
```

A dump from `/var/www/html/src/Example.php` now opens `src/Example.php` of your local project in PhpStorm.

The same in `buggregator.yaml`:

```yaml
editor:
  name: phpstorm
  host: /var/www/html
  local: /Users/me/projects/app
```

How it works:

- An env variable wins over the same key in `buggregator.yaml`. There is no CLI flag. The Unix `EDITOR` variable
  is not read.
- `EDITOR_NAME` takes the editor keys of the Settings list: `vscode`, `cursor`, `phpstorm`, `idea`, `webstorm`,
  `pycharm`, `rider`, `goland`, `clion`, `rubymine`, `datagrip`, `fleet`, `subl` (Sublime Text), `atom`, `txmt`
  (TextMate), `nova`, `zed`. An unknown name counts as no editor picked: links follow the order above.
- The path mapping is set only when both `EDITOR_HOST` and `EDITOR_LOCAL` are set. It is turned on.
- The values are written into the browser's Settings each time a page of the UI loads. A value you leave unset does
  not touch that setting: each person keeps their own.
- A set mapping replaces the person's whole mapping list with this one row. Need several mappings? Leave
  `EDITOR_HOST` and `EDITOR_LOCAL` unset and add them in Settings.
- Without sign-in, the server's values win on every page load. A mapping someone adds in Settings is gone after the
  next load.
- With [sign-in](/config/sso) on, settings follow each person. On a person's first sign-in, the server's values are
  saved to their account. From then on, their account's values win. Example: you change `EDITOR_LOCAL` on the
  server; people who have signed in before keep the old path until they change it in Settings.

## Setup

Install the Symfony VarDumper component:

```bash
composer require --dev symfony/var-dumper
```

Set two env variables to redirect output to Buggregator:

```dotenv
VAR_DUMPER_FORMAT=server
VAR_DUMPER_SERVER=127.0.0.1:9912
```

> In Docker Compose, replace `127.0.0.1` with the Buggregator service name (e.g., `VAR_DUMPER_SERVER=buggregator:9912`).

> On Windows the VarDumper module (port 9912) is not available: the standalone binary skips it. Run Buggregator in
> Docker or WSL to receive dumps there.

That's it. Use `dump()` and `dd()` as usual — the output goes to Buggregator.

If your project doesn't use `.env` files, set via PHP:

```php
$_SERVER['VAR_DUMPER_FORMAT'] = 'server';
$_SERVER['VAR_DUMPER_SERVER'] = '127.0.0.1:9912';
```

## Syntax highlighting

Dump a text string with syntax highlighting using [Buggregator Trap](../trap/what-is-trap.md):

```php
$code = <<<PHP
<?php

declare(strict_types=1);

echo 'Hello, World!';
PHP;

trap($code)->context(language: 'php');
```

![A dump with SQL code highlighting](/images/var-dumper-code-highlight.webp)

## Buggregator Trap

Consider using [Buggregator Trap](../trap/what-is-trap.md) instead of raw VarDumper — it uses VarDumper under the
hood but adds extra features like `trap()`, `tr()`, and `td()` helpers.
