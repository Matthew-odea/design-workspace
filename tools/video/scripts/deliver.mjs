// Everything to ship, into ../../out/video/: the sound, both cuts as H.264 MP4s, a poster for each, a contact sheet and a
// picture of the sound.
//   node scripts/deliver.mjs [render|stills|all|howto|howto-short]
// `howto` (npm run deliver:howto) makes the how-to instead: its sound, lofting-howto-16x9.mp4, its thumbnail and a contact
// sheet of a frame from each step. `howto-short` (npm run deliver:howto-short) makes the 9:16 YouTube Short the same way,
// as lofting-howto-short.mp4, without a thumbnail (a Short's comes from its frames).
// One render at a time, two frames at once: this Mac has 8 GB (see the repo's CLAUDE.md). bt709 makes plain yuv420p
// (TV range); without it the JPEG frames come out as full-range yuvj420p, which some upload pipelines mishandle.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';

const OUT = new URL('../../../out/video/', import.meta.url).pathname;
const mode = process.argv[2] ?? 'all';
const CUTS = ['16x9', '1x1'];
const run = (cmd, args) => {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { stdio: 'inherit' });
};
if (mode === 'howto' || mode === 'howto-short') {
  const short = mode === 'howto-short';
  const format = short ? '9x16' : '16x9';
  const name = short ? 'lofting-howto-short' : 'lofting-howto';
  const sheet = JSON.parse(execFileSync('npx', ['tsx', '-e', `import {HOWTO_CUTS} from './src/howto'; console.log(JSON.stringify(HOWTO_CUTS['${format}'].sheet))`], { encoding: 'utf8' }));
  run('npx', ['tsx', 'scripts/audio.ts', mode]);
  run('npx', ['remotion', 'render', 'src/index.ts', `HowTo-${format}`, `${OUT}${short ? name : 'lofting-howto-16x9'}.mp4`, '--codec=h264', '--crf=20', '--pixel-format=yuv420p', '--color-space=bt709', '--audio-codec=aac', '--audio-bitrate=192k', '--concurrency=2', '--log=error']);
  if (!short) run('npx', ['remotion', 'still', 'src/index.ts', 'HowTo-thumb', `${OUT}lofting-howto-thumb.png`, '--log=error']);
  run('node', ['scripts/stills.mjs', `HowTo-${format}`, sheet.join(','), `${OUT}${name}-contact-sheet.png`]);
  process.exit(0);
}

// The frames the poster and the contact sheet show, from the beat sheet.
const { POSTER, sheet } = JSON.parse(execFileSync('npx', ['tsx', '-e', "import {POSTER, T, B, INTRO, TOTAL} from './src/timeline'; console.log(JSON.stringify({POSTER, sheet: [B.intro + 20, INTRO.points[4] + 20, T.click - 10, T.doneRing + 10, T.land + 20, T.rings[3] + 10, T.typed + 5, T.popup + 5, T.cards + 27, T.copyClick + 5, T.listRing + 15, T.near + 35, T.out[0] + 5, T.mcp + 17, T.endIn + 20, TOTAL - 5]}))"], { encoding: 'utf8' }));

if (mode === 'all' || mode === 'render') {
  run('npx', ['tsx', 'scripts/audio.ts']);
  for (const cut of CUTS) run('npx', ['remotion', 'render', 'src/index.ts', `Demo-${cut}`, `${OUT}lofting-demo-${cut}.mp4`, '--codec=h264', '--crf=20', '--pixel-format=yuv420p', '--color-space=bt709', '--audio-codec=aac', '--audio-bitrate=192k', '--concurrency=2', '--log=error']);
}
if (mode === 'all' || mode === 'stills') {
  for (const cut of CUTS) run('npx', ['remotion', 'still', 'src/index.ts', `Demo-${cut}`, `${OUT}lofting-demo-${cut}-poster.png`, `--frame=${POSTER}`, '--props={"audio":false}', '--log=error']);
  run('node', ['scripts/stills.mjs', 'Demo-16x9', sheet.join(','), `${OUT}lofting-demo-contact-sheet.png`]);
}
if (mode === 'all' || mode === 'render') {
  // The checks on what was rendered: no still stretch longer than 0.7 s before the end card, and the sound's level and beat.
  run('node', ['scripts/framediff.mjs', `${OUT}lofting-demo-16x9.mp4`, '--static']);
  run('npx', ['tsx', 'scripts/sound-check.ts', `${OUT}lofting-demo-16x9.mp4`, `${OUT}lofting-demo-sound.png`]);
  run('npx', ['tsx', 'scripts/sound-check.ts', `${OUT}lofting-demo-1x1.mp4`, '/dev/null']);
  for (const cut of CUTS) {
    const file = `${OUT}lofting-demo-${cut}.mp4`;
    const mb = statSync(file).size / 1048576;
    console.log(`${file} ${mb.toFixed(1)} MB${mb > 15 ? '  (over 15 MB: raise --crf)' : ''}`);
  }
}
