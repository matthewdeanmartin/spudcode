import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as app from '../src/app.mjs';

test('module loads', () => assert.ok(app));
