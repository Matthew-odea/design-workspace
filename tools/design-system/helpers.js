// ---- shared v2 helpers: paste at the top of every use_figma script ----
// Found by name, so the helpers work in any file laid out as README.md says.
const page = figma.root.children.find((p) => p.name === 'Design system'); await figma.setCurrentPageAsync(page);
const ALLV = await figma.variables.getLocalVariablesAsync();
const V = (n) => { const v = ALLV.find((x) => x.name === n); if (!v) throw new Error('no variable ' + n); return v; };
const paint = (n) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', V(n));
// Clearing first matters: re-applying the colour a node already has can leave it showing stale black.
const fill = (node, n) => { node.fills = []; node.fills = n ? [paint(n)] : []; };
// Strokes count in auto-layout size in this file, so an outlined hug frame would grow 2px.
const stroke = (node, n, w = 1, align = 'INSIDE') => { node.strokes = [paint(n)]; node.strokeWeight = w; node.strokeAlign = align; if ('strokesIncludedInLayout' in node) node.strokesIncludedInLayout = false; };
const strokeSides = (node, n, { t = 0, r = 0, b = 0, l = 0 }) => { node.strokes = [paint(n)]; node.strokeAlign = 'INSIDE'; node.strokeTopWeight = t; node.strokeRightWeight = r; node.strokeBottomWeight = b; node.strokeLeftWeight = l; };
const radius = (node, n) => { for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) node.setBoundVariable(k, V(n)); };
// pad(node, top, right, bottom, left): each is a Spacing variable name or null for 0
const pad = (node, t, r = t, b = t, l = r) => { for (const [k, n] of Object.entries({ paddingTop: t, paddingRight: r, paddingBottom: b, paddingLeft: l })) { if (n) node.setBoundVariable(k, V(n)); else node[k] = 0; } };
const gap = (node, n) => node.setBoundVariable('itemSpacing', V(n));
const size = (node, w, h) => { if (w) node.setBoundVariable('width', V(w)); if (h) node.setBoundVariable('height', V(h)); };
const TSL = await figma.getLocalTextStylesAsync();
const TS = (n) => { const s = TSL.find((x) => x.name === n); if (!s) throw new Error('no text style ' + n); return s.id; };
const ESL = await figma.getLocalEffectStylesAsync();
const ES = (n) => { const s = ESL.find((x) => x.name === n); if (!s) throw new Error('no effect style ' + n); return s.id; };
await Promise.all([['Inter', 'Regular'], ['Inter', 'Medium'], ['Inter', 'Semi Bold'], ['Material Symbols Rounded', 'Regular']].map(([family, style]) => figma.loadFontAsync({ family, style })));
const text = async (chars, style, color = 'text/primary') => { const t = figma.createText(); await t.setTextStyleIdAsync(TS(style)); t.characters = chars; fill(t, color); return t; };
const ICONSET = page.findOne((n) => n.type === 'COMPONENT_SET' && n.name === 'Icon');
const ICON_NAME = ICONSET && Object.keys(ICONSET.componentPropertyDefinitions).find((k) => k.startsWith('Name#'));
const icon = (name, sz = 16, color = 'icon/default') => { const i = ICONSET.children.find((c) => c.name === `Size=${sz}`).createInstance(); i.setProperties({ [ICON_NAME]: name }); fill(i.children[0], color); return i; };
const hrow = (props = {}) => figma.createAutoLayout('HORIZONTAL', props);
const vcol = (props = {}) => figma.createAutoLayout('VERTICAL', props);
// ---- end helpers ----
