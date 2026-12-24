import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, open, toUrl, VIEWPORT } from './browser.js';
import { locate, press, release, HOLD } from './actions.js';

const LEAD = 24, TAIL = 54; // frames before the first tap, and after each one

async function* play(browser, target, actions, settle) {
  const s = await open(browser, toUrl(target), { settle });
  let pointer = { x: VIEWPORT.width / 2, y: VIEWPORT.height - 40 }, seen = (await s.events()).length;
  const frame = async (down) => {
    await s.tick();
    const ev = await s.events();
    const fresh = ev.slice(seen).map((e) => e.type); seen = ev.length;
    return { image: (await s.shot({ jpeg: true })).toString('base64'), pointer: { ...pointer }, down, fresh };
  };
  try {
    for (const a of actions) {
      const at = await locate(s.page, a, VIEWPORT).catch(() => null);
      const from = { ...pointer }, to = at && at.x !== null ? at : from;
      for (let i = 1; i <= LEAD; i++) {
        const t = i / LEAD, e = t * t * (3 - 2 * t);
        pointer = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
        await s.page.mouse.move(pointer.x, pointer.y);
        yield await frame(false);
      }
      if (at) await press(s.page, a);
      for (let i = 0; i < HOLD; i++) yield await frame(!!at);
      if (at) await release(s.page, a);
      for (let i = 0; i < TAIL; i++) yield await frame(false);
    }
  } finally { await s.close(); }
}

// Draws one 1280 x 640 frame of the side by side.
function painter({ scores }) {
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 640;
  const g = cv.getContext('2d'), W = 624, H = 468, Y = 108;
  const glow = [{ sound: 0, haptic: 0 }, { sound: 0, haptic: 0 }];
  const load = (b) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/jpeg;base64,' + b; });
  window.paint = async (pair) => {
    const imgs = await Promise.all(pair.map((p) => load(p.image)));
    g.fillStyle = '#16211d'; g.fillRect(0, 0, 1280, 640);
    pair.forEach((p, k) => {
      const X = k ? 648 : 8;
      g.drawImage(imgs[k], X, Y, W, H);
      const px = X + p.pointer.x * W / 800, py = Y + p.pointer.y * H / 600, r = p.down ? 11 : 15;
      g.beginPath(); g.arc(px, py, r, 0, 7); g.fillStyle = p.down ? '#16211d55' : '#16211d1a'; g.fill();
      g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#16211d'; g.stroke();
      g.textAlign = 'left'; g.fillStyle = k ? '#ffb703' : '#a9b8b0'; g.font = '700 38px system-ui, sans-serif';
      g.fillText(k ? 'After' : 'Before', X + 8, 68);
      if (scores) { g.textAlign = 'right'; g.font = '800 64px system-ui, sans-serif'; g.fillText(scores[k], X + W - 8, 78); }
      g.textAlign = 'left'; g.font = '600 22px system-ui, sans-serif';
      ['sound', 'haptic'].forEach((type, n) => {
        glow[k][type] = p.fresh.includes(type) ? 1 : glow[k][type] * 0.94;
        const on = glow[k][type] > 0.15;
        g.fillStyle = on ? '#ffb703' : '#4b5c54';
        g.beginPath(); g.arc(X + 18 + n * 130, 609, 7, 0, 7); g.fill();
        g.fillText(type, X + 34 + n * 130, 616);
      });
    });
    return cv.toDataURL('image/jpeg', 0.93).slice(23);
  };
}

export async function film(before, after, { actions, out, scores, settle = 1000, browser: given } = {}) {
  mkdirSync(dirname(out), { recursive: true });
  const browser = given || (await launch());
  const gif = out.endsWith('.gif');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-',
    ...(gif ? ['-vf', 'fps=25,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none:diff_mode=rectangle']
      : ['-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-vf', 'scale=out_range=tv,format=yuv420p', '-movflags', '+faststart']), out]);
  let failure = '';
  ff.stderr.on('data', (d) => { failure += d; });
  ff.stdin.on('error', () => {});
  const done = new Promise((ok, no) => {
    ff.on('error', () => no(new Error('ffmpeg is needed to make clips. Install it, or drop --clip.')));
    ff.on('close', (code) => (code ? no(new Error(`ffmpeg failed: ${failure}`)) : ok()));
  });
  done.catch(() => {});
  try {
    const canvas = await browser.newPage();
    await canvas.evaluate(painter, { scores });
    const [a, b] = [before, after].map((t) => play(browser, t, actions, settle));
    for (;;) {
      const [x, y] = await Promise.all([a.next(), b.next()]);
      if (x.done || y.done) break;
      const data = Buffer.from(await canvas.evaluate((p) => window.paint(p), [x.value, y.value]), 'base64');
      if (!ff.stdin.write(data)) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), done]);
    }
    await canvas.close();
    ff.stdin.end();
    await done;
  } finally { ff.stdin.end(); if (!given) await browser.close(); }
  return out;
}
