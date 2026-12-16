import { test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index.mjs';

test('app loads', () => assert.equal(typeof app.request, 'function'));
