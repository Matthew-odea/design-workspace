// Rebuilds the "Color / Light" and "Color / Dark" boards in the Design system page's Foundations section
// from the live Color variables, so every swatch and hex label matches the tokens.
// Run it with the Figma MCP's use_figma after adding, removing or changing a colour token.
const page = figma.root.children.find((p) => p.name === 'Design system'); await figma.setCurrentPageAsync(page);
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const all = await figma.variables.getLocalVariablesAsync();
const byId = Object.fromEntries(all.map((v) => [v.id, v]));
const color = cols.find((c) => c.name === 'Color');
const V = (n) => all.find((v) => v.name === n);
const paint = (v) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v);
const hex = (c) => '#' + [c.r, c.g, c.b].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase()
  + (c.a !== undefined && c.a < 1 ? ` at ${Math.round(c.a * 100)}%` : '');
// Color aliases resolve in the board's mode; Product resolves to its first mode; Primitives have one mode.
const resolve = (v, modeId) => {
  const m = v.variableCollectionId === color.id ? modeId : cols.find((c) => c.id === v.variableCollectionId).modes[0].modeId;
  const val = v.valuesByMode[m];
  return val && val.type === 'VARIABLE_ALIAS' ? resolve(byId[val.id], modeId) : val;
};
const TSL = await figma.getLocalTextStylesAsync();
const TS = (n) => TSL.find((s) => s.name === n).id;
await Promise.all(['Regular', 'Medium'].map((style) => figma.loadFontAsync({ family: 'Plus Jakarta Sans', style })));
const frame = (dir, name) => { const f = figma.createAutoLayout(dir, { name }); f.fills = []; f.clipsContent = false; return f; };
const text = async (chars, style, colorVar) => { const t = figma.createText(); await t.setTextStyleIdAsync(TS(style)); t.characters = chars; t.fills = [paint(V(colorVar))]; return t; };

const sec = page.findOne((n) => n.type === 'SECTION' && n.name === 'Foundations');
const old = sec.children.filter((c) => c.name === 'Color / Light' || c.name === 'Color / Dark');
const anchor = old.find((c) => c.name === 'Color / Light');
const x0 = anchor ? anchor.x : 80, y0 = anchor ? anchor.y : 200;
old.forEach((c) => c.remove());

const groups = {};
for (const v of all.filter((v) => v.variableCollectionId === color.id)) (groups[v.name.split('/')[0]] ||= []).push(v);
const boards = [];
for (const mode of ['Light', 'Dark']) {
  const modeId = color.modes.find((m) => m.name === mode).modeId;
  const board = frame('HORIZONTAL', `Color / ${mode}`);
  sec.appendChild(board);
  board.fills = [paint(V('surface/surface'))];
  board.setBoundVariable('itemSpacing', V('space/32'));
  for (const k of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']) board.setBoundVariable(k, V('space/24'));
  for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) board.setBoundVariable(k, V('radius/card'));
  if (mode === 'Dark') board.setExplicitVariableModeForCollection(color, modeId);
  for (const [group, vars] of Object.entries(groups)) {
    const col = frame('VERTICAL', group);
    col.setBoundVariable('itemSpacing', V('space/12'));
    board.appendChild(col);
    for (const v of vars) {
      const row = frame('HORIZONTAL', v.name);
      row.setBoundVariable('itemSpacing', V('space/8'));
      row.counterAxisAlignItems = 'CENTER';
      const sw = figma.createRectangle();
      sw.name = 'swatch'; sw.resize(32, 32);
      sw.fills = [paint(v)];
      sw.strokes = [paint(V('line/border'))]; sw.strokeWeight = 1; sw.strokeAlign = 'INSIDE';
      for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) sw.setBoundVariable(k, V('radius/small'));
      const labels = frame('VERTICAL', 'text');
      labels.appendChild(await text(v.name, 'body/medium', 'text/ink'));
      labels.appendChild(await text(hex(resolve(v, modeId)), 'small', 'text/muted'));
      row.appendChild(sw); row.appendChild(labels);
      col.appendChild(row);
    }
  }
  boards.push(board);
}
boards[0].x = x0; boards[0].y = y0;
boards[1].x = x0 + boards[0].width + 80; boards[1].y = y0;
const product = sec.children.find((c) => c.name.startsWith('Product / '));
if (product) { product.x = boards[1].x + boards[1].width + 80; product.y = y0; }
return boards.map((b) => `${b.name} ${b.id} ${Math.round(b.width)}x${Math.round(b.height)}`);
