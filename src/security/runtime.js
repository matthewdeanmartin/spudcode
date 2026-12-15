'use strict';

// Keep host credentials and model routing out of shell and test environments.
// Native processes still have the user's filesystem permissions.
function toolEnvironment(env = process.env) {
  const allowed = /^(?:PATH|PATHEXT|SystemRoot|COMSPEC|WINDIR|TEMP|TMP|TMPDIR|HOME|USERPROFILE|LOCALAPPDATA|APPDATA|LANG|LC_\w+|TERM|SHELL|USER|USERNAME|VIRTUAL_ENV|PYTHONPATH|JAVA_HOME|GOPATH|GOROOT|CARGO_HOME|RUSTUP_HOME|NO_COLOR|CI)$/i;
  return Object.fromEntries(Object.entries(env).filter(([key])=>allowed.test(key)));
}

function isLoopback(url) {
  return ['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname);
}

// Used only in the CLI process. The container network is the isolation
// boundary for external plugins and subprocesses that don't use fetch.
function pinFetch(baseUrl, fetcher) {
  const origin = new URL(baseUrl).origin;
  return async function pinned(input, options) {
    const url = new URL(input?.url ?? input);
    if (url.origin !== origin) throw new Error('Local-only mode blocked a different endpoint');
    return fetcher(input,{...options,redirect:'error'});
  };
}

module.exports = {toolEnvironment,isLoopback,pinFetch};
