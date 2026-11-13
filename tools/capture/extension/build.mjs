// Builds capture.js, the extension's script for the tab, from tab.mjs and ../page.mjs, and figma.js for the worker.
//   node extension/build.mjs        then load tools/capture/extension as an unpacked extension (chrome://extensions)
import { build } from 'esbuild';

const here = new URL('.', import.meta.url).pathname;
await build({ entryPoints: [`${here}tab.mjs`], bundle: true, format: 'iife', globalName: '__capture', platform: 'browser', outfile: `${here}capture.js`, logLevel: 'warning' });
// And figma.js, for the worker: finding the reader's Figma library (figma.mjs).
await build({ entryPoints: [`${here}figma.mjs`], bundle: true, format: 'iife', globalName: '__figma', platform: 'browser', outfile: `${here}figma.js`, logLevel: 'warning' });
