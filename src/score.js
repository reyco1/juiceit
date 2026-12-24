import { PNG } from 'pngjs';
import { launch, open, toUrl, FRAME, VIEWPORT } from './browser.js';
import { parseAction, discover, locate, press, release, HOLD } from './actions.js';

export const WEIGHTS = { response: 25, press: 15, motion: 20, punch: 15, sound: 10, haptics: 5, restraint: 10 };
const FRAMES = 72;      // 1.2 s of page time
const SCALE = 0.5;      // measure at half size
const NOISE = 10;       // ignore per channel differences this small
const VISIBLE = 0.004;  // share of the target's area that must change to count
const clamp = (n) => Math.max(0, Math.min(1, n));

async function record(browser, url, action, { act, reduced, settle, setup }) {
  const s = await open(browser, url, { reduced, settle });
  try {
    for (const step of setup) await perform(s, step);
    const at = await locate(s.page, action, VIEWPORT);
    if (at.x !== null) await s.page.mouse.move(at.x, at.y);
    for (let i = 0; i < 20; i++) await s.tick(); // let hover states finish in both runs
    const from = await s.page.evaluate(() => window.__juiceit.now());
    const skip = (await s.events()).length;
    const frames = [];
    if (act) await press(s.page, action);
    for (let i = 0; i < FRAMES; i++) {
      if (act && i === HOLD) await release(s.page, action);
      await s.tick();
      frames.push(PNG.sync.read(await s.shot({ scale: SCALE })).data);
    }
    const events = (await s.events()).slice(skip).map((e) => ({ type: e.type, at: e.at - from }));
    return { frames, events, at };
  } finally { await s.close(); }
}

export async function perform(s, action) {
  const at = await locate(s.page, action, VIEWPORT);
  if (at.x !== null) await s.page.mouse.move(at.x, at.y);
  await press(s.page, action);
  for (let i = 0; i < HOLD; i++) await s.tick();
  await release(s.page, action);
  for (let i = 0; i < 40; i++) await s.tick();
}

// `acted` and `twin` are the same page at the same moments. Only one was touched,
// so every pixel that differs is there because of the input.
export function signals(acted, twin, area) {
  const target = area * SCALE * SCALE;
  const changed = [], moved = [];
  let prev = null;
  for (let f = 0; f < acted.length; f++) {
    const a = acted[f], b = twin[f], cur = new Int16Array((a.length / 4) * 3);
    let c = 0, m = 0;
    for (let i = 0, j = 0; i < a.length; i += 4) {
      for (let k = 0; k < 3; k++, j++) {
        let d = a[i + k] - b[i + k];
        if (d < NOISE && d > -NOISE) d = 0;
        cur[j] = d;
        c += Math.abs(d);
        const step = d - (prev ? prev[j] : 0);
        if (step >= NOISE || step <= -NOISE) m += Math.abs(step);
      }
    }
    changed.push(c / 765 / target);
    moved.push(m / 765 / target);
    prev = cur;
  }
  return { changed, moved };
}

export function grade({ changed, moved }, { sound, haptic, dom, reduced }) {
  const first = changed.findIndex((c) => c > VISIBLE);
  const responded = first >= 0;
  const moving = moved.filter((m) => m > VISIBLE);
  const last = moved.findLastIndex((m) => m > VISIBLE);
  // Apps that act on release are timed from the release, not from the finger going down.
  const latency = responded ? Math.round((first + 1 - (first >= HOLD ? HOLD : 0)) * FRAME) : null;
  const mean = moving.length ? moving.reduce((a, b) => a + b, 0) / moving.length : 0;
  const peak = Math.max(0, ...moving);
  const animated = moving.length > 3; // press, release and one state change are snaps, not motion

  const parts = {
    response: responded ? clamp((200 - latency) / 150) : 0,
    press: changed.slice(0, HOLD).some((c) => c > VISIBLE) ? 1 : 0,
    motion: animated ? clamp((moving.length - 3) / 9) : 0,
    punch: animated ? clamp((peak / mean - 1) / 1.5) : 0,
    sound: sound ? 1 : 0,
    haptics: haptic ? 1 : 0,
    restraint: 0,
  };
  const notes = [];
  if (!responded && !sound && !haptic) notes.push('Nothing happens. The tap is dead.');
  else {
    // Restraint: settles in time, and backs off for people who ask for less motion.
    const settles = !dom || last < 60;
    const calm = !animated || !reduced || reduced.frames <= 3 || reduced.share <= 0.6;
    parts.restraint = (settles ? 0.5 : 0) + (calm ? 0.5 : 0);
    if (!responded) notes.push('No visible change.');
    else if (latency > 100) notes.push(`First visible change takes ${latency} ms. Aim for under 100.`);
    if (responded && !parts.press) notes.push('Nothing happens while the finger is down. Add a pressed state.');
    if (responded && !animated) notes.push('The change snaps in with no motion between states.');
    if (animated && parts.punch < 0.4) notes.push('Motion moves at a constant rate. Start fast, then ease out.');
    if (!settles) notes.push('Still moving after a second. Shorten it.');
    if (!calm) notes.push('Ignores prefers-reduced-motion.');
  }
  if (!sound) notes.push('Silent.');
  if (!haptic) notes.push('No haptics.');
  const score = Math.round(Object.entries(WEIGHTS).reduce((n, [k, w]) => n + w * parts[k], 0));
  return { score, latency, movingFrames: moving.length, parts, notes };
}

const heard = (a, b, type) => a.filter((e) => e.type === type && e.at <= 250).length > b.filter((e) => e.type === type && e.at <= 250).length;
const total = (xs) => xs.reduce((a, b) => a + b, 0);

export async function scoreTarget(target, { actions = [], setup = [], settle = 1000, browser: given, onAction } = {}) {
  const url = toUrl(target);
  const browser = given || (await launch());
  try {
    let list = actions.map((a) => (typeof a === 'string' ? parseAction(a) : a));
    const before = setup.map((a) => (typeof a === 'string' ? parseAction(a) : a));
    if (!list.length) {
      const s = await open(browser, url, { settle });
      for (const step of before) await perform(s, step);
      list = await discover(s.page);
      await s.close();
      if (!list.length) throw new Error('No buttons found. For a canvas game, pass actions such as --do click@400,300 or --do key:Space.');
    }
    const results = [];
    for (const action of list) {
      const opts = { settle, setup: before };
      const [acted, twin] = await Promise.all([true, false].map((act) => record(browser, url, action, { ...opts, act })));
      const sig = signals(acted.frames, twin.frames, acted.at.area);
      let reduced = null;
      if (sig.moved.filter((m) => m > VISIBLE).length > 3) {
        const [ra, rt] = await Promise.all([true, false].map((act) => record(browser, url, action, { ...opts, act, reduced: true })));
        // A snap covers the same distance as a slide, so count moving frames as well as total change.
        const quiet = signals(ra.frames, rt.frames, ra.at.area).moved;
        reduced = { frames: quiet.filter((m) => m > VISIBLE).length, share: total(quiet) / total(sig.moved) };
      }
      const r = {
        action: action.label,
        ...grade(sig, {
          sound: heard(acted.events, twin.events, 'sound'),
          haptic: heard(acted.events, twin.events, 'haptic'),
          dom: acted.at.dom, reduced,
        }),
      };
      results.push(r);
      onAction?.(r);
    }
    return { target, score: Math.round(total(results.map((r) => r.score)) / results.length), actions: results, resolved: list };
  } finally { if (!given) await browser.close(); }
}
