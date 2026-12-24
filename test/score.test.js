import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../src/browser.js';
import { scoreTarget } from '../src/score.js';
import { parseAction } from '../src/actions.js';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());
const tap = async (name) => (await scoreTarget(`test/fixtures/${name}.html`, { actions: ['click:#b'], browser })).actions[0];

test('a dead button scores zero', async () => { assert.equal((await tap('dead')).score, 0); });

test('constant background movement is not mistaken for a response', async () => {
  assert.equal((await tap('busy')).score, 0);
});

test('a snap gets credit for speed but none for motion', async () => {
  const r = await tap('snap');
  assert.equal(r.parts.response, 1);
  assert.equal(r.parts.motion, 0);
  assert.equal(r.parts.press, 0);
});

test('lag is timed from the release', async () => {
  const r = await tap('laggy');
  assert.ok(r.latency >= 400 && r.latency <= 434, `got ${r.latency}`);
  assert.equal(r.parts.response, 0);
});

test('an eased transition with a pressed state beats a snap', async () => {
  const eased = await tap('eased'), snap = await tap('snap');
  assert.equal(eased.parts.press, 1);
  assert.ok(eased.score > snap.score + 20);
});

test('constant speed motion earns little punch', async () => {
  assert.ok((await tap('linear')).parts.punch < 0.4);
});

test('restraint rewards settling and honoring reduced motion', async () => {
  assert.equal((await tap('polite')).parts.restraint, 1);
  assert.equal((await tap('linear')).parts.restraint, 0.5);
  assert.equal((await tap('endless')).parts.restraint, 0);
});

test('dropping to an instant change counts as honoring reduced motion', async () => {
  assert.equal((await tap('instant')).parts.restraint, 1);
});

test('the same page always gets the same score', async () => {
  assert.deepEqual(await tap('eased'), await tap('eased'));
});

test('controls are found without a script', async () => {
  const r = await scoreTarget('demo/checkout/before.html', { browser });
  assert.deepEqual(r.actions.map((a) => a.action), ['Add one', 'Save', 'Add to cart']);
});

test('actions parse, and bad ones explain themselves', () => {
  assert.equal(parseAction('key:Space').key, 'Space');
  assert.throws(() => parseAction('poke it'), /Cannot read action/);
});
