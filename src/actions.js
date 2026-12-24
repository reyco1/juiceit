// "click:#buy", "click@400,300", "key:Space"
export function parseAction(text) {
  let m;
  if ((m = /^click@(\d+),(\d+)$/.exec(text))) return { type: 'point', x: +m[1], y: +m[2], label: text };
  if ((m = /^click:(.+)$/.exec(text))) return { type: 'selector', selector: m[1], label: text };
  if ((m = /^key:(.+)$/.exec(text))) return { type: 'key', key: m[1], label: text };
  throw new Error(`Cannot read action "${text}". Use click:<selector>, click@x,y or key:<Key>.`);
}

// With no script given, tap the first few visible controls.
export function discover(page, limit = 5) {
  return page.evaluate((max) => {
    const out = [];
    const seen = document.querySelectorAll('button, [role=button], input[type=submit], input[type=button], input[type=checkbox], [role=switch], summary, a.button, a.btn');
    for (const el of seen) {
      const r = el.getBoundingClientRect();
      const x = Math.round(r.x + r.width / 2), y = Math.round(r.y + r.height / 2);
      if (r.width < 8 || r.height < 8 || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || el.disabled) continue;
      const top = document.elementFromPoint(x, y);
      if (!top || !(el === top || el.contains(top))) continue;
      const name = (el.getAttribute('aria-label') || el.textContent || el.value || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      out.push({ type: 'point', x, y, label: name || el.tagName.toLowerCase() });
      if (out.length >= max) break;
    }
    return out;
  }, limit);
}

// Where to press, and how big the thing being pressed is.
export async function locate(page, action, viewport) {
  if (action.type === 'key') return { x: null, y: null, area: 6400, dom: false };
  let { x, y } = action;
  if (action.type === 'selector') {
    const box = await page.locator(action.selector).first().boundingBox({ timeout: 3000 });
    if (!box) throw new Error(`${action.label} is not visible`);
    x = box.x + box.width / 2; y = box.y + box.height / 2;
  }
  const hit = await page.evaluate(([px, py]) => {
    const el = document.elementFromPoint(px, py);
    if (!el || el.tagName === 'CANVAS') return null;
    const c = el.closest('button, a, [role=button], [role=switch], input, summary, label') || el;
    const r = c.getBoundingClientRect();
    return r.width * r.height;
  }, [x, y]);
  // Canvas targets have no box to measure, so assume an 80 x 80 object.
  const area = hit === null ? 6400 : Math.min(Math.max(hit, 400), viewport.width * viewport.height * 0.25);
  return { x, y, area, dom: hit !== null };
}

export const HOLD = 5; // frames between press and release, about 83 ms
export async function press(page, action, at) {
  if (action.type === 'key') await page.keyboard.down(action.key); else await page.mouse.down();
}
export async function release(page, action) {
  if (action.type === 'key') await page.keyboard.up(action.key); else await page.mouse.up();
}
