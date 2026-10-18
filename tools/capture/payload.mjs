// Look inside a capture before it's pasted: find a layer by its name or text, and list its parent's children in paint
// order (bottom first), with their order key, position, size and whether they're absolutely positioned.
//   node payload.mjs out/<set>/<screen>.html '<regex for a layer name or its text>' [levels up, default 1]
// Run it from tools/capture, so it finds @figit/fig-kiwi.
import { readFileSync } from 'node:fs';
import { decodeFigmaData, parseClipboardHtml } from '@figit/fig-kiwi';

const [file, pattern, up = 1] = process.argv.slice(2);
const { nodeChanges } = decodeFigmaData(parseClipboardHtml(readFileSync(file, 'utf8')).fig).message;
const key = (g) => `${g.sessionID}:${g.localID}`;
const byGuid = new Map(nodeChanges.map((n) => [key(n.guid), n]));
const re = new RegExp(pattern);
let node = nodeChanges.find((n) => re.test(n.name ?? '') || re.test(n.textData?.characters ?? ''));
if (!node) throw new Error(`no layer matches ${pattern}`);
for (let i = 0; i < +up; i++) node = byGuid.get(key(node.parentIndex.guid));
const kids = nodeChanges.filter((n) => n.parentIndex && key(n.parentIndex.guid) === key(node.guid));
kids.sort((a, b) => (a.parentIndex.position < b.parentIndex.position ? -1 : 1));
console.log(`${node.type} ${node.name} (auto-layout: ${node.stackMode ?? 'NONE'})`);
for (const n of kids) {
  const label = n.textData?.characters ? JSON.stringify(n.textData.characters.slice(0, 40)) : n.name;
  const at = `${Math.round(n.transform?.m02 ?? 0)},${Math.round(n.transform?.m12 ?? 0)}`;
  console.log(`  ${n.parentIndex.position}  ${n.type} ${label}  at ${at}  ${Math.round(n.size?.x)}x${Math.round(n.size?.y)}${n.stackPositioning === 'ABSOLUTE' ? '  absolute' : ''}${n.mask ? '  mask' : ''}`);
}
