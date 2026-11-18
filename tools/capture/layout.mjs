// Lays sets out on their flow page: a row per set under its `row` heading, its stages left to right with a label over
// each, every frame renamed to its label, which says what the screen does (see `flow` in a set).
//   node layout.mjs <set> ...     writes out/flow-layout.js; run that with the Figma MCP's use_figma
// Run it after pasting a set's new screens. It takes each frame's latest paste from the paste page, or keeps the one
// already on its page under its label (only its own page: a copy elsewhere with the same name is left alone), so it can
// run again. A fresh capture replaces its old frame unless layers were added on top of the old one. A stage longer than
// COLUMNS frames wraps onto more lines. Sets that share a page stack as rows. Labels it drew before, on any page, are
// replaced. It returns the frames it couldn't find, and the old frames it kept.
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { setFile, workspace } from './workspace.mjs';

const here = new URL('.', import.meta.url).pathname;
const sets = process.argv.slice(2);
if (!sets.length) throw new Error('Name the sets, e.g. node layout.mjs oral-instructor oral-student');
const rows = [];
for (const set of sets) {
  const { flow } = await import(setFile(set));
  if (!flow?.stages) throw new Error(`${set} has no flow.stages`);
  rows.push({ set: basename(setFile(set), '.mjs'), ...flow }); // capture.mjs names frames after the file, also for a set given by path
}

// Runs inside Figma.
async function layout(rows, testsPage) {
  const GAP = 200, STAGE_GAP = 600, LABEL = 160, ROW_GAP = 800, COLUMNS = 4;
  await Promise.all(['Bold', 'Regular'].map((style) => figma.loadFontAsync({ family: 'Inter', style })));
  const tests = await figma.getNodeByIdAsync(testsPage);
  await tests.loadAsync();
  const missing = [];
  const kept = []; // old frames with layers added on top, left in place of their fresh capture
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
    let x = 0, bottom = top;
    for (const [stage, screens] of stages) {
      label(stage, x, top, 56);
      // A long stage wraps onto more lines, COLUMNS frames wide, each line as tall as its tallest frame.
      let lineTop = top + LABEL, lineTallest = 0;
      screens.forEach((screen, i) => {
        if (i && i % COLUMNS === 0) (lineTop += lineTallest + GAP, (lineTallest = 0));
        const name = labels[screen];
        const fresh = tests.children.filter((n) => n.name === `${set} / ${screen}`).at(-1);
        const old = page.children.find((n) => n.name === name && n.type !== 'TEXT');
        // A fresh capture replaces its old frame, unless layers were added on top of the old one: that one is kept.
        let frame = old;
        if (fresh && old && old.children.length > 1) kept.push(name);
        else if (fresh) (old?.remove(), (frame = fresh));
        const at = { x: x + (i % COLUMNS) * (1440 + GAP), y: lineTop };
        if (!frame) return missing.push(`${set} / ${screen}`);
        if (frame.parent !== page) page.appendChild(frame);
        Object.assign(frame, { name, ...at });
        lineTallest = Math.max(lineTallest, frame.height);
      });
      bottom = Math.max(bottom, lineTop + lineTallest);
      x += Math.min(screens.length, COLUMNS) * (1440 + GAP) + STAGE_GAP - GAP;
    }
    ys[pageId] = bottom + ROW_GAP;
  }
  return { missing, kept };
}
writeFileSync(`${here}out/flow-layout.js`, `${layout}\nreturn await layout(${JSON.stringify(rows)}, ${JSON.stringify(workspace.figma.pastePage)});\n`);
console.log('Next: run out/flow-layout.js with use_figma.');
