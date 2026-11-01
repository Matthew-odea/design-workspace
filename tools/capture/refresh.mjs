// Re-capture screen sets and paste them into Figma, in one go.
//   node refresh.mjs <set> ...     e.g. node refresh.mjs oral-instructor oral-student
//   node refresh.mjs <set>:<screen>,<screen>   only those screens of a set (weekly.mjs retries failed screens this way)
//   --serial                       one browser per set, on the set's logins themselves; sets on the same login profile
//                                  take turns (weekly.mjs uses this)
// The pages take the time, not the converting (5-40s a screen, about 1s of it converting), so each set's screens are
// split across 3 browsers, and every set runs at once. Each browser gets its own copy of the set's logins:
// .profile-<set>, or .profile-<kind> for a set named <kind>-<anything>, or else .profile.
// Only this run's captures are pasted: out/<set>/ still holds a failed screen's last capture, which would come back
// looking new. A set that exports a leak check (`check`) isn't pasted if it finds any. It pastes with copy.mjs (the
// usual pop-up), then writes out/flow-swap.js, Figma plugin code that moves the new frames of each set with a `flow`
// export onto its page (`flow.page`, a node id in the Figma file), in place of their old copies. Run it with
// the Figma MCP's use_figma. It returns the frames it couldn't find: a screen that failed (its old frame stays), or a
// paste that never landed (copy.mjs can't see into Figma). What failed, leaked and was pasted goes in out/refresh.json.
import { execFile, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';
import { workspace } from './workspace.mjs';

const here = new URL('.', import.meta.url).pathname;
// Several browsers on copies of one login can sign each other out, so --serial gives each set one browser, on its
// own profile.
const serial = process.argv.includes('--serial');
const BROWSERS = serial ? 1 : 3; // per set, so three sets run 9 headless browsers
const only = Object.fromEntries(process.argv.slice(2).filter((a) => a !== '--serial').map((a) => [a.split(':')[0], a.split(':')[1]?.split(',')]));
const sets = Object.keys(only);
if (!sets.length) throw new Error('Name the sets to refresh, e.g. node refresh.mjs oral-instructor oral-student');
const logins = (set) => [`.profile-${set}`, `.profile-${set.split('-')[0]}`].find((p) => existsSync(here + p)) ?? '.profile';

const started = Date.now();
const tmp = mkdtempSync(`${tmpdir()}/refresh-`);
const flows = {};
const names = {};
try {
  const refresh = async (set) => {
    const { default: all, flow } = await import(`${here}screens/${set}.mjs`);
    if (flow) flows[set] = flow;
    const screens = all.filter((s) => !only[set] || only[set].includes(s.name));
    names[set] = screens.map((s) => s.name);
    const shards = Array.from({ length: Math.min(BROWSERS, screens.length) }, (_, i) => screens.filter((_, j) => j % BROWSERS === i));
    await Promise.all(
      shards.map(async (shard, i) => {
        const profile = serial ? here + logins(set) : `${tmp}/${set}-${i}`;
        if (!serial) cpSync(here + logins(set), profile, { recursive: true, filter: (src) => !/Singleton(Lock|Socket|Cookie)$/.test(src) });
        const args = ['capture.mjs', '--profile', profile, '--only', shard.map((s) => s.name).join(','), `screens/${set}.mjs`];
        const out = await promisify(execFile)(process.execPath, args, { cwd: here, maxBuffer: 1 << 26 }).catch((err) => err);
        process.stdout.write(`${out.stdout ?? ''}${out.stderr ?? out.message}`.replace(/^Next: .*\n/m, '').replace(/^(?=.)/gm, `${set} `));
      }),
    );
  };
  if (serial) {
    // A profile can be open in one browser at a time, so sets on the same one take turns; the rest run at once.
    const turns = Object.groupBy(sets, logins);
    await Promise.all(Object.values(turns).map(async (turn) => { for (const set of turn) await refresh(set); }));
  } else await Promise.all(sets.map(refresh));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const fresh = {};
const failed = {};
const leaked = [];
for (const set of sets) {
  const dir = `out/${set}`;
  const files = readdirSync(here + dir).filter((f) => f.endsWith('.html') && statSync(`${here}${dir}/${f}`).mtimeMs >= started);
  failed[set] = names[set].filter((n) => !files.includes(`${n}.html`));
  if (failed[set].length) console.error(`${set}: ${failed[set].length} screens failed, so their old frames stay.`);
  const { check } = await import(`${here}screens/${set}.mjs`);
  if (check && (await check([set]))) {
    console.error(`${set}: the leak check found real details, so it isn't pasted.`);
    leaked.push(set);
  } else if (files.length) fresh[set] = files.map((f) => `${dir}/${f}`);
}
// Pastes of up to about 100 captures went in fine (2 Oct), so bigger runs go in batches.
const batches = [[]];
for (const files of Object.values(fresh)) {
  if (batches.at(-1).length && batches.at(-1).length + files.length > 100) batches.push([]);
  batches.at(-1).push(...files);
}
// A set's files are all in one batch. copy.mjs exits 2 when the paste is denied and 4 when Figma couldn't be pasted into.
const pasted = {};
let paste = 0;
for (const batch of batches.filter((b) => b.length)) {
  paste = spawnSync(process.execPath, ['copy.mjs', '--paste', ...batch], { cwd: here, stdio: 'inherit' }).status;
  if (paste) break;
  for (const f of batch) (pasted[f.split('/')[1]] ??= []).push(f.split('/')[2].replace('.html', ''));
}
writeFileSync(`${here}out/refresh.json`, JSON.stringify({ failed, leaked, pasted, paste }, null, 2));

// Runs inside Figma. testsPage is where pastes land (figma.pastePage in tools/workspace.json).
// An old frame with layers added on top of its capture is kept, so nobody's work is replaced.
async function swap(flows, testsPage) {
  const tests = await figma.getNodeByIdAsync(testsPage);
  await tests.loadAsync();
  const top = (page, name) => page.children.filter((n) => n.name === name);
  const moved = [];
  const missing = [];
  const pages = new Set();
  for (const [set, { product, labels, page }] of Object.entries(flows)) {
    const flow = await figma.getNodeByIdAsync(page);
    await flow.loadAsync();
    pages.add(flow);
    for (const [screen, label] of Object.entries(labels)) {
      // The last one pasted, in case an earlier paste was never swapped. A set with no `product` names each frame in
      // full (`<row> / <what it shows>`).
      const [fresh, old] = [top(tests, `${set} / ${screen}`).at(-1), top(flow, product ? `${product} / ${label}` : label)];
      if (!fresh || old.length !== 1 || old[0].children.length > 1) {
        missing.push(`${set} / ${screen}: ${fresh ? 1 : 0} new, ${old.length} old${old[0]?.children.length > 1 ? ' with layers added, kept' : ''}`);
        continue;
      }
      flow.appendChild(fresh);
      Object.assign(fresh, { x: old[0].x, y: old[0].y, name: old[0].name });
      old[0].remove();
      moved.push(`${set} / ${screen}`);
    }
  }
  // A new capture can be taller than the one it replaced, so whatever it now overlaps in its column moves down.
  for (const page of pages) {
    const columns = {};
    for (const n of page.children.filter((n) => n.type !== 'TEXT')) (columns[n.x] ??= []).push(n);
    for (const column of Object.values(columns)) {
      column.sort((a, b) => a.y - b.y);
      for (let i = 1; i < column.length; i++) column[i].y = Math.max(column[i].y, column[i - 1].y + column[i - 1].height + 200);
    }
  }
  return { moved, missing };
}
const moving = Object.fromEntries(Object.entries(flows).filter(([set]) => pasted[set]));
if (Object.keys(moving).length) {
  writeFileSync(`${here}out/flow-swap.js`, `${swap}\nreturn await swap(${JSON.stringify(moving)}, ${JSON.stringify(workspace.figma.pastePage)});\n`);
  console.log('Next: run out/flow-swap.js with use_figma, to move them onto their pages.');
}
