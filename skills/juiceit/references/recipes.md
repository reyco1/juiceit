# Recipes

## Values that work

| Effect | Duration | Shape |
| --- | --- | --- |
| Press down | 40 to 80 ms | scale .93 to .97 |
| Release pop | 200 to 320 ms | overshoot 4 to 12%, then settle |
| State change | 150 to 250 ms | `cubic-bezier(.16,1,.3,1)` |
| Particle burst | 350 to 600 ms | 8 to 24 pieces, fast out, shrinking |
| Screen shake | 150 to 300 ms | 4 to 14 px, strength falls with the square of time |
| Hitstop | 40 to 100 ms | freeze the world, not the interface |
| Haptic | 10 to 20 ms | one pulse. `[20,30,20]` for impact |

Animate `transform` and `opacity`. Animating size or position makes layout jump.

## CSS only

```css
.btn { transition: transform .25s cubic-bezier(.2,1.6,.4,1); }
.btn:active { transform: scale(.95); transition-duration: .05s; }
@media (prefers-reduced-motion: reduce) {
  .btn, .btn:active { transform: none; transition: none; }
  .btn:active { opacity: .75; }
}
```

## juice.js on a page

```html
<script src="juice.js"></script>
<button data-juice="pop">Save</button>
<button data-juice="burst win">Buy</button>
<button data-juice="pop silent">Work tool: motion, no sound</button>
```

Words: `burst`, `shake`, `silent`, and the sounds `tick pop coin thud win no`. From code:

```js
juice.pop(el, 1.5); juice.burst(x, y, { count: 20 }); juice.shake(el);
juice.sound('coin', { pitch: 1.2 }); juice.buzz(15);
juice.options.muted = true; // wire this to your mute button
```

`data-juice` celebrates the click itself. When the result comes from a server, call `juice.sound('win')` after success instead.

## Canvas and WebGL games

```js
const cam = juice.trauma({ max: 12 }); // cam.hit(.5) on impact
const size = juice.spring(1);          // size.kick(9) to bounce
let freeze = 0;                         // freeze = .06 on a big hit

function frame(dt) {
  const { x, y } = cam.step(dt);
  if (freeze > 0) { freeze -= dt; dt = 0; }
  update(dt);
  ctx.save(); ctx.translate(x, y); draw(size.step(dt)); ctx.restore();
}
```

Also worth trying: flash the struck object white for two frames, raise the pitch a little on each hit in a streak, squash along the direction of travel, and push neighbors away.

## React

```jsx
<button data-juice="pop" onClick={save}>Save</button>
```

`juice.js` listens on the document, so attributes work in any framework. Load it once.

## Good to know

- Browsers block audio until the first tap. `juice.js` starts its audio inside a tap for that reason.
- iPhone Safari does not support `navigator.vibrate`. In a native wrapper, call its haptics API instead.
