// Keeps the app's pages in Figma up to date with its main branch.
//   node weekly.mjs [--force]     --force re-captures even when the branch has nothing new
//   node weekly.mjs --swap-only   finishes a run that pasted and then failed, without building or capturing again
// What it follows is `weekly` in tools/workspace.json: the app repo, its branch, the paths in it that the screens come
// from, the screen sets, and the command that serves the apps. It fetches the branch and stops there if no commit has
// touched those paths since the last run, which costs nothing. Otherwise it checks the branch out in its own worktree
// (out/worktree, so your own checkout is never touched), installs what changed, serves the apps from it, and
// re-captures the sets with refresh.mjs (leak check, then the usual paste pop-up). A headless Claude runs
// out/flow-swap.js with use_figma after each paste, and tools/figma-map.js at the end.
// When screens fail or the leak check blocks a set, a headless Claude looks for the cause in the screen sets and fixes
// it, and those are captured again, up to FIXES times. A paste that never reached Figma is pasted once more.
// It lists the PRs merged since the last run, and what it fixed, in research/<date>-<name>-changes.md.
// Whatever still needs a person, or anything that stops the run, comes up in a window like the paste pop-up's.
// launchd can run it on Monday mornings: weekly.plist opens weekly.command in iTerm, because iTerm already has the
// permissions the paste needs (see the top of weekly.plist). Its output is in out/weekly.log, with the cost of the
// Claude runs at the end.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { expand, workspace } from './workspace.mjs';

const here = new URL('.', import.meta.url).pathname;
const repo = new URL('../../', import.meta.url).pathname;
const { name, branch, paths, sets: SETS, install = [], serve } = workspace.weekly;
const APP = expand(workspace.weekly.repo);
const TREE = `${here}out/worktree`;
const CLAUDE = `${process.env.HOME}/.local/bin/claude`;
const { fileKey: FILE_KEY, fileName } = workspace.figma;
const STATE = `${here}out/weekly.json`;
const LOG = `${here}out/weekly.log`;
const PARTS = 10; // figma-map.js parts asked for, 150,000 characters
const FIXES = 2;
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();

// Waits for an answer however long that takes, so it's still there when someone comes back to the computer.
const ALERT = `on run {msg, logFile}
  with timeout of 604800 seconds
    tell application "System Events"
      activate
      set answer to button returned of (display dialog msg with title "Weekly recapture" buttons {"Open log", "OK"} default button "OK" with icon caution)
    end tell
  end timeout
  if answer is "Open log" then do shell script "open " & quoted form of logFile
end run`;
const alert = (message) => spawnSync('osascript', ['-e', ALERT, message, LOG]);
process.on('uncaughtException', (err) => {
  console.error(err);
  alert(`The weekly recapture stopped: ${err.message.split('\n')[0]}\n\nThe old frames stay in Figma. Once it's sorted, run tools/capture/weekly.command again.`);
  process.exit(1);
});
if (!FILE_KEY || !fileName) throw new Error('Set figma.fileKey and fileName in tools/workspace.json first');

const last = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
git(APP, 'fetch', '-q', 'origin', branch);
const head = git(APP, 'rev-parse', `origin/${branch}`);
// The last commit that touched the screens' paths, so commits elsewhere in the repo don't start a run.
const commit = git(APP, 'log', '-1', '--format=%H', `origin/${branch}`, '--', ...paths);
const swapOnly = process.argv.includes('--swap-only');
if (commit === last.commit && !process.argv.includes('--force') && !swapOnly) {
  console.log(`${new Date().toISOString()} ${branch} has nothing new in ${paths.join(', ')} since ${last.at}.`);
  process.exit(0);
}
console.log(`${new Date().toISOString()} Re-capturing ${SETS.join(', ')}.`);

