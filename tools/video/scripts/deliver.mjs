// Everything to ship, into ../../out/video/: the sound, both cuts as H.264 MP4s, a poster for each and a contact sheet.
//   node scripts/deliver.mjs [render|stills|all]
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
// The frames the poster and the contact sheet show, from the beat sheet.
const { POSTER, sheet } = JSON.parse(execFileSync('npx', ['tsx', '-e', "import {POSTER, T, B} from './src/timeline'; console.log(JSON.stringify({POSTER, sheet: [B.copy + 30, T.click + 2, T.copied + 40, T.keys, T.land + 30, T.rings[0] + 8, T.rings[2] + 12, T.type - 10, T.typed + 2, T.popup + 70, T.cards + 30, T.copyClick - 2, T.near - 10, T.near + 50, T.endIn + 30, T.stillness + 30]}))"], { encoding: 'utf8' }));

if (mode === 'all' || mode === 'render') {
  run('npx', ['tsx', 'scripts/audio.ts']);
  for (const cut of CUTS) {
    run('npx', ['remotion', 'render', 'src/index.ts', `Demo-${cut}`, `${OUT}lofting-demo-${cut}.mp4`, '--codec=h264', '--crf=20', '--pixel-format=yuv420p', '--color-space=bt709', '--audio-codec=aac', '--concurrency=2', '--log=error']);
  }
}
if (mode === 'all' || mode === 'stills') {
  for (const cut of CUTS) run('npx', ['remotion', 'still', 'src/index.ts', `Demo-${cut}`, `${OUT}lofting-demo-${cut}-poster.png`, `--frame=${POSTER}`, '--props={"audio":false}', '--log=error']);
  run('node', ['scripts/stills.mjs', 'Demo-16x9', sheet.join(','), `${OUT}lofting-demo-contact-sheet.png`]);
}
if (mode === 'all' || mode === 'render') {
  for (const cut of CUTS) {
    const file = `${OUT}lofting-demo-${cut}.mp4`;
    const mb = statSync(file).size / 1048576;
    console.log(`${file} ${mb.toFixed(1)} MB${mb > 15 ? '  (over 15 MB: raise --crf)' : ''}`);
  }
}
