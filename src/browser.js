import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installClock } from './clock.js';

export const FRAME = 1000 / 60;
export const VIEWPORT = { width: 800, height: 600 };

export async function launch() {
  const args = ['--autoplay-policy=no-user-gesture-required', '--mute-audio'];
  const tries = [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  let last;
  for (const t of tries) {
    try { return await chromium.launch({ ...t, args }); } catch (e) { last = e; }
  }
  throw new Error(`No Chromium found. Run: npx playwright install chromium\n(${last.message.split('\n')[0]})`);
}

export function toUrl(target) {
  if (/^(https?|file):/.test(target)) return target;
  const path = resolve(target);
  if (!existsSync(path)) throw new Error(`Not found: ${target}`);
  return pathToFileURL(path).href;
}

// Opens the page with time frozen, then lets it settle for `settle` ms of page time.
export async function open(browser, url, { reduced = false, settle = 1000, viewport = VIEWPORT } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: reduced ? 'reduce' : 'no-preference', deviceScaleFactor: 1 });
  await context.addInitScript(installClock);
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  const cdp = await context.newCDPSession(page);
  const s = {
    page,
    tick: () => page.evaluate((dt) => window.__juiceit.tick(dt), FRAME),
    events: () => page.evaluate(() => window.__juiceit.events.slice()),
    shot: async (o = {}) => {
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: o.jpeg ? 'jpeg' : 'png', ...(o.jpeg ? { quality: 92 } : {}), optimizeForSpeed: !o.jpeg,
        ...(o.scale ? { clip: { x: 0, y: 0, ...viewport, scale: o.scale } } : {}),
      });
      return Buffer.from(data, 'base64');
    },
    close: () => context.close(),
  };
  for (let t = 0; t < settle; t += FRAME) await s.tick();
  return s;
}
