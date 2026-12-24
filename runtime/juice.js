/*! juice.js, part of juiceit. MIT. Zero dependencies. Copy it into any web project.
 *
 *  <script src="juice.js"></script>
 *  <button data-juice="pop burst tick">Buy</button>
 *
 *  or: juice.pop(el); juice.burst(x, y); juice.sound('coin'); juice.shake(el); juice.buzz();
 */
(function (root) {
  const calm = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPRING = 'cubic-bezier(.2,1.6,.4,1)', OUT = 'cubic-bezier(.16,1,.3,1)';
  const opts = { volume: 0.25, muted: false, colors: ['#ff5a3c', '#ffb703', '#7bd389', '#3da5d9'] };
  let ctx, layer;

  // ---- touch -------------------------------------------------------------
  const down = (el) => el.animate(
    calm() ? [{ opacity: 1 }, { opacity: 0.75 }] : [{ transform: 'scale(1)' }, { transform: 'scale(.93,.9)' }],
    { duration: 60, easing: OUT, fill: 'forwards', composite: calm() ? 'replace' : 'add' });

  function pop(el, strength = 1) {
    if (calm()) return el.animate([{ opacity: 0.75 }, { opacity: 1 }], 120);
    const s = 0.1 * strength;
    return el.animate([
      { transform: `scale(${1 - s},${1 - s})`, easing: OUT },
      { transform: `scale(${1 + s * 0.6},${1 + s * 1.2})`, offset: 0.28, easing: 'ease-out' },
      { transform: `scale(${1 + s * 0.2},${1 - s * 0.3})`, offset: 0.6, easing: 'ease-out' },
      { transform: 'scale(1)' },
    ], { duration: 320, composite: 'add' });
  }

  function shake(el = document.body, strength = 1) {
    if (calm()) return;
    const k = 8 * strength, frames = [];
    for (let i = 0; i <= 8; i++) {
      const fade = (1 - i / 8) ** 2;
      frames.push({ transform: `translate(${Math.sin(i * 2.4) * k * fade}px,${Math.cos(i * 3.1) * k * fade}px)` });
    }
    return el.animate(frames, { duration: 260, composite: 'add' });
  }

  // ---- particles ---------------------------------------------------------
  function stage() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:2147483647';
    return document.body.appendChild(layer);
  }

  function burst(x, y, { count = 14, spread = 70, colors = opts.colors } = {}) {
    if (calm()) return;
    const box = stage();
    const put = (css, frames, timing) => {
      const n = document.createElement('i');
      n.style.cssText = `position:absolute;left:${x}px;top:${y}px;${css}`;
      box.appendChild(n);
      n.animate(frames, timing).onfinish = () => n.remove();
    };
    put(`width:20px;height:20px;margin:-10px;border-radius:50%;border:3px solid ${colors[0]}`,
      [{ transform: 'scale(.4)', opacity: 0.9 }, { transform: `scale(${spread / 18})`, opacity: 0 }],
      { duration: 360, easing: OUT, fill: 'forwards' });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5, d = spread * (0.6 + Math.random() * 0.6), size = 5 + Math.random() * 6;
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      put(`width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:${i % 2 ? '50%' : '2px'};background:${colors[i % colors.length]}`,
        [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx}px,${dy + 14}px) rotate(${a * 200}deg) scale(.1)`, opacity: 1 }],
        { duration: 420 + Math.random() * 160, easing: OUT, fill: 'forwards' });
    }
  }

  // ---- sound: synthesized, so there are no files to ship ------------------
  const VOICES = {
    tick: [['triangle', 700, 420, 0, 0.05]],
    pop: [['sine', 260, 720, 0, 0.09]],
    coin: [['square', 988, 988, 0, 0.06], ['square', 1319, 1319, 0.06, 0.2]],
    thud: [['sine', 160, 45, 0, 0.18]],
    win: [['triangle', 523, 523, 0, 0.12], ['triangle', 659, 659, 0.08, 0.12], ['triangle', 784, 784, 0.16, 0.25]],
    no: [['sawtooth', 200, 150, 0, 0.09], ['sawtooth', 160, 110, 0.1, 0.14]],
  };
  function sound(name = 'tick', { pitch = 1 } = {}) {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (opts.muted || !AC || !VOICES[name]) return;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
    for (const [type, f0, f1, at, len] of VOICES[name]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = type;
      o.frequency.setValueAtTime(f0 * pitch, t);
      o.frequency.exponentialRampToValueAtTime(f1 * pitch, t + len);
      g.gain.setValueAtTime(opts.volume * (type === 'square' || type === 'sawtooth' ? 0.35 : 1), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + len);
    }
  }

  const buzz = (pattern = 12) => { try { return !!navigator.vibrate && navigator.vibrate(pattern); } catch { return false; } };

  // ---- helpers for canvas and WebGL game loops ----------------------------
  // const cam = juice.trauma(); cam.hit(.5); each frame: const {x, y} = cam.step(dt)
  function trauma({ max = 14, decay = 2.2 } = {}) {
    let t = 0, clock = 0;
    return {
      hit(n = 0.4) { t = Math.min(1, t + n); },
      step(dt) {
        clock += dt; t = Math.max(0, t - decay * dt);
        const k = calm() ? 0 : t * t * max;
        return { x: k * Math.sin(clock * 71), y: k * Math.sin(clock * 97 + 2) };
      },
    };
  }
  // const s = juice.spring(1); s.kick(-6); each frame: scale = s.step(dt)
  function spring(rest = 0, { stiffness = 420, damping = 18 } = {}) {
    let v = 0, x = rest;
    return {
      kick(n) { if (!calm()) v += n; },
      step(dt) { const h = Math.min(dt, 1 / 30); v += (-stiffness * (x - rest) - damping * v) * h; x += v * h; return x; },
    };
  }

  // ---- data-juice="pop burst shake coin" ----------------------------------
  const wordsFor = (e) => {
    const el = e.target.closest && e.target.closest('[data-juice]');
    return el && !el.disabled ? [el, el.dataset.juice.split(/\s+/).filter(Boolean)] : [];
  };
  function wire() {
    let held = null;
    const letGo = () => { if (held) { held.anim.cancel(); held = null; } };
    document.addEventListener('pointerdown', (e) => {
      const [el] = wordsFor(e);
      if (el) { letGo(); held = { anim: down(el) }; }
    });
    document.addEventListener('pointerup', letGo);
    document.addEventListener('pointercancel', letGo);
    document.addEventListener('click', (e) => {
      const [el, words] = wordsFor(e);
      if (!el) return;
      const r = el.getBoundingClientRect();
      pop(el);
      buzz(words.includes('shake') ? [20, 30, 20] : 12);
      if (words.includes('burst')) burst(r.x + r.width / 2, r.y + r.height / 2);
      if (words.includes('shake')) shake(el.closest('[data-juice-stage]') || document.body);
      const voice = words.find((w) => w !== 'pop' && VOICES[w]) || (words.includes('silent') ? null : 'pop');
      if (voice) sound(voice);
    });
  }
  if (root.document) wire();

  root.juice = { pop, shake, burst, sound, buzz, trauma, spring, options: opts, calm, SPRING, OUT };
})(typeof window === 'undefined' ? globalThis : window);
