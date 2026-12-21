# Air-gapped installation

Prepare the transfer on a connected staging computer with the same OS, processor architecture and Node version as the target. Keep a clean copy of the release for each platform. You can read this file in a text editor before installing anything.

## Prepare a transfer folder

Build this folder for your own machines. SpudCode publishes the builder and source code only. Keep the generated folder, ZIP and any included model weights out of Git, release assets and public sites.

Use a trusted, committed Git checkout on a connected staging machine. Run `npm run prepare:offline -- --node --llama` to create a fresh folder under `dist`. This copies the staging Node executable with its license, installs locked packages and includes a verified llama.cpp build where supported. The app comes from the current commit. Uncommitted edits, installed credentials and personal projects stay behind.

To include a model, use `npm run prepare:offline -- --node --model spud-ministral-3-3b`. Check redistribution permissions for the model and included software. The builder reuses verified files in the SpudCode cache or runs `hf download` for missing parts. Install the Hugging Face CLI first. To use an existing local runtime and Node installation, omit all options.

Keep the printed SHA-256 of `SHA256SUMS.json` in your trusted transfer record. Copy the complete folder including hidden files. Check the manifest digest against your record and verify the package on the target before running it. On Windows run `.\node.exe scripts/portable.cjs --verify` or use `./node scripts/portable.cjs --verify` on macOS or Linux. Use `node` if you omitted the runtime. Launch **Start SpudCode.cmd** or run `sh "Start SpudCode.command"`. A matching browser is required. For a bundled model, choose llama.cpp and leave the file path blank to use the supplied weights.

## Choose a manual transfer

| Goal | Include |
| --- | --- |
| Read and search the handbook | Node.js 22.13+, the reviewed SpudCode tree including the handbook bundle and `docs/public/media` |
| Edit and run browser projects | Above, npm, full root `node_modules` including hidden files and a supported browser |
| Ask a local model for edits | Above, an approved local inference server and tool-capable model weights provisioned separately |
| Automate browser benchmarks | Full dependencies and installed Edge or Chrome |

## Stage a clean release

1. Extract the reviewed tag into a new directory. Avoid copying a working developer checkout. Keep personal settings, credentials, model weights, saved sessions and private benchmark output out of this directory.
2. For browser use, run the following from the root. The full install includes the local Python and WebAssembly tools.

```sh
npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund
```

3. Copy the complete prepared tree, including `node_modules/.package-lock.json`. Git archives omit the installed packages. Preserve executable permissions and package links.
4. Record the release, platform, Node version and transfer archive checksum in your approved transfer record. Verify the transferred archive against that record before extracting it on the target.

## Start on the disconnected machine

Open a terminal in the transferred directory. Run `node scripts/handbook.cjs` for a local reading server. Open the printed address and search for **quarter-hour**. Stop with Ctrl+C. This path needs only Node and the shipped files.

Before starting the workspace, confirm that the installed dependencies match the lock.

```sh
node -p "require('./scripts/web-deps.cjs').plan(process.cwd(),true).missing"
```

Expect `[]`. If packages are listed, correct the staging copy. The npm web launcher otherwise tries to install missing packages. To skip the installation hook entirely, start the browser workspace directly.

```sh
node scripts/web.cjs --no-browser
```

Open the private launch link in a local browser. Create an **Interactive form**, preview it and check that three items at 12 total $36.00. Open **Help → Search all guides** and play a walkthrough. Neither check requires inference.

## Enable optional services

**Model.** Start the approved server on the target. In **Settings → Providers** use its loopback address, for example `http://127.0.0.1:18800/v1`. Select the model and try a small edit. Avoid cloud presets on a disconnected network.

## Update or roll back

Stop the server and back up the project library separately. Stage the new release in a fresh folder, repeat the checks and retain the previous folder until acceptance. Avoid mixing one release's UI, locks or handbook with another. See [troubleshooting](./troubleshooting.md) for common failures.
