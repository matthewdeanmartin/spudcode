import { test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index.mjs';

test('GET greeting', async () => {
  const response = await app.request('/hello/Ada');
  assert.equal(await response.text(), 'Hello, Ada!');
});
