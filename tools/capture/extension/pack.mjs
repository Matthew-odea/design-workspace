// Packs the extension for the Chrome Web Store and Firefox Add-ons: builds capture.js, then zips what the browser loads
// into out/capture-to-figma-<version>-chrome.zip and -firefox.zip (the source, these notes and the build script stay
// out). Firefox's copy runs its worker as a background script, and asks for neither the debugger nor memory, which
// Firefox doesn't give extensions (worker.js manages without them).
//   node extension/pack.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = new URL('.', import.meta.url).pathname;
const FILES = ['worker.js', 'figma.js', 'capture.js', 'status.html', 'status.js', 'options.html', 'options.js', 'library.mjs', 'icons']; // helper/ ships once worker.js uses it
execFileSync(process.execPath, [`${here}build.mjs`], { stdio: 'inherit' });
const manifest = JSON.parse(readFileSync(`${here}manifest.json`, 'utf8'));
const firefox = {
  ...manifest,
  background: { scripts: ['figma.js', 'worker.js'] },
  permissions: manifest.permissions.filter((p) => !['debugger', 'system.memory', 'nativeMessaging'].includes(p)), // the helper is Chrome's only
  browser_specific_settings: { gecko: { id: 'capture-to-figma@design-workspace', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } } },
};
const out = `${here}../out`;
mkdirSync(out, { recursive: true });
for (const [browser, m] of [['chrome', manifest], ['firefox', firefox]]) {
  const dir = mkdtempSync(`${tmpdir()}/pack-`);
  for (const f of FILES) cpSync(`${here}${f}`, `${dir}/${f}`, { recursive: true });
  writeFileSync(`${dir}/manifest.json`, JSON.stringify(m, null, 2));
  const zip = `${out}/capture-to-figma-${manifest.version}-${browser}.zip`;
  rmSync(zip, { force: true });
  execFileSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: dir });
  rmSync(dir, { recursive: true, force: true });
  console.log(`Packed ${zip}`);
}
