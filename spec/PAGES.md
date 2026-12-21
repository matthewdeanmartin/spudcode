# Public demo and local workspace

Run npm run demo:pages for the loopback preview under /spudcode/.
Run npm run docs:setup and npm run build:pages to assemble the static product page,
demo and VitePress guide under dist/site. The product page at /spudcode/
serves complete HTML from ui/product.html and works without JavaScript.
Old #/ routes forward to demo.html with the original fragment. The public
guide lives at docs/ and sitemap.xml lists all three. When changing the site
address, update the canonical and social links, structured data, sitemap
origin, VitePress base and documentation links together. Run node scripts/site-check.cjs.

Publish only dist/site. Never upload dist or an offline transfer package.
The build rejects archives, model weights and runtime files. The only
deployment artifact is the generated directory. No Node server, provider
credentials, npm installation or browser automation library ships in it.

The static adapter offers disposable browser projects, manual edits and
recorded experiments. It does not run submitted code. Browser storage is
local to the origin and can be cleared. Use fictional samples on shared
machines. The demo has no provider connection or model download.
Eliza is exclusive to the static demo. It feeds keyword-based random tool
calls through the shared session and workflow in a disposable exercise or a browser-only project.
A text comparison replaces execution. No practice session enters benchmark data.
The installed app connects to locally served models.

## What is public

The bundled ui/runs.json contains 30 real OpenRouter sessions from the
two-app comparison. ui/template-runs.json adds 40 matched template runs.
Use scripts/template-results.cjs with the four private folders described in
[the starter report](../bench/results/spud-s22.md). Events contain relative times, tool categories, known
challenge filenames, coarse errors, edits and usage counts. There are no
raw answers, prompts, shell commands, arbitrary tool arguments, private
paths or submitted programs in the event data. Historical edits cannot be reconstructed.
The demo includes a separate, reviewed example from baseline-8 in scripts/demos/kiosk.json.
It runs in a sandboxed iframe with temporary storage. Two broken results are
screenshots of the original renders. The Python example shows recorded input
and output. Keep all other model code and local projects out of the build.
The replay uses one step per event. Timestamps show actual elapsed time.
Use the compare selector to pair the Qwen3 14B guided blog with its
baseline. See [results](../bench/results/spud-s9.md) for methodology.

To refresh locally, run node scripts/public-traces.cjs followed by the
three original run directories in baseline blog, guided blog and guided
dating order. The script verifies identity and scores. Review the diff
and data tests before publishing. Never upload private runs or .env files.
Live projects and local benchmarks sit outside the checkout by default.

## Release checks

The workflow builds without provider access. Pull requests run checks
without deploying. Only main may deploy after tests, lock verification
and the offline zizmor audit pass. The build records SHA-256 checksums
for the full site and embeds SHA-384 integrity attributes on demo scripts and styles. The deploy job alone holds
Pages and OIDC write permissions. Configure the repository's Pages source
as GitHub Actions for publication. The footer identifies the build commit.
A source checkout without Git reports an unversioned build.

Use gh actions-lock --verify after workflow changes. Regenerate with
github/gh-actions-lock v0.4.1 and review the pinned direct and transitive
commits. Run pipx run --spec zizmor==1.33.1 zizmor --offline .github/workflows.
For an optional browser check run node scripts/pages-check.cjs with Edge
and an external playwright-core installation. The check exercises the
deployed path, functional navigation, editing, storage and replay.

| Tag | Delivery |
|---|---|
| spud-s12 | Shared navigation, credits, licenses and build identity |
| spud-s13 | Named local projects, autosave and reopen |
| spud-s14 | File explorer, editing and export destination |
| spud-s15 | Installed benchmark center |
| spud-s16 | Playback, comparisons and alternate edit recovery |
| spud-s17 | Standalone demo and locked Pages workflow |
