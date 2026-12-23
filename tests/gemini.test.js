import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWithGemini } from '../src/utils/gemini.js';

const reply = (status, body) => new Response(JSON.stringify(body), { status });
const answer = (text, finishReason = 'STOP') => reply(200, { candidates: [{ finishReason, content: { parts: [{ text }] } }] });
const models = (...names) => reply(200, { models: names.map((name) => ({ name: `models/${name}`, supportedGenerationMethods: ['generateContent'] })) });

const good = { versions: [{ label: 'A', subject: '', message: 'Hi' }] };

const fakeGoogle = (...replies) => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return replies.shift();
  };
  return calls;
};

test('picks a current model and keeps the key out of the URL', async () => {
  const calls = fakeGoogle(models('gemini-9-tts', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'), answer('{"versions":[{"label":"A","subject":"","message":"Hi"}]}'));
  assert.deepEqual(await generateWithGemini('key-a', {}), good);
  assert.match(calls[1].url, /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.ok(calls.every(({ url, options }) => !url.includes('key-a') && options.headers['x-goog-api-key'] === 'key-a'));
});

test('asks again once when an answer is cut off', async () => {
  const calls = fakeGoogle(models('gemini-3.6-flash'), answer('{"ver', 'MAX_TOKENS'), answer(JSON.stringify(good)));
  assert.deepEqual(await generateWithGemini('key-b', {}), good);
  assert.equal(calls.length, 3);
});

test('tells a used-up quota apart from a wrong key', async () => {
  fakeGoogle(reply(429, { error: { message: 'Quota exceeded' } }));
  await assert.rejects(generateWithGemini('key-c', {}), { busy: true });
  fakeGoogle(reply(400, { error: { message: 'API key not valid.' } }));
  await assert.rejects(generateWithGemini('key-d', {}), { busy: false, message: /did not accept this API key/ });
});

test('refuses answers that have no usable message', async () => {
  for (const [i, bad] of [null, {}, { versions: null }, { versions: [] }, { versions: [{ label: 'A' }] }].entries()) {
    fakeGoogle(models('gemini-3.6-flash'), answer(JSON.stringify(bad)), answer(JSON.stringify(bad)));
    await assert.rejects(generateWithGemini(`key-bad-${i}`, {}), /could not be read/);
  }
});
