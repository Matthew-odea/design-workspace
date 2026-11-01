// ---- shared v3 helpers: paste at the top of every use_figma script ----
// Found by name, so the helpers work in any file laid out as README.md says.
// To work on another page (a builder's Redesign page), put `const PAGE_NAME = 'Redesign';` above the helpers.
const DS = figma.root.children.find((p) => p.name === 'Design system'); await DS.loadAsync();
const page = typeof PAGE_NAME === 'undefined' ? DS : figma.root.children.find((p) => p.name === PAGE_NAME); await figma.setCurrentPageAsync(page);
const ALLV = await figma.variables.getLocalVariablesAsync();
const V = (n) => { const v = ALLV.find((x) => x.name === n); if (!v) throw new Error('no variable ' + n); return v; };
const COLL = Object.fromEntries((await figma.variables.getLocalVariableCollectionsAsync()).map((c) => [c.name, c]));
const paint = (n) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', V(n));
// Clearing first matters: re-applying the colour a node already has can leave it showing stale black.
// fill(node, 'surface/bg'), fill(node, ['status/danger', 'line/hairline']) for a state layer on top, fill(node, null) for none.
const fill = (node, n) => { node.fills = []; node.fills = !n ? [] : (Array.isArray(n) ? n : [n]).map(paint); };
// Strokes count in auto-layout size in this file, so an outlined hug frame would grow 2px.
const stroke = (node, n, w = 1, align = 'INSIDE') => { node.strokes = [paint(n)]; node.strokeWeight = w; node.strokeAlign = align; if ('strokesIncludedInLayout' in node) node.strokesIncludedInLayout = false; };
const strokeSides = (node, n, { t = 0, r = 0, b = 0, l = 0 }) => { node.strokes = [paint(n)]; node.strokeAlign = 'INSIDE'; node.strokeTopWeight = t; node.strokeRightWeight = r; node.strokeBottomWeight = b; node.strokeLeftWeight = l; };
// radius(node, 'radius/control'): Radius variables are radius/small 4, control 8, card 12, panel 20, pill 999.
const radius = (node, n) => { for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) node.setBoundVariable(k, V(n)); };
// pad(node, top, right, bottom, left): each is a Spacing variable name ('space/12') or null for 0
const pad = (node, t, r = t, b = t, l = r) => { for (const [k, n] of Object.entries({ paddingTop: t, paddingRight: r, paddingBottom: b, paddingLeft: l })) { if (n) node.setBoundVariable(k, V(n)); else node[k] = 0; } };
const gap = (node, n) => node.setBoundVariable('itemSpacing', V(n));
// size(node, 'size/control-md', 'size/control-md'): binds fixed width and/or height to Size variables.
const size = (node, w, h) => { if (w) { node.layoutSizingHorizontal = 'FIXED'; node.setBoundVariable('width', V(w)); } if (h) { node.layoutSizingVertical = 'FIXED'; node.setBoundVariable('height', V(h)); } };
const TSL = await figma.getLocalTextStylesAsync();
const TS = (n) => { const s = TSL.find((x) => x.name === n); if (!s) throw new Error('no text style ' + n); return s.id; };
const ESL = await figma.getLocalEffectStylesAsync();
const ES = (n) => { const s = ESL.find((x) => x.name === n); if (!s) throw new Error('no effect style ' + n); return s.id; };
const effect = (node, n) => node.setEffectStyleIdAsync(ES(n));
await Promise.all([['Plus Jakarta Sans', 'Regular'], ['Plus Jakarta Sans', 'Medium'], ['Plus Jakarta Sans', 'SemiBold'], ['Plus Jakarta Sans', 'Bold'], ['Fira Code', 'Regular'], ['Material Symbols Rounded', 'Regular'], ['Material Symbols Rounded', 'Medium']].map(([family, style]) => figma.loadFontAsync({ family, style })));
// text('Continue', 'body/medium', 'brand/on-brand'): text styles are the spec's type steps (display, h1, h2, h3, body-lg, body, small, caption, mono, timer, ...).
const text = async (chars, style, color = 'text/ink', name) => { const t = figma.createText(); await t.setTextStyleIdAsync(TS(style)); t.characters = chars; fill(t, color); if (name) t.name = name; return t; };
const ICONSET = DS.findOne((n) => n.type === 'COMPONENT_SET' && n.name === 'Icon');
const ICON_NAME = ICONSET && Object.keys(ICONSET.componentPropertyDefinitions).find((k) => k.startsWith('Name#'));
// icon('close', 20, 'text/muted'): a Material Symbols Rounded name; sizes 16, 20 and 24 only.
const icon = (name, sz = 20, color = 'text/ink') => { const i = ICONSET.children.find((c) => c.name === `Size=${sz}`).createInstance(); i.setProperties({ [ICON_NAME]: name }); fill(i.children[0], color); i.name = name; return i; };
// inst('Button', { Variant: 'secondary', Size: 'md' }): an instance of a Design system component; unnamed properties keep the default.
const inst = (setName, props = {}) => { const set = DS.findOne((n) => n.type === 'COMPONENT_SET' && n.name === setName) || DS.findOne((n) => n.type === 'COMPONENT' && n.name === setName && n.parent.type !== 'COMPONENT_SET'); if (!set) throw new Error('no component ' + setName); if (set.type === 'COMPONENT') return set.createInstance(); const d = set.defaultVariant.variantProperties; const want = { ...d, ...props }; const c = set.children.find((v) => Object.entries(want).every(([k, x]) => v.variantProperties[k] === x)); if (!c) throw new Error(`no variant ${setName} ${JSON.stringify(props)}`); return c.createInstance(); };
// setProp(instance, 'Label', 'Start'): sets a component property by its name, without the #id suffix.
const setProp = (i, prop, val) => { const k = Object.keys(i.componentProperties).find((k) => k.split('#')[0] === prop); if (!k) throw new Error(`no property ${prop} on ${i.name}`); i.setProperties({ [k]: val }); return i; };
// dark(frame): show a frame and everything in it in the Dark colour mode.
const dark = (node) => node.setExplicitVariableModeForCollection(COLL.Color, COLL.Color.modes.find((m) => m.name === 'Dark').modeId);
// hrow/vcol: auto-layout frames with no fill that don't clip, so focus rings and shadows inside them show.
const hrow = (props = {}) => { const f = figma.createAutoLayout('HORIZONTAL', props); f.fills = []; f.clipsContent = false; return f; };
const vcol = (props = {}) => { const f = figma.createAutoLayout('VERTICAL', props); f.fills = []; f.clipsContent = false; return f; };
// ---- end helpers ----
