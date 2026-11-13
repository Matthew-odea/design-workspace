// Packs the extension for the Chrome Web Store: builds capture.js, then zips what Chrome loads into
// out/capture-to-figma-<version>.zip (the source, these notes and the build script stay out).
//   node extension/pack.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';

const here = new URL('.', import.meta.url).pathname;
execFileSync(process.execPath, [`${here}build.mjs`], { stdio: 'inherit' });
const { version } = JSON.parse(readFileSync(`${here}manifest.json`, 'utf8'));
const zip = `${here}../out/capture-to-figma-${version}.zip`;
mkdirSync(`${here}../out`, { recursive: true });
rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-X', zip, 'manifest.json', 'worker.js', 'capture.js', 'status.html', 'status.js', 'icons'], { cwd: here, stdio: 'inherit' });
console.log(`Packed ${zip}`);