let cost = 0;
// Claude only passes the scripts to use_figma. What they return is read from its transcript, not retyped by it.
function useFigma(scripts) {
  const prompt = `Call the Figma MCP's use_figma tool on file ${FILE_KEY} once for each script below, in order, passing the script exactly as written. Load nothing else first and change nothing. Then reply "done".\n\n${scripts.map((s, i) => `Script ${i + 1}:\n${s}`).join('\n\n')}`;
  const transcript = execFileSync(CLAUDE, ['-p', '--model', 'haiku', '--output-format', 'stream-json', '--verbose', '--allowedTools', 'mcp__figma__use_figma mcp__claude_ai_Figma__use_figma ToolSearch'], { input: prompt, cwd: here, encoding: 'utf8', maxBuffer: 1 << 26 });
  const messages = transcript.split('\n').filter(Boolean).map(JSON.parse);
  cost += messages.at(-1).total_cost_usd ?? 0;
  const blocks = messages.flatMap((m) => m.message?.content ?? []);
  const calls = blocks.filter((b) => b.type === 'tool_use' && b.name.endsWith('use_figma'));
  const results = calls.map((c) => {
    const r = blocks.find((b) => b.type === 'tool_result' && b.tool_use_id === c.id);
    const text = [r?.content].flat().map((x) => (typeof x === 'string' ? x : x?.text ?? '')).join('');
    if (!r || r.is_error) throw new Error(`use_figma failed: ${text}`);
    return JSON.parse(text); // the scripts all return objects
  });
  if (calls.length !== scripts.length || calls.some((c, i) => c.input.code.replace(/\s+/g, '') !== scripts[i].replace(/\s+/g, ''))) throw new Error('Claude didn\'t run the scripts as written');
  return results;
}

// Runs while the apps are still served, so it can capture and check single screens. Without the user settings it can
// edit only the screen sets.
const FIX_SCHEMA = { type: 'object', properties: { retry: { type: 'boolean' }, summary: { type: 'string' }, human: { type: 'string' } }, required: ['retry', 'summary'] };
function fix({ failed, leaked }) {
  const prompt = `The weekly recapture (tools/capture/weekly.mjs in the design-workspace repo) just ran a round of captures, and some didn't come out. You're in tools/capture. The apps are served from ${TREE}, a checkout of ${branch}, while you work, and answer from the sets' fixtures, never a real API.

Screens that failed, by set: ${JSON.stringify(Object.fromEntries(Object.entries(failed).filter(([, s]) => s.length)))}
Sets the leak check blocked: ${JSON.stringify(leaked)}
Each failed screen's error, and each blocked request, is near the end of out/weekly.log.

Find the cause of each and fix it in the screen sets (screens/${SETS.map((s) => `${s}.mjs`).join(', ')}, their shared module and fixtures). How they work is in the comments at the top of capture.mjs, refresh.mjs and the sets.
- A screen that timed out: the app may have changed on ${branch} (a selector, route, label or API call). The app code is in ${TREE}. Add or change a fixture for a call the app now makes. If a screen is only slow, say so.
- A leak: a request reached a host it shouldn't. Serve it from a fixture or block it at its source.
- Test one screen at a time: node capture.mjs --profile <fresh dir> --only <screen> screens/<set>.mjs.

Rules, which stand whatever you find:
- Never get the leak check to pass by weakening it: leave check() and the request guard alone, and don't drop or skip a screen.
- Never let a request through to a real API, and never point a set at one.
- Every person in a fixture is invented: emails @example.com, no real names.
- Don't paste, use Figma, commit, or run refresh.mjs or weekly.mjs: weekly.mjs captures again after you.
- Match the code's style: few comments, one line each.

Answer with retry: whether capturing these again is worth it (after a fix, or when they look only slow). summary: one or two plain sentences on what you found and changed, naming the files. human: only if something needs a person, in a sentence.`;
  const out = spawnSync(CLAUDE, ['-p', '--model', 'opus', '--output-format', 'json', '--json-schema', JSON.stringify(FIX_SCHEMA), '--max-budget-usd', '10', '--setting-sources', 'project,local', '--permission-mode', 'dontAsk', '--add-dir', TREE,
    '--allowedTools', 'Read Grep Glob Edit(screens/**) Write(screens/**) Bash(node:*) Bash(ls:*) Bash(git log:*) Bash(git diff:*) Bash(git show:*)'], { input: prompt, cwd: here, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 90 * 60e3, killSignal: 'SIGKILL' }); // Claude ignores SIGTERM
  const reply = (() => { try { return JSON.parse(out.stdout); } catch { return {}; } })();
  cost += reply.total_cost_usd ?? 0;
  // Stopped by its time or budget, it may still have fixed some, so those are tried.
  const answer = reply.structured_output ?? { retry: true, summary: `The fix didn't finish (${(out.error?.message ?? reply.subtype ?? out.stderr ?? '').split('\n')[0]}), so what it changed by then is tried.` };
  console.log(`Fix: ${answer.summary}${answer.human ? `\nNeeds a person: ${answer.human}` : ''}`);
  return answer;
}

