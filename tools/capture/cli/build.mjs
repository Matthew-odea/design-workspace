// Builds the lofting package into dist/: lofting.mjs, the command line and MCP server (src/, with ../pages.mjs bundled in),
// and page.js, the extension's own page side (../extension/tab.mjs, with page.mjs, snapshot.mjs and fonts.mjs), so a
// converter fix lands in the extension, the repo's scripts and this package alike. npm pack and npm publish run it.
//   node build.mjs
import { build } from 'esbuild';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = new URL('.', import.meta.url).pathname;
const dist = `${here}dist`;
const { version } = JSON.parse(readFileSync(`${here}package.json`, 'utf8'));
rmSync(dist, { recursive: true, force: true });

// Comments left out (they name the apps each fix was found on); names kept, so its errors still read.
const page = await build({ entryPoints: [`${here}../extension/tab.mjs`], bundle: true, format: 'iife', globalName: '__capture', platform: 'browser', outfile: `${dist}/page.js`, minifyWhitespace: true, minifySyntax: true, legalComments: 'none', metafile: true, logLevel: 'warning' });
const cli = await build({
  entryPoints: [`${here}src/cli.mjs`], bundle: true, format: 'esm', platform: 'node', target: 'node20', outfile: `${dist}/lofting.mjs`,
  external: ['playwright-core'], // the MCP SDK and zod are bundled in, so npx installs one package and starts well inside Claude Code's 30 s limit
  banner: { js: '#!/usr/bin/env node' }, define: { VERSION: JSON.stringify(version) }, metafile: true, logLevel: 'warning',
});

// The open-source code bundled in (fontkit, the MCP SDK, zod and what they use), with each one's licence, as their licences ask.
const bundled = new Set();
for (const input of Object.keys({ ...page.metafile.inputs, ...cli.metafile.inputs })) {
  const m = input.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  if (m) bundled.add(join(here, m[1]));
}
const notices = [...bundled].sort().map((dir) => {
  const pkg = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
  const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license', 'LICENCE'].map((f) => `${dir}/${f}`).find(existsSync);
  const author = typeof pkg.author === 'object' ? pkg.author.name : pkg.author?.replace(/\s*<[^>]*>/, '');
  const text = file ? readFileSync(file, 'utf8').trim() : `${pkg.license} licence, by ${author}. Its package has no licence file.`;
  return `${pkg.name}@${pkg.version} (${pkg.license})\n\n${text}`;
});
writeFileSync(`${dist}/THIRD-PARTY-LICENSES.txt`, `Lofting bundles this open-source code.\n\n${notices.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`);
