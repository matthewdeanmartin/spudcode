# Offline installation

On a connected staging machine, extract a reviewed tag and run `npm run setup`. Transfer the reviewed copy with its root node_modules, the locks in `.smallcode/benchmarks/images` and the corresponding Docker image archives made with `docker save`. Include the grading image for benchmarks. Rebuilds need package networks.

On the target use `docker load`, compare image IDs against trusted locks and run `npm test` and `npm run test:docker`. Provide a separately approved local model server. Keep credentials, private benchmark logs, model weights and workspaces out of the distribution.

Vue, USWDS styles and fonts are vendored locally. The documentation build has its own dependency lock. The installed app does not require it.

Use the SpudCode entry point through `npm run web` or `npm run cli`. The inherited SmallCode CLI and native benchmark drivers retain host shell access. Keep them inside isolated workers. Docker isolation depends on a trusted host, images and Docker installation. Review exported code before use.
