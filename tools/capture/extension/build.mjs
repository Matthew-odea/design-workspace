// Builds capture.js, the extension's script for the tab, from tab.mjs and ../page.mjs.
//   node extension/build.mjs        then load tools/capture/extension as an unpacked extension (chrome://extensions)
import { build } from 'esbuild';

const here = new URL('.', import.meta.url).pathname;
await build({ entryPoints: [`${here}tab.mjs`], bundle: true, format: 'iife', globalName: '__capture', platform: 'browser', outfile: `${here}capture.js`, logLevel: 'warning' });
