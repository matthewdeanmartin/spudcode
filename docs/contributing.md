# Develop SpudCode

Use this guide to change SpudCode itself. To create content in the installed app, start with [authoring projects](./author-projects.md) or [authoring benchmarks](./author-benchmarks.md).

## Set up a checkout

On a connected development machine use Node.js 22.13+ and npm. Create a separate worktree when another change is in progress.

```sh
git worktree add ../spudcode-feature -b feature/my-change HEAD
cd ../spudcode-feature
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

Run `npm run setup` for the Docker images and `npm run test:docker` for the container checks. Use fictional data. Keep live provider keys and private recordings outside the source tree.

## Find the right layer

| Change | Start here | Verify |
| --- | --- | --- |
| Agent behavior | `src/spud/session.js` and its tools | Add a scripted regression test and compare terminal and web behavior |
| Installed server | `src/spud/web.js` | Check the local route and browser session lifecycle |
| Interface | `ui/components.js`, `ui/routes.js` and the page module | Exercise production code in Storybook and the real app |
| Public demo | `scripts/pages.cjs` | Build the Pages site and test under its subpath |
| Documentation | `docs/`, `ui/help.js`, `ui/routes.js` | Rebuild both editions and test local search |

## Extend a challenge

Start with a reproducible task, a known good submission and a plausible wrong one. For browser projects inspect the meeting contract in `ui/applets.js`. Trace the identifier through the project picker, benchmark runner and grader before adding a variant. Keep evaluation inputs out of model-visible fixtures. Exercise invalid input, timeouts and incorrect submissions. Preserve the meaning of previously recorded grades when changing a contract.

## Change the interface

Read `AGENTS.md` and the local USWDS skill. Run `make storybook` to find the existing control and try its narrow layout. Register new components and page renderers in `storybook/inventory.js` with a production story. Run `make design-check` and inspect any visual differences. Check keyboard navigation, visible focus and zoom on the live route.

## Publish a handbook change

Edit the Markdown and register new pages in `routes.handbook`. The five quick-help pages pull their article bodies from `ui/help.js`. Keep the insertion markers. Use relative Markdown links and store walkthrough assets under `docs/public/media`.

```sh
npm run docs:setup
npm run build:handbook
npm run test:handbook
npm run build:pages
node scripts/site-check.cjs
```

Commit the refreshed installed bundle with the source change. Browser checks use a local Edge installation by default. Set `BROWSER_CHANNEL=chrome` to use Chrome. In the review, list the environments you exercised and any checks you could not run.
