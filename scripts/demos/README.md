# Customer journey recorder

Run from the repository root. Use the locked app dependencies, Chrome and [shot-scraper video](https://shot-scraper.datasette.io/en/stable/video.html) (tested with 1.12). Install it with `pipx install shot-scraper==1.12`. Set BROWSER_CHANNEL to chromium if using downloaded Playwright Chromium in both environments. Prepare Docker images with `npm run setup` for the Docker stories. The challenge launches the real headless sandbox and follows the installed app's CI restrictions.

- `npm run demos:list` lists story IDs. Choose any subset by appending IDs after `--`. With no IDs the commands run every story.
- `npm run demos:check -- template tip export` runs the same actions in Playwright with shorter pauses. Download checks open the saved HTML with networking disabled.
- `npm run demos:record -- template tip` generates temporary shot-scraper YAML storyboards in JSON syntax and writes WebM and PNG pairs to docs/public/media. Run the checks first. The output is silent. Inspect the clips for pacing, legibility and private content.
- `npm run demos:guide` measures the clips in an offline browser and writes durations.json and docs/tour.md from the catalog. Keep the grouped list in guide.cjs exhaustive. `npm run build:pages` assembles the site. Use `node scripts/site-check.cjs` to verify the deployed paths and playback locally.
- `npm run media` also refreshes the CLI cast. Publication stays manual.

Each story gets an isolated local app, library, benchmark directories and scripted provider, or the public Pages demo. Setup actions seed projects through the app API. Select controls dispatch change events. Session naming supplies a fixed response to the native prompt, which a tab recording cannot capture. The export and replay recordings reopen an offline copy verified in a separate run of the same journey. Never point a storyboard at a personal server or reuse browser credentials.

## Paid capture

The only live inference step is `npm run demos:capture -- granite-tip`. It sends a fixed example and write_file schema to Granite on OpenRouter using the normal credential lookup. It costs money, writes granite.review.json and refuses to overwrite an existing review. Inspect the generated HTML as untrusted source before manually replacing scripts/demos/granite.json. Review changes for unexpected requests and sensitive material, adapt the story if the controls change, then check and record tip again. Routine checks and recordings use no paid inference.

## Adding a lesson

Add a short task with a concrete final assertion to stories.cjs. Put reusable synthetic model replies in server.cjs. Use fictional data, visible controls and one result per clip. Add the lesson to guide.cjs and run the media and page checks. Avoid recording static information panels. Keep benchmark numbers from simulated exercises out of published performance datasets.
