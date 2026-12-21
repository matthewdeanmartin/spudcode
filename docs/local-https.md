# Installed site on Windows

Use [spudcode.local](https://spudcode.local/) for the local workspace, private recordings, OpenRouter and local servers. The Pages preview uses an offline demo with Eliza and public data.

1. Use PowerShell 7, the installed Node dependencies, and an existing trusted mkcert authority. Run `npm run local:setup` once. Windows may ask for elevation to add exactly `127.0.0.2  spudcode.local` to the hosts file. Ghost keeps 127.0.0.1. Setup never installs a trust root. It writes the leaf certificate and key under `%LOCALAPPDATA%\SpudCode\https`. Keep this directory private.
2. Run `npm run local` from the checkout. Leave it running while you work. It listens only on IPv4 loopback port 443 and opens a single-use sign-in link in your default browser. Bookmark the clean URL. For a fresh login choose **Open connected tab** and retry the original link in the same profile.
3. Refresh to see edited UI assets directly from disk. Backend and recording changes reload automatically once requests and foreground jobs are idle. Open work keeps its session and existing tool instances. Reopen the project to recreate those tools. Restart the host for changes to the launcher, browser authentication or certificate. No Pages build or Git push is needed.

Finish active work, then run `npm run local:restart` from the checkout to restart HTTPS. It reuses the sign-in task if installed, otherwise starts a hidden local server. Return to the site and choose **Open connected tab**. Restarting interrupts active sessions and benchmark queues.

Stop a manual host with Ctrl+C. To run the host automatically at Windows sign-in, run `./scripts/login-task.ps1` once from the checkout. The **SpudCode local workspace** task starts under your account without opening a browser. It can run on battery and retries failures five times. To start it immediately after stopping a manual host, use `Start-ScheduledTask -TaskName 'SpudCode local workspace'`. Use Task Scheduler to disable or remove the task before uninstalling. Without this task, run `npm run local` after rebooting.

Rerun setup to renew a certificate within 30 days of expiry. To uninstall, stop the host and remove only its hosts entry and the two SpudCode certificate files. Leave the shared authority in place.
