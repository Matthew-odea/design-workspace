// Builds capture.js, the extension's script for the tab, from tab.mjs and ../page.mjs, and figma.js and pages.js for the worker.
//   node extension/build.mjs        then load tools/capture/extension as an unpacked extension (chrome://extensions)
import { build } from 'esbuild';

const here = new URL('.', import.meta.url).pathname;
await build({ entryPoints: [`${here}tab.mjs`], bundle: true, format: 'iife', globalName: '__capture', platform: 'browser', outfile: `${here}capture.js`, logLevel: 'warning' });
// And figma.js, for the worker: finding the reader's Figma library (figma.mjs).
await build({ entryPoints: [`${here}figma.mjs`], bundle: true, format: 'iife', globalName: '__figma', platform: 'browser', outfile: `${here}figma.js`, logLevel: 'warning' });
// And pages.js, for the worker: a site's pages, and their snapshots merged into one copy (../pages.mjs).
await build({ entryPoints: [`${here}../pages.mjs`], bundle: true, format: 'iife', globalName: '__pages', platform: 'browser', outfile: `${here}pages.js`, logLevel: 'warning' });
