# Contributing to SpudCode

Start with [the design](Design.md) and [workflow conventions](spec/PROJECT_WORKFLOWS.md). Keep local models, small projects and predictable checks in scope. For a harness change, include a reproducible failure and a regression test. Separate observed benchmark results from guesses about why a model failed.

## Development

Use Node 22.13+ and npm. Run `make` or `npm run help` to see entry points. Run `npm run setup` for locked runtime packages and Docker images. The terminal and Vue app share [Session](src/spud/session.js). Keep installed features separate from the [Pages demo](spec/PAGES.md).

```sh
npm test
npm run test:offline
npm run test:docker
```

The scripted Docker walkthrough is `npm run demo:projects`. With Edge and playwright-core available to Node outside the runtime installation, run `node scripts/browser-check.cjs`, `node scripts/pages-check.cjs` and (after building the site) `node scripts/site-check.cjs`.

[CI](.github/workflows/checks.yml) uses fixtures and Docker. Never add provider keys or live inference to Actions. Paid integration runs are opt-in via [the OpenRouter benchmark instructions](bench/README.md). Keep raw traces, credentials and user projects private. Use pinned Actions, verify `gh actions-lock --verify` and run `pipx run --spec zizmor==1.33.1 zizmor --offline .github/workflows`.

## Docs and media

Edit [Markdown in docs](docs/index.md). `npm run docs` installs the separate locked VitePress toolchain and starts live reload. `npm run demo:pages` installs that toolchain, builds the demo and guide and serves the combined site under /spudcode/. For repeat builds run `npm run build:pages` then `npm run preview:site`.

For recordings install [shot-scraper](https://shot-scraper.datasette.io/en/stable/video.html) with pipx, run `shot-scraper install` and install FFmpeg on PATH or set FFMPEG to the executable. Run `npm run media` from the checkout. The [storyboard](scripts/tour.yml) uses the public demo on loopback port 4193. Inspect the screenshots, WebM and GIF before committing.

`npm run record:cli` regenerates [the terminal recording](docs/public/media/cli.cast) from scripted workspace commands. The Node recorder emits [asciicast v2](https://docs.asciinema.org/manual/asciicast/v2/) without a Unix terminal or external hosting.
