// Packs the extension for the Chrome Web Store and Firefox Add-ons: builds capture.js, then zips what the browser loads
// into out/lofting-capture-<version>-chrome.zip and -firefox.zip (the source, these notes and the build script stay
// out), and -source.zip, the source Mozilla's reviewers ask for. Firefox's copy runs its worker as a background script, and asks for neither the debugger nor memory, which
// Firefox doesn't give extensions (worker.js manages without them).
//   node extension/pack.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = new URL('.', import.meta.url).pathname;
const FILES = ['worker.js', 'figma.js', 'pages.js', 'capture.js', 'status.html', 'status.js', 'choose.html', 'choose.js', 'options.html', 'options.js', 'library.mjs', 'icons', 'helper'];
execFileSync(process.execPath, [`${here}build.mjs`], { stdio: 'inherit' });
const manifest = JSON.parse(readFileSync(`${here}manifest.json`, 'utf8'));
const firefox = {
  ...manifest,
  background: { scripts: ['figma.js', 'pages.js', 'worker.js'] },
  permissions: manifest.permissions.filter((p) => !['debugger', 'system.memory', 'nativeMessaging'].includes(p)), // the helper is Chrome's only
  browser_specific_settings: { gecko: { id: 'capture@lofting.dev', strict_min_version: '140.0', data_collection_permissions: { required: ['none'], optional: ['technicalAndInteraction'] } } },
};
const out = `${here}../out`;
mkdirSync(out, { recursive: true });
for (const [browser, m] of [['chrome', manifest], ['firefox', firefox]]) {
  const dir = mkdtempSync(`${tmpdir()}/pack-`);
  for (const f of FILES) if (browser === 'chrome' || f !== 'helper') cpSync(`${here}${f}`, `${dir}/${f}`, { recursive: true });
  writeFileSync(`${dir}/manifest.json`, JSON.stringify(m, null, 2));
  const zip = `${out}/lofting-capture-${manifest.version}-${browser}.zip`;
  rmSync(zip, { force: true });
  execFileSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: dir });
  rmSync(dir, { recursive: true, force: true });
  console.log(`Packed ${zip}`);
}
// Mozilla's reviewers need the source of the bundled capture.js and figma.js, and how to rebuild them.
const source = `${out}/lofting-capture-${manifest.version}-source.zip`;
rmSync(source, { force: true });
const readme = mkdtempSync(`${tmpdir()}/pack-`);
writeFileSync(`${readme}/BUILD.txt`, `capture.js, figma.js and pages.js are bundled with esbuild from the .mjs files here; every other file ships as written.
Built with Node ${process.version} and npm on macOS.

  npm ci
  node extension/build.mjs

That rewrites extension/capture.js, extension/figma.js and extension/pages.js. The rest of the Firefox package is the extension folder's
worker.js, status.html, status.js, choose.html, choose.js, options.html, options.js, library.mjs and icons/, with manifest.json
changed by extension/pack.mjs (it makes the worker a background script and drops the permissions Firefox lacks).
`);
execFileSync('zip', ['-X', '-q', source, `${readme}/BUILD.txt`, '-j'], { cwd: `${here}..` });
rmSync(readme, { recursive: true, force: true });
execFileSync('zip', ['-r', '-X', '-q', source, 'package.json', 'package-lock.json', 'components.mjs', 'page.mjs', 'pages.mjs', 'snapshot.mjs', 'fonts.mjs', 'extension', '-x', 'extension/store/*', 'extension/capture.js', 'extension/figma.js', 'extension/pages.js'], { cwd: `${here}..` });
console.log(`Packed ${source}`);
