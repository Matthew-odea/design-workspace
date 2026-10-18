// Lays sets out on their flow page: a row per set under its `row` heading, its stages left to right with a label over
// each, every frame renamed to its label, which says what the screen does (see `flow` in a set). Use it once a set's first captures are pasted; after that refresh.mjs
// swaps new captures into the same places.
//   node layout.mjs <set> ...     writes out/flow-layout.js; run that with the Figma MCP's use_figma
// It moves each frame from Capture tests, or keeps one already on its page under its new name, so it can run again
// (only its own page: a copy elsewhere with the same name is left alone). Labels it drew before, on any page, are replaced. Sets that share a page stack as rows. It returns the frames it couldn't find.
import { writeFileSync } from 'node:fs';
import { workspace } from './workspace.mjs';

const here = new URL('.', import.meta.url).pathname;
const sets = process.argv.slice(2);
if (!sets.length) throw new Error('Name the sets, e.g. node layout.mjs oral-instructor oral-student');
const rows = [];
for (const set of sets) {
  const { flow } = await import(`${here}screens/${set}.mjs`);
  if (!flow?.stages) throw new Error(`${set} has no flow.stages`);
  rows.push({ set, ...flow });
}

// Runs inside Figma.
async function layout(rows, testsPage) {
  const GAP = 200, STAGE_GAP = 600, LABEL = 160, ROW_GAP = 800;
  await Promise.all(['Bold', 'Regular'].map((style) => figma.loadFontAsync({ family: 'Inter', style })));
  const tests = await figma.getNodeByIdAsync(testsPage);
  await tests.loadAsync();
  const missing = [];
  const pages = figma.root.children;
  for (const p of pages) await p.loadAsync();
  // Every row's old labels go first, wherever they are: two rows can share a stage name.
  const drawn = new Set(rows.flatMap(({ row, stages }) => [row, ...stages.map(([s]) => s)]));
  for (const p of pages) for (const n of p.children.filter((n) => n.type === 'TEXT' && drawn.has(n.characters) && n.name.startsWith('Label / '))) n.remove();
  const ys = {}; // the next row's top, per page
  for (const { set, page: pageId, row, stages, labels } of rows) {
    const page = await figma.getNodeByIdAsync(pageId);
    let y = ys[pageId] ?? 0;
    const label = (chars, x, ly, size, style = 'Bold') => {
      const t = figma.createText();
      t.fontName = { family: 'Inter', style };
      t.fontSize = size;
      t.characters = chars;
      t.name = `Label / ${chars}`;
      page.appendChild(t);
      Object.assign(t, { x, y: ly });
    };
    label(row, 0, y, 120);
    const top = y + 240;
    let x = 0, tallest = 0;
    for (const [stage, screens] of stages) {
      label(stage, x, top, 56);
      for (const screen of screens) {
        const name = labels[screen];
        const frame = tests.children.filter((n) => n.name === `${set} / ${screen}`).at(-1) ?? page.children.find((n) => n.name === name && n.type !== 'TEXT');
        if (!frame) { missing.push(`${set} / ${screen}`); x += 1440 + GAP; continue; }
        if (frame.parent !== page) page.appendChild(frame);
        Object.assign(frame, { name, x, y: top + LABEL });
        tallest = Math.max(tallest, frame.height);
        x += frame.width + GAP;
      }
      x += STAGE_GAP - GAP;
    }
    ys[pageId] = top + LABEL + tallest + ROW_GAP;
  }
  return { missing };
}
writeFileSync(`${here}out/flow-layout.js`, `${layout}\nreturn await layout(${JSON.stringify(rows)}, ${JSON.stringify(workspace.figma.captureTestsPage)});\n`);
console.log('Next: run out/flow-layout.js with use_figma.');
