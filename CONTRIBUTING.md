# Contributing to SpudCode

Read [AGENTS.md](AGENTS.md) first. It is short and covers people as well as coding agents. [Design.md](Design.md) explains what belongs in the product and the [roadmap](spec/ROADMAP.md) says what comes next.

For a change to how models are prompted or corrected, include a failure someone can reproduce and a regression test. Separate observed results from guesses about why a model failed.

## Development

Use Node 22.13+ and npm. Run `make` to list the available jobs.

```sh
npm run setup
npm run check:quick   # unit tests, while editing
npm run check         # plus the browser suites your changes affect, before a commit
```

The browser suites need Chrome and Edge. `npm run check` skips suites that already passed on the same files, and `node scripts/check.cjs --list` explains its choices. GitHub Actions runs every suite on push. Suites and the files that affect them are listed in [scripts/check.cjs](scripts/check.cjs).

[CI](.github/workflows/checks.yml) uses invented data and scripted models. Never add provider keys or live inference to Actions. Paid runs are opt-in and described in the [benchmark guide](bench/README.md). Keep recordings, credentials and user files private. Use pinned Actions, verify `gh actions-lock --verify` and run `pipx run --spec zizmor==1.33.1 zizmor --offline .github/workflows`.

## Docs and media

Edit [Markdown in docs](docs/index.md). `npm run docs` starts live reload. After a change run `npm run build:handbook` and commit the refreshed archive. `npm run demo:pages` builds and serves the public site under /spudcode/.

See the [walkthrough recorder](scripts/demos/README.md) for the video clips. Use `npm run demos:list`, then `npm run demos:record -- template` to refresh one lesson and `npm run demos:guide` to regenerate the page. Inspect the video before committing.
