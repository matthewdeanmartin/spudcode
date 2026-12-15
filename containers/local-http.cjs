'use strict';

// The noninteractive CLI uses buffered chat completions. Avoid fetch's
// independent header deadline on this one loopback endpoint. The agent
// supervisor owns the pass deadline and terminates the child process group.
const http = require('node:http');
const original = global.fetch;
global.fetch = function (url, options = {}) {
  if (String(url) !== 'http://127.0.0.1:8080/v1/chat/completions' ||
      options.method !== 'POST' || typeof options.body !== 'string') {
    return original(url, options);
  }
  return new Promise((resolve, reject) => {
    const req = http.request(url, {
      method: 'POST', headers: options.headers,
      signal: AbortSignal.timeout(766000),
    }, res => {
      let size = 0;
      const chunks = [];
      res.on('data', chunk => {
        size += chunk.length;
        if (size > 4 * 1024 * 1024) res.destroy(new Error('Response exceeds 4 MiB'));
        else chunks.push(chunk);
      });
      res.on('error', reject);
      res.on('end', () => resolve(new Response(Buffer.concat(chunks), {
        status: res.statusCode, headers: res.headers,
      })));
    });
    req.on('error', reject);
    req.end(options.body);
  });
};