const started = Date.now();
const fixes = [];
const attention = []; // what still needs a person, for the window at the end
const moved = new Set();
const notMoved = new Map();
const swapFile = `${here}out/flow-swap.js`;
const swap = () => {
  const result = useFigma([readFileSync(swapFile, 'utf8')])[0];
  for (const name of result.moved) (moved.add(name), notMoved.delete(name));
  for (const m of result.missing) if (!moved.has(m.split(':')[0])) notMoved.set(m.split(':')[0], m);
  return result;
};
if (swapOnly) swap();
else {
  if (existsSync(TREE)) git(TREE, 'checkout', '-q', '--detach', head);
  else git(APP, 'worktree', 'add', '-q', '--detach', TREE, head);
  // Install only where the lockfile changed since the last run, or nothing is installed yet.
  for (const dir of install) {
    const lockChanged = last.head && spawnSync('git', ['-C', TREE, 'diff', '--quiet', last.head, head, '--', `${dir}/package-lock.json`]).status !== 0;
    if (lockChanged || !existsSync(`${TREE}/${dir}/node_modules`)) {
      execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: `${TREE}/${dir}`, stdio: 'inherit' });
    }
  }

  const server = spawn('zsh', ['-c', serve.replaceAll('{worktree}', TREE)], { cwd: here, stdio: 'inherit' });
  try {
    const urls = await Promise.all(SETS.map(async (s) => (await import(`${here}screens/${s}.mjs`)).baseUrl));
    for (let i = 0; ; i++) {
      const up = urls.every((u) => spawnSync('curl', ['-sk', '-o', '/dev/null', '-w', '%{http_code}', u], { encoding: 'utf8' }).stdout === '200');
      if (up) break;
      if (i === 60 || server.exitCode !== null) throw new Error(`The apps didn't start on ${urls.join(' and ')}. Is something else using the ports?`);
      await new Promise((r) => setTimeout(r, 1000));
    }
    let todo = SETS;
    for (let round = 0; ; round++) {
      const roundStarted = Date.now();
      spawnSync(process.execPath, ['refresh.mjs', '--serial', ...todo], { cwd: here, stdio: 'inherit' });
      if (statSync(`${here}out/refresh.json`).mtimeMs < roundStarted) throw new Error('refresh.mjs stopped before it finished; the log says where');
      const r = JSON.parse(readFileSync(`${here}out/refresh.json`, 'utf8'));

      if (Object.keys(r.pasted).length && existsSync(swapFile) && statSync(swapFile).mtimeMs >= roundStarted) {
        // Figma can drop a paste without a sign, which shows as a pasted screen with no new frame on Capture tests.
        const lost = ({ missing }) => missing.map((m) => /^(\S+) \/ (.+?): 0 new/.exec(m)).filter((m) => m && r.pasted[m[1]]?.includes(m[2]) && !moved.has(`${m[1]} / ${m[2]}`)).map(([, set, screen]) => `out/${set}/${screen}.html`);
        let again = lost(swap());
        if (again.length && spawnSync(process.execPath, ['copy.mjs', '--paste', ...again], { cwd: here, stdio: 'inherit' }).status === 0) again = lost(swap());
        if (again.length) attention.push(`${again.length} captures were pasted twice and never reached Capture tests in Figma.`);
      }
      if (r.paste === 2) break; // denied: someone said no, so nothing more is pasted this week
      if (r.paste === 4) {
        attention.push(`Figma couldn't be pasted into. Is it open, signed in, with ${fileName}?`);
        break;
      }

      const failing = Object.entries(r.failed).filter(([set, screens]) => screens.length && !r.leaked.includes(set));
      const retry = [...r.leaked, ...failing.map(([set, screens]) => `${set}:${screens.join(',')}`)];
      if (!retry.length) break;
      const answer = round < FIXES ? fix(r) : { retry: false };
      if (answer.summary) fixes.push(answer.summary);
      if (!answer.retry) {
        if (answer.human) attention.push(answer.human); // only once nothing more is tried: a later round can sort it out
        if (r.leaked.length) attention.push(`The leak check still blocks ${r.leaked.join(', ')}, so their old frames stay.`);
        const screens = failing.flatMap(([set, s]) => s.map((n) => `${set} / ${n}`));
        if (screens.length) attention.push(`${screens.length} screens still fail, so their old frames stay: ${screens.slice(0, 6).join(', ')}${screens.length > 6 ? ', …' : ''}`);
        break;
      }
      todo = retry;
    }
  } finally {
    server.kill();
  }
}

