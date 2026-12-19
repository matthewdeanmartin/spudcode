# Air-gapped installation

Prepare the transfer on a connected staging computer with the same OS, processor architecture and Node version as the target. Keep a clean copy of the release for each platform. You can read this file in a text editor before installing anything.

## Choose a transfer

| Goal | Include |
| --- | --- |
| Read and search the handbook | Node.js 22.13+, the reviewed SpudCode tree including the handbook bundle and `docs/public/media` |
| Edit and run browser projects | Above, npm, full root `node_modules` including hidden files and a supported browser |
| Ask a local model for edits | Above, an approved local inference server and tool-capable model weights provisioned separately |
| Run Docker templates | Above, a working Linux amd64 Docker environment, image archive and image locks |
| Automate browser benchmarks | Full dependencies and installed Edge or Chrome |

## Stage a clean release

1. Extract the reviewed tag into a new directory. Avoid copying a working developer checkout. Keep personal settings, credentials, model weights, saved sessions and private benchmark output out of this directory.
2. For browser use, run the following from the root. The full install includes the local Python and WebAssembly tools.

```sh
npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund
```

3. For Docker, start Docker and run the following instead. The first command installs packages and builds the core, automation and grading images.

```sh
npm run setup
docker save -o spudcode-images.tar spudcode-core:local spudcode-automation:local spudcode-worker:local
docker image inspect --format "{{.Id}}" spudcode-core:local spudcode-automation:local spudcode-worker:local
```

4. Record the image IDs in order. Include the matching `.smallcode/benchmarks/images` locks. Copy the complete prepared tree, including `node_modules/.package-lock.json`. Git archives omit the installed packages and generated locks. Preserve executable permissions and package links.
5. Record the release, platform, Node version and transfer archive checksum in your approved transfer record. Verify the transferred archive against that record before extracting it on the target.

## Start on the disconnected machine

Open a terminal in the transferred directory. Run `node scripts/handbook.cjs` for a local reading server. Open the printed address and search for **quarter-hour**. Stop with Ctrl+C. This path needs only Node and the shipped files.

Before starting the workspace, confirm that the installed dependencies match the lock.

```sh
node -p "require('./scripts/web-deps.cjs').plan(process.cwd(),true).missing"
```

Expect `[]`. If packages are listed, correct the staging copy. The npm web launcher otherwise tries to install missing packages. To skip the installation hook entirely, start the browser workspace directly.

```sh
node bin/spud.js --web --mode browser --no-browser
```

Open the private launch link in a local browser. Create an **Interactive form**, preview it and check that three items at 12 total $36.00. Open **Help → Search all guides** and play a walkthrough. Neither check requires inference.

## Enable optional services

**Model.** Start the approved server on the target. In **Settings → Providers** use its loopback address, for example `http://127.0.0.1:18800/v1`. Select the model and try a small edit. Avoid cloud presets on a disconnected network.

**Docker.** Load the transferred archive and compare all three IDs with the staging record. Check the managed images against their locks. If anything differs, stop and replace the mismatched transfer.

```sh
docker load -i spudcode-images.tar
docker image inspect --format "{{.Id}}" spudcode-core:local spudcode-automation:local spudcode-worker:local
node -p "['core','automation'].map(require('./containers/managed').pinned)"
npm run test:docker
node bin/spud.js --web --mode sandbox
```

Use the SpudCode entry points for everyday work. The inherited SmallCode CLI and native benchmark drivers retain host shell access. Keep those in isolated workers.

## Update or roll back

Stop the server and back up the project library separately. Stage the new release in a fresh folder, repeat the checks and retain the previous folder and matching image archives until acceptance. Avoid mixing one release's UI, locks or handbook with another. See [troubleshooting](./troubleshooting.md) for common failures.
