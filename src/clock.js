// Runs inside the page before any app code. It replaces time and randomness so
// two loads of the same page play out identically, frame by frame.
export function installClock() {
  let now = 0, nextId = 1, seed = 0x9e3779b9;
  const timers = new Map(), positions = new WeakMap(), events = [];
  let rafs = new Map();
  const RealDate = Date, EPOCH = 1767225600000;

  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  performance.now = () => now;
  window.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(EPOCH + now); }
    static now() { return EPOCH + now; }
  };
  const add = (fn, ms, args, every) => {
    const id = nextId++;
    const wait = Math.max(0, Number(ms) || 0);
    timers.set(id, { fn, args, at: now + wait, every: every ? Math.max(1, wait) : 0 });
    return id;
  };
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, a, false);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, a, true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => { const id = nextId++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };

  const run = (fn, args) => {
    try { typeof fn === 'function' ? fn(...args) : (0, eval)(fn); }
    catch (e) { console.error(e); }
  };

  // Sound and haptics leave no pixels, so listen for the calls instead.
  const log = (type) => events.push({ type, at: now });
  const start = window.AudioScheduledSourceNode?.prototype.start;
  if (start) {
    AudioScheduledSourceNode.prototype.start = function (...a) { log('sound'); return start.apply(this, a); };
  }
  const bufferStart = window.AudioBufferSourceNode?.prototype.start;
  if (bufferStart) {
    AudioBufferSourceNode.prototype.start = function (...a) {
      if (this.buffer && this.buffer.duration > 0.01) log('sound'); // ignore silent unlock buffers
      return bufferStart.apply(this, a);
    };
  }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (!this.muted) log('sound'); return play.call(this); };
  Object.defineProperty(Navigator.prototype, 'vibrate', {
    configurable: true, writable: true,
    value(p) { if ([].concat(p).some((n) => n > 0)) log('haptic'); return true; },
  });

  function stepAnimations(dt) {
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline) continue;
      if (!positions.has(a)) {
        if (a.playState === 'paused') continue; // the app paused it, leave it
        a.pause();
        positions.set(a, 0);
      }
      const pos = positions.get(a) + dt * Math.abs(a.playbackRate || 1);
      positions.set(a, pos);
      const end = a.effect ? a.effect.getComputedTiming().endTime : 0;
      if (pos >= end) { positions.delete(a); a.finish(); } else a.currentTime = pos;
    }
  }

  Object.defineProperty(window, '__juiceit', {
    value: {
      events,
      now: () => now,
      tick(dt) {
        now += dt;
        for (let guard = 0; guard < 2000; guard++) {
          let due = null, dueId = 0;
          for (const [id, t] of timers) if (t.at <= now && (!due || t.at < due.at)) { due = t; dueId = id; }
          if (!due) break;
          if (due.every) due.at += due.every; else timers.delete(dueId);
          run(due.fn, due.args);
        }
        const batch = rafs; rafs = new Map();
        for (const fn of batch.values()) run(fn, [now]);
        stepAnimations(dt);
      },
    },
  });
}