const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z'); // GitHub's search takes no milliseconds
const since = last.at ?? new Date(Date.now() - 7 * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');
const slug = /[:/]([^/:]+\/[^/]+?)(\.git)?$/.exec(git(APP, 'remote', 'get-url', 'origin'))[1];
const changedFiles = last.commit ? git(APP, 'diff', '--name-only', last.commit, commit, '--', ...paths).split('\n').filter(Boolean) : [];
const notes = [
  `# ${name} changes, ${now.slice(0, 10)}`,
  '',
  `The ${SETS.join(', ')} sets were re-captured from ${slug} ${branch} at ${commit.slice(0, 7)}${last.commit ? `, up from ${last.commit.slice(0, 7)}` : ''}. ${changedFiles.length} files changed in ${paths.join(', ')}.`,
  '',
  `PRs merged to ${branch} since ${since.slice(0, 16).replace('T', ' ')} UTC:`,
  '',
];
const prs = JSON.parse(
  execFileSync('gh', ['pr', 'list', '-R', slug, '--state', 'merged', '--base', branch, '--search', `merged:>=${since}`, '--json', 'number,title,url,files', '--limit', '100'], { encoding: 'utf8' }),
).filter((p) => p.files.some((f) => paths.some((dir) => f.path.startsWith(`${dir}/`))));
notes.push(...(prs.length ? prs.map((p) => `- [#${p.number}](${p.url}) ${p.title}`) : ['- None that touch these paths']));

const figmaMap = readFileSync(`${repo}tools/figma-map.js`, 'utf8');
const results = useFigma(Array.from({ length: PARTS }, (_, i) => `const PART = ${i};\n${figmaMap}`));
if (results[0].parts > PARTS) throw new Error(`figma-map.js has ${results[0].parts} parts and only ${PARTS} were asked for: raise PARTS`);
const map = results.slice(0, results[0].parts).map((r) => r.text).join('');
if (!map.startsWith('# ') || !map.includes('Generated by `tools/figma-map.js`')) throw new Error('figma-map.js returned something else');
writeFileSync(`${repo}figma-map.md`, map);

notes.push(
  '',
  moved.size ? `${moved.size} frames replaced in ${fileName}.` : 'Nothing was pasted, so no frames were replaced.',
  ...(notMoved.size ? ['Not replaced (each keeps its old frame):', ...[...notMoved.values()].map((s) => `- ${s}`)] : []),
  ...(fixes.length ? ['', 'What Claude found and fixed, uncommitted in tools/capture/screens:', ...fixes.map((f) => `- ${f.replace(/\n+/g, '\n  ')}`)] : []),
  ...(attention.length ? ['', 'Needs a person:', ...attention.map((a) => `- ${a}`)] : []),
);
const notesFile = `research/${now.slice(0, 10)}-${name}-changes.md`;
writeFileSync(repo + notesFile, notes.join('\n') + '\n');
// --swap-only built nothing, so the next run still starts from the last full one.
if (!swapOnly) writeFileSync(STATE, JSON.stringify({ at: now, commit, head }, null, 2));
console.log(notes.join('\n'), `\nThe Claude runs cost $${cost.toFixed(2)}, and took ${Math.round((Date.now() - started) / 60e3)} minutes.`);
if (attention.length) alert(`${attention.join('\n\n')}\n\nThe rest is in ${notesFile}.`);
