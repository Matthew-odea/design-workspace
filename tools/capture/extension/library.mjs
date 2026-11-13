// A Figma library's table, for pasting a page's components as its instances (snapshot.mjs's fromLibrary): built from
// the library file itself through Figma's REST API, so it works with any library whose components have the names the
// page's UI library uses (components.mjs): "<Button>", "Button" or "IconButton". The options page (options.js) runs it.

// The file key in a Figma link (figma.com/design/<key>/..., /file/<key>/...).
export const fileKey = (link) => /figma\.com\/(?:design|file)\/([A-Za-z0-9]+)/.exec(link)?.[1] ?? null;

// From the library's component sets, each { key, name, props } with props its componentPropertyDefinitions: the ones
// named after an MUI component, keyed by that name. A property's "#id" suffix is dropped, as Figma takes names alone.
// Text: the set's first text property, which takes the element's text. Parts: boolean properties for an icon, avatar or
// adornment, which MUI marks with a class of the same name (Start Icon: MuiButton-startIcon).
export function tableFrom(name, sets) {
  const components = {};
  for (const set of sets) {
    const mui = /^<?\s*([A-Z][A-Za-z0-9]*)\s*>?$/.exec(set.name.trim())?.[1]; // "<Button>" or "Button", not "Card / header"
    if (!mui) continue;
    const entry = { key: set.key, variants: {}, parts: {} };
    for (const [full, def] of Object.entries(set.props ?? {})) {
      const prop = full.replace(/#[^#]*$/, '');
      if (def.type === 'VARIANT') entry.variants[prop] = def.variantOptions ?? [];
      else if (def.type === 'TEXT') entry.text ??= prop;
      else if (def.type === 'BOOLEAN' && /icon|avatar|adornment/i.test(prop)) entry.parts[prop] = prop.trim().replace(/\s+(\w)/g, (_, c) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
    }
    // Two sets with one name: the one with more variants, the fuller one.
    if (!components[mui] || Object.keys(entry.variants).length > Object.keys(components[mui].variants).length) components[mui] = entry;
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
