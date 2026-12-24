<p align="center"><a href="https://reyco1.github.io/juiceit/"><img src="media/banner.svg" width="100%" alt="juiceit. A fingertip taps the fruit dotting each letter. The fruit bursts and the letters jump."></a></p>

<h3 align="center">Your AI agent can build an app that works.<br>It cannot tell that it feels dead.</h3>

<p align="center">juiceit taps your app, scores how it feels, fixes the flat moments and shows you the before and after.</p>

<h3 align="center"><a href="https://reyco1.github.io/juiceit/">Tap the demo and feel the difference</a></h3>

<p align="center"><img src="media/orchard.gif" width="100%" alt="The same three taps in two versions of a fruit picking game. Before: fruit disappears. After: fruit bursts, neighbors jump, sound and haptics fire."></p>

## Try it

```
npx github:reyco1/juiceit install
```

Then tell your agent:

> **juice this**

Works with Claude Code, Codex and Cursor. Needs Node 20 or newer and Chrome (or `npx playwright install chromium`). Clips also need `ffmpeg`.

<details>
<summary>Install as a Claude Code plugin instead</summary>

```
/plugin marketplace add reyco1/juiceit
/plugin install juiceit@juiceit
```

</details>

## What it feels for

<p align="center"><img src="media/checks.svg" width="800" alt="Six checks, each showing a flat control beside a juiced one. Response, 25 points. Press, 15. Motion, 20. Punch, 15. Sound and haptics, 10 plus 5. Restraint, 10."></p>

## Or run it yourself

```
npx github:reyco1/juiceit score http://localhost:3000
```

```
  demo/checkout/before.html   35 / 100

   35  Add to cart
       response 25/25  press 0/15  motion 0/20  punch 0/15  sound 0/10  haptics 0/5  restraint 10/10
       > Nothing happens while the finger is down. Add a pressed state.
       > The change snaps in with no motion between states.
       > Silent.
       > No haptics.
```

| Command | What it does |
| --- | --- |
| `score <url or file>` | Taps the first five controls and scores each one |
| `compare <before> <after> --clip out.mp4` | Scores both and saves the side by side. `.gif` works too |
| `add [folder]` | Copies in `juice.js`, a single effects file with no dependencies |
| `install [--global]` | Installs the skill |

For a canvas game, say where to tap: `--do click@400,300` or `--do key:Space`. To fail a build when the feel drops, add `--min 60`.

## How it can measure a feeling

It opens your page twice, with time and randomness frozen so both copies play out identically. Then it taps one of them. **Every pixel that differs is there because of the tap**, even in a game where everything is already moving.

<details>
<summary>The exact scoring rules</summary>

| Points | Checks |
| --- | --- |
| 25 response | Something visible within 50 ms, fading to zero at 200 ms |
| 15 press | It reacts while the finger is still down |
| 20 motion | It moves between states instead of snapping |
| 15 punch | It starts fast and eases out |
| 10 sound | A sound starts within 250 ms |
| 5 haptics | The phone is asked to vibrate within 250 ms |
| 10 restraint | It settles within a second, and honors reduced motion |

</details>

### Checked on switches we did not write

Default switches, one tap each, version 0.1.0 of juiceit:

| Switch | Score |
| --- | --- |
| Material Web 2.5.0 | 78 |
| Bootstrap 5.3.9 | 78 |
| Pico 2.1.1 | 73 |
| Unstyled browser checkbox | 50 |
| Shoelace 2.20.1 | 49 |

None of them make sound or vibrate, and a switch usually should not, so 85 is the practical ceiling here. This is one control from each library. It is not a ranking of the libraries.

## This README scores 0 / 100

We ran juiceit on the banner at the top. It moves on its own, but tap it and nothing happens, so it gets nothing. GitHub does not let a README react to you, and the tool is not fooled by decoration. [This page can react](https://reyco1.github.io/juiceit/), so go tap that instead.

Your app has no such excuse.

## What the score cannot tell you

- **Whether it is tasteful.** It checks that feedback exists, is fast and is well shaped. A person still has to watch the clip.
- **Whether people will like it.** The weights are our judgment, not the result of a study. Argue with them in an issue.
- **That 100 is the goal.** A calm work tool should not chirp. The skill tells your agent to stop early for products like that.
- **That the after demo is impressive for scoring 100.** We wrote both. It shows what the range looks like.

## Limits today

- Web pages and browser games only. Native iOS and Android are not supported.
- It measures in an 800 x 600 window with a mouse, not a real finger on a real phone.
- Clips show when sound and haptics fire, but have no audio track.
- iPhone Safari does not support web vibration, so haptics only reach Android browsers and native wrappers.
- Pages that depend on live servers, video or web workers may not play out identically twice.

## Contributing

`npm install && npm test`. The most useful thing you can send is a page where the score is wrong.

MIT
