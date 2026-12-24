#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { cpSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { scoreTarget, WEIGHTS } from '../src/score.js';
import { film } from '../src/film.js';
import { launch } from '../src/browser.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HELP = `juiceit: measure how an app feels, then make it feel better

  juiceit score <url|file>              score what happens when you tap things
  juiceit compare <before> <after>      score both, side by side
  juiceit add [folder]                  copy juice.js into a project
  juiceit install [--global]            install the skill for Claude Code, Codex and Cursor

Options
  --do <action>     click:<selector>, click@x,y or key:<Key>. Repeat for more.
                    Left out, juiceit taps the first five visible controls.
  --setup <action>  run this first, for example click:#start. Repeat for more.
  --settle <ms>     page time to wait before tapping (default 1000)
  --clip <file>     with compare: save a side by side .mp4 or .gif (needs ffmpeg)
  --min <n>         exit with code 1 when the score is below n
  --json            print JSON`;

const { values: o, positionals: [cmd, ...rest] } = parseArgs({
  allowPositionals: true,
  options: {
    do: { type: 'string', multiple: true, default: [] }, setup: { type: 'string', multiple: true, default: [] },
    settle: { type: 'string', default: '1000' }, clip: { type: 'string' }, min: { type: 'string' },
    json: { type: 'boolean', default: false }, global: { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h', default: false },
  },
});
const print = (...a) => { if (!o.json) console.log(...a); };

function report(r) {
  print(`\n  ${r.target}   ${r.score} / 100`);
  for (const a of r.actions) {
    print(`\n  ${String(a.score).padStart(3)}  ${a.action}`);
    print('       ' + Object.keys(WEIGHTS).map((k) => `${k} ${Math.round(a.parts[k] * WEIGHTS[k])}/${WEIGHTS[k]}`).join('  '));
    for (const n of a.notes) print(`       > ${n}`);
  }
}

async function main() {
  if (o.help || !cmd) return console.log(HELP);
  const common = { actions: o.do, setup: o.setup, settle: Number(o.settle) };
  if (cmd === 'score') {
    if (!rest[0]) throw new Error('Give me a URL or an HTML file.');
    const r = await scoreTarget(rest[0], common);
    delete r.resolved;
    report(r);
    if (o.json) console.log(JSON.stringify(r, null, 2));
    if (o.min && r.score < Number(o.min)) process.exitCode = 1;
  } else if (cmd === 'compare') {
    if (rest.length < 2) throw new Error('Give me a before and an after.');
    if (o.clip && o.setup.length) throw new Error('--clip does not support --setup yet. Put the setup steps first in --do instead.');
    const browser = await launch();
    try {
      const before = await scoreTarget(rest[0], { ...common, browser });
      const after = await scoreTarget(rest[1], { ...common, browser });
      report(before); report(after);
      print(`\n  ${before.score} -> ${after.score}`);
      if (o.clip) {
        await film(rest[0], rest[1], { actions: before.resolved, out: resolve(o.clip), scores: [before.score, after.score], settle: common.settle, browser });
        print(`  Clip saved to ${o.clip}`);
      }
      delete before.resolved; delete after.resolved;
      if (o.json) console.log(JSON.stringify({ before, after, clip: o.clip }, null, 2));
      if (o.min && after.score < Number(o.min)) process.exitCode = 1;
    } finally { await browser.close(); }
  } else if (cmd === 'add') {
    const dir = resolve(rest[0] || '.'), to = join(dir, 'juice.js');
    if (existsSync(to)) throw new Error(`${to} already exists. Move it first.`);
    mkdirSync(dir, { recursive: true });
    copyFileSync(join(ROOT, 'runtime/juice.js'), to);
    console.log(`Added ${to}`);
  } else if (cmd === 'install') {
    const base = o.global ? homedir() : process.cwd();
    for (const d of ['.claude/skills', '.agents/skills', '.cursor/skills']) {
      cpSync(join(ROOT, 'skills/juiceit'), join(base, d, 'juiceit'), { recursive: true });
      console.log(`Installed ${join(base, d, 'juiceit')}`);
    }
    console.log('Now tell your agent: juice this');
  } else throw new Error(`Unknown command "${cmd}".\n\n${HELP}`);
}
main().catch((e) => { console.error(`juiceit: ${e.message}`); process.exitCode = 2; });
