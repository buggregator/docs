---
llms: "optional"
llms_description: "Documentation contributing: VitePress-based docs. Setup: git clone buggregator/docs, npm install, npm run docs:dev; check the build with TYPESENSE_INDEXING=false npm run docs:build; PR against master. Structure: docs/ directory for markdown files, docs/.vitepress/config.mts for site config and navigation."
---

# Contributing — Documentation

Buggregator uses [VitePress](https://vitepress.dev/) for its documentation. This makes it easy to contribute to the
project's documentation by following the steps below.

## Getting Started

### Clone the Repository

First of all you need to clone the repository to your local machine.

```bash
git clone git@github.com:buggregator/docs.git
```

> **Note**: If you don't have access to the repository, you can fork it and clone your forked repository.

### Install Dependencies

After cloning the repository, navigate to the project directory and install the dependencies.

```bash
npm install
```

### Start the Development Server

To start the development server and preview the documentation, run the following command:

```bash
npm run docs:dev
```

This command will start a local development server and open the documentation in your default browser.

### Build

To check that the site builds, run:

```bash
TYPESENSE_INDEXING=false npm run docs:build
```

`TYPESENSE_INDEXING=false` skips the search index, so you need no Typesense server.

### Send a pull request

Push your branch to your fork and open a pull request against `master` of
[buggregator/docs](https://github.com/buggregator/docs). Describe what you changed and, for a server feature, which
server version has it.

### Share pictures

A chat or a social network shows a picture for a link to a page: `docs/public/og/<page>.jpg`. A page without one gets
`docs/public/og/common.jpg`, so you can skip this step in your pull request.

The pictures are drawn by the generator in the [site repository](https://github.com/buggregator/buggregator.dev.v2)
(`frontend/scripts/share/`). After you add a page or change its title, run there, in `frontend/`:

```bash
npm ci
npm run share:docs-list -- /path/to/docs
CHROME_PATH=/path/to/chrome npm run share -- --docs=/path/to/docs
```

The first `share` command updates the list of pages in the site repository, the second one draws the pictures into your
copy of the docs. Commit both.

## Structure

The documentation is structured as follows:

- `docs/`: Contains the documentation files.
- `docs/.vitepress/config.mts`: Site configuration and navigation.
- `docs/public/og/`: Share pictures, one per page.

All you need is to edit the markdown files in the `docs/` directory. If you want to add a new page, create a new
markdown file in the `docs/` directory and add it to the navigation in the `docs/.vitepress/config.mts` file.

---

That's it! You're now ready to contribute to the Buggregator documentation.