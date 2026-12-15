'use strict';

const {createHash} = require('node:crypto');

// No wall-time heuristic. A slow first response or a new check is useful work.
class Progress {
  constructor() {
    this.files = new Set();
    this.failedChecks = new Map();
    this.steers = 0;
    this.truncated = false;
  }

  record(name, args, result) {
    if (result.path && ['Edited','Created','Updated','Appended'].includes(result.action)) {
      this.files.add(result.path);
      this.failedChecks.clear();
      this.truncated = false;
      return 'changed';
    }
    if (!this.files.size || !['bash','run','run_tests'].includes(name)) return;
    const tests = result.testResult;
    if (tests ? tests.exitCode === 0 : !result.error) return;
    const output = tests?.raw ?? result.result ?? '';
    const key = createHash('sha256').update(JSON.stringify([
      name, args.command ?? args.test_filter, tests?.exitCode ?? result.error,
      output.replace(/^\[ERROR-DIAGNOSIS\].*\n+/, ''),
    ])).digest('hex');
    const count = (this.failedChecks.get(key) || 0) + 1;
    this.failedChecks.set(key, count);
    if (count >= 3) return 'stalled';
    if (count === 2) return 'redirect';
  }
}

module.exports = {Progress};
