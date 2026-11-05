// Regenerates the project's figma-map.md, then screen-map.md from it, in one command, with nothing retyped. Run it after anything
// that adds, moves, renames or deletes a page or top-level frame in the Figma file. About $0.25 on Haiku.
//   node regen-map.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { figmaMap } from './figma.mjs';
import { needProject } from './workspace.mjs';

const here = new URL('.', import.meta.url).pathname;
const { map, cost } = figmaMap();
writeFileSync(`${needProject()}figma-map.md`, map);
execFileSync(process.execPath, ['screen-map.mjs'], { cwd: here, stdio: 'inherit' });
console.log(`Wrote figma-map.md (${map.length} characters) and screen-map.md; the Claude run cost $${cost.toFixed(2)}.`);
