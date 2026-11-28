// node extension/privacy.test.mjs: every outside address the extension's code names is in the privacy policy.
// It reads the shipped scripts as the build makes them, minified so the libraries' comments drop out.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const here = new URL('.', import.meta.url).pathname;
const bundled = await build({ entryPoints: [`${here}tab.mjs`, `${here}figma.mjs`, `${here}../pages.mjs`], bundle: true, format: 'iife', platform: 'browser', write: false, outdir: '/unused', minify: true, legalComments: 'none', logLevel: 'warning' });
const loose = await Promise.all(['worker.js', 'options.js', 'choose.js', 'status.js'].map((f) => build({ entryPoints: [`${here}${f}`], write: false, minify: true, legalComments: 'none', logLevel: 'warning' })));
const code = [bundled, ...loose].flatMap((r) => r.outputFiles.map((f) => f.text)).join('\n');
const hosts = new Set([...code.matchAll(/https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)].map((m) => m[1].toLowerCase()));
hosts.delete('www.w3.org'); // SVG and XHTML namespaces, never fetched
assert.ok(hosts.has('cdn.jsdelivr.net'), 'the font loader moved: update this test');
const policy = readFileSync(`${here}store/privacy.md`, 'utf8');
const missing = [...hosts].filter((h) => !policy.includes(h.replace(/^www\./, '')));
assert.deepEqual(missing, [], `the privacy policy doesn't name: ${missing.join(', ')}`);
console.log(`ok (privacy.md names ${[...hosts].join(', ')})`);
