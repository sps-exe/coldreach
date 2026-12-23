import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { page } from '../build.mjs';

test('the public page is one file with all of the code and nothing loaded from elsewhere', () => {
  assert.doesNotMatch(page, /<link rel="stylesheet"|<script[^>]+src=|^import |^export /m);
  assert.match(page, /@media \(prefers-reduced-motion/);
  const parts = ['src', 'src/utils', 'src/components'].flatMap((dir) => readdirSync(new URL(`../${dir}/`, import.meta.url))).filter((name) => name.endsWith('.js'));
  assert.equal(parts.length, 10, 'a new file must be added to SCRIPTS in build.mjs');
});
