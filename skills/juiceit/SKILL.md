---
name: juiceit
description: Make a web app or browser game feel good to use, and prove it. Use when the user says "juice this", "juice it", or asks for game feel, polish, better feedback, micro interactions, haptics or satisfying buttons, or says an app feels flat, dead, cheap or lifeless.
---

# juiceit

You cannot feel a tap, so measure it. `juiceit` loads a page twice with time frozen, taps one copy, and scores everything that differs. Work in a loop: measure, fix, measure again, show the clip.

Run it with `npx github:reyco1/juiceit <command>`. If it reports no Chromium, run `npx playwright install chromium`. Clips need `ffmpeg`.

## 1. Find the moments that matter

Start the app. List the 3 to 5 actions a person does most, or cares about most: the main button, the like, the jump, the hit, the win. Skip the rest. An app where everything celebrates is exhausting.

Keep a copy of the original so you can compare later: a git worktree served on another port, or a copy of the HTML file.

## 2. Measure

```
npx github:reyco1/juiceit score http://localhost:3000 --do "click:#buy" --do "click:.like" --json
```

Actions are `click:<selector>`, `click@x,y` (canvas games, in an 800 x 600 window) and `key:<Key>`. Use `--setup "click:#start"` to get past a title screen. Every note in the output names one flat moment.

## 3. Fix the notes, in this order

1. **Response.** Something visible within 100 ms. If the work is slow, show the pressed or pending state immediately.
2. **Press.** React when the finger goes down, not only when it lifts.
3. **Motion.** Move between states instead of snapping.
4. **Punch.** Start fast, then ease out. Never linear.
5. **Sound and haptics.** Only when they suit the product. See below.
6. **Restraint.** Finished within a second. Honors `prefers-reduced-motion`.

Use what the project already has first: its CSS, its motion library, its audio engine. If it has nothing, `npx github:reyco1/juiceit add src/lib` copies in `juice.js`, one file with no dependencies. Exact values and code are in `references/recipes.md`. Read it before writing effects.

## 4. Match the strength to the moment

| Moment | Strength |
| --- | --- |
| Typing, toggles, tabs | Pressed state and a 120 to 200 ms ease. Nothing else. |
| Like, add, save, collect | Pop, small burst, short sound |
| Hit, crash, big win | Shake, hitstop, large burst, layered sound |

Match the product too. A bank, a clinic or a tool people use all day should stop at the first row, and stay silent. **Do not add sound to a non-game without asking.** An action that failed or lost something must never celebrate.

## 5. Prove it

```
npx github:reyco1/juiceit compare http://localhost:3001 http://localhost:3000 --do "click:#buy" --clip juice.mp4
```

Watch the clip, or look at several of its frames, before you show it to anyone. Check that nothing covers text, that layout does not jump, and that ten fast taps in a row still work.

Then report: the two scores, what you changed, the clip, and anything you left alone on purpose.

## Do not chase 100

The score checks that feedback exists, is fast and is well shaped. It cannot tell charming from tacky. A silent work tool with excellent feel tops out at 85, and that is the right answer. Never add an effect only to raise the number, and never call a score proof that people will like it.
