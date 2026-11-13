// A Figma library's table, for pasting a page's components as its instances (snapshot.mjs's fromLibrary): built from
// the library file itself through Figma's REST API, so it works with any library whose components have the names the
// page's UI library uses (components.mjs): "<Button>", "Button" or "IconButton". The options page (options.js) runs it.

// The file key in a Figma link (figma.com/design/<key>/..., /file/<key>/...).
export const fileKey = (link) => /figma\.com\/(?:design|file)\/([A-Za-z0-9]+)/.exec(link)?.[1] ?? null;

// The UI-library name a component set's name gives: "<Button>" or "Button", not "Card / header". Null for none.
export const componentName = (setName) => /^<?\s*([A-Z][A-Za-z0-9]*)\s*>?$/.exec(setName.trim())?.[1] ?? null;

// One component set's entry, from its properties, each { name, type, options }: variant properties with their options;
// the first text property, which takes the element's text; and boolean properties for an icon, avatar or adornment,
// which the UI libraries mark with a class of the same name (Start Icon: MuiButton-startIcon). A property's "#id" suffix
// is dropped, as Figma takes names alone.
export function entryFrom(key, props) {
  const entry = { key, variants: {}, parts: {} };
  for (const { name: full, type, options } of props) {
    const prop = full.replace(/#[^#]*$/, '');
    if (type === 'VARIANT') entry.variants[prop] = options ?? [];
    else if (type === 'TEXT') entry.text ??= prop;
    else if (/^BOOL/.test(type) && /icon|avatar|adornment/i.test(prop)) entry.parts[prop] = (prop.match(/[A-Za-z0-9]+/g) ?? []).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join(''); // "Icon?": icon
  }
  return entry;
}

// Two sets with one name: the one with more variants, the fuller one.
export const fuller = (a, b) => (!a || Object.keys(b.variants).length > Object.keys(a.variants).length ? b : a);

// From the library's component sets as Figma's REST API gives them, each { key, name, props } with props its
// componentPropertyDefinitions: the ones with a UI library's component name, keyed by that name.
export function tableFrom(name, sets) {
  const components = {};
  for (const set of sets) {
    const ui = componentName(set.name);
    if (!ui) continue;
    const props = Object.entries(set.props ?? {}).map(([n, d]) => ({ name: n, type: d.type, options: d.variantOptions }));
    components[ui] = fuller(components[ui], entryFrom(set.key, props));
  }
  return { name, components };
}

// The library at link, read with the reader's Figma access token. Throws with a message for the options page.
export async function loadLibrary(link, token, fetch = globalThis.fetch) {
  const key = fileKey(link);
  if (!key) throw new Error("That isn't a link to a Figma file. Open the library file in Figma and copy its link.");
  const get = async (path) => {
    const r = await fetch(`https://api.figma.com/v1/${path}`, { headers: { 'X-Figma-Token': token } });
    if (r.status === 401 || r.status === 403) throw new Error("Figma refused the token. Make one in Figma's settings, under Security, with read access to files.");
    if (r.status === 404) throw new Error("Figma can't find that file, or the token's account can't open it.");
    if (!r.ok) throw new Error(`Figma's API answered ${r.status}.`);
    return r.json();
  };
  const { meta } = await get(`files/${key}/component_sets`);
  const found = meta?.component_sets ?? [];
  if (!found.length) throw new Error('That file has no published component sets. Is it the library file?');
  const sets = [];
  let name = '';
  for (let i = 0; i < found.length; i += 50) {
    const batch = found.slice(i, i + 50);
    const r = await get(`files/${key}/nodes?ids=${encodeURIComponent(batch.map((s) => s.node_id).join(','))}`);
    name ||= r.name;
    for (const s of batch) sets.push({ key: s.key, name: s.name, props: r.nodes?.[s.node_id]?.document?.componentPropertyDefinitions });
  }
  return tableFrom(name, sets);
}
