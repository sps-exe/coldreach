import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanUsername, fetchRepos } from '../src/utils/github.js';

test('accepts a username, an @name or a profile link', () => {
  for (const text of ['octocat', ' @octocat ', 'https://github.com/octocat/', 'github.com/octocat/hello?tab=readme']) assert.equal(cleanUsername(text), 'octocat');
  assert.equal(cleanUsername('https://github.com/octocat?tab=repositories'), 'octocat');
});

test('gives up on a GitHub that never answers', async () => {
  globalThis.fetch = (url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const keepAlive = setTimeout(() => {}, 1000);
  await assert.rejects(fetchRepos('octocat', 20), /took too long/);
  clearTimeout(keepAlive);
});

test('leaves out forks and the profile page', async () => {
  globalThis.fetch = async () => Response.json([{ name: 'Octocat' }, { name: 'a', fork: true }, { name: 'b', html_url: 'u' }]);
  assert.deepEqual((await fetchRepos('octocat')).map((repo) => repo.name), ['b']);
});
