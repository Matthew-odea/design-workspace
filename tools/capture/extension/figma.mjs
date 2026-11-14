// Finds the Figma library to paste a page's components as, by itself, through the reader's signed-in figma.com session:
// Figma's own search over every library they can use (/api/search/library_assets, the address Figma's web app uses),
// for each component the page has ("Button", "Chip"); the library with most of them; and each set's variants, text and
// icons, from the set's canvas (the file data Figma inserts it from). These addresses aren't Figma's public API, so
// anything unexpected gives null, and worker.js falls back to the library linked in the options. Built to figma.js.
import { composeClipboardHtml, decodeFigmaData, encodeFigmaData, parseClipboardHtml } from '@figit/fig-kiwi';
import { componentName, entryFrom, fuller } from './library.mjs';

const FIGMA = 'https://www.figma.com';
const signedIn = (path) => fetch(`${FIGMA}${path}`, { credentials: 'include' });
// Figma's file format version, which a canvas is asked for in. 100 worked on 14 Nov 2026; the next ones are tried after.
const FORMATS = [100, 101, 102, 103, 104, 105, 99, 110, 120];

// A set's entry from its canvas: its variant properties (stateGroupPropertyValueOrders) and other properties
// (componentPropDefs).
export function entryFromCanvas(key, bytes) {
  const set = decodeFigmaData(bytes).message.nodeChanges.find((n) => n.isStateGroup && n.componentKey === key);
  if (!set) return null;
  const variants = (set.stateGroupPropertyValueOrders ?? []).map(({ property, values }) => ({ name: property, type: 'VARIANT', options: values }));
  const others = (set.componentPropDefs ?? []).filter((d) => d.type !== 'VARIANT').map((d) => ({ name: d.name, type: d.type }));
  return entryFrom(key, [...variants, ...others]);
}

// Whether Figma swaps a paste's tagged components for library instances for this reader at all: its own switch,
// h2d_link_components, among the flags its web app's pages carry. On for this account on 13 Nov 2026, off on 14 Nov.
// False when signed out, or when Figma answers unexpectedly.
export async function linksComponents({ get = signedIn } = {}) {
  const r = await get('/files/recent');
  return r.ok && /h2d_link_components\\?":true/.test(await r.text());
}

// names: the UI-library component names on the page. cache: entries already read, by key and version, which this adds
// to. Null when the reader isn't signed in to Figma, no library has these components, or Figma answers unexpectedly.
export async function findLibrary(names, { get = signedIn, cache = {} } = {}) {
  const found = [];
  for (const name of names) {
    const r = await get(`/api/search/library_assets?query=${encodeURIComponent(name)}`);
    if (!r.ok) return null; // not signed in (401), or Figma has moved it
    const { meta } = await r.json();
    for (const set of meta?.state_groups ?? []) if (componentName(set.name ?? '') === name && set.library_key && set.key) found.push({ name, set });
  }
  if (!found.length) return null;
  const count = new Map();
  for (const { name, set } of found) count.set(set.library_key, (count.get(set.library_key) ?? new Set()).add(name));
  const [library] = [...count].sort((a, b) => b[1].size - a[1].size)[0];
  const components = {};
  const versions = {}; // each set's version, to read its canvas again for instances (withInstances)
  for (const { name, set } of found.filter((f) => f.set.library_key === library)) {
    const id = `${set.key}@${set.version}`;
    if (!cache[id]) {
      const bytes = await canvasOf(set.key, set.version, get);
      if (bytes) cache[id] = entryFromCanvas(set.key, bytes);
    }
    if (cache[id]) (components[name] = fuller(components[name], cache[id])), (versions[set.key] = set.version);
  }
  return Object.keys(components).length ? { name: 'your Figma library', key: library, components, versions } : null;
}

// A set's canvas: the set, its variants and all they use (styles, variables, icons), in Figma's file format, as Figma
// inserts it from. Null when no format version gives one.
async function canvasOf(key, version, get) {
  for (const fv of FORMATS) {
    const r = await get(`/api/file_proxy/state_group/${key}/canvas?ver=${encodeURIComponent(version)}&fv=${fv}`);
    if (!r.ok) continue;
    const bytes = new Uint8Array(await r.arrayBuffer());
    try {
      if (entryFromCanvas(key, bytes)) return bytes;
    } catch {}
  }
  return null;
}

const id = (g) => `${g.sessionID}:${g.localID}`;
const BLOBS = new Set(['dataBlob', 'commandsBlob', 'vectorNetworkBlob']); // the fields that point into a message's blobs
const moveBlobs = (value, by) => {
  if (Array.isArray(value)) for (const v of value) moveBlobs(v, by);
  else if (value && typeof value === 'object' && !ArrayBuffer.isView(value))
    for (const [k, v] of Object.entries(value)) {
      if (BLOBS.has(k) && typeof v === 'number') value[k] = v + by;
      else moveBlobs(v, by);
    }
};
const family = (nodes) => {
  const kids = new Map();
  for (const n of nodes) if (n.parentIndex) (kids.get(id(n.parentIndex.guid)) ?? kids.set(id(n.parentIndex.guid), []).get(id(n.parentIndex.guid))).push(n);
  const under = (g) => (kids.get(g) ?? []).flatMap((k) => [k, ...under(id(k.guid))]);
  return under;
};
const variantOf = (name) => Object.fromEntries(name.split(/,\s*/).map((p) => p.split('=').map((s) => s.trim())));

// Our page's layers (convert() in page.mjs, as clipboard HTML) with each layer in instances ({ guid, assetKey,
// variantProps }, from snapshot.mjs) swapped for an instance of that library set: the variant its variant properties
// name, with its text and icons set. The sets come along, as a copy from another Figma file carries them, so Figma
// links each instance to the library. Figma's desktop app takes this only without Chrome's label (worker.js).
export async function withInstances(html, instances, library, { get = signedIn } = {}) {
  const page = decodeFigmaData(parseClipboardHtml(html).fig).message;
  const nodes = page.nodeChanges;
  const have = new Set(nodes.map((n) => id(n.guid)));
  const sets = new Map();
  for (const key of new Set(instances.map((i) => i.assetKey))) {
    const bytes = library.versions?.[key] && (await canvasOf(key, library.versions[key], get));
    if (!bytes) continue;
    const { message } = decodeFigmaData(bytes);
    const set = message.nodeChanges.find((n) => n.isStateGroup && n.componentKey === key);
    sets.set(key, { set, under: family(message.nodeChanges) });
    const by = page.blobs.length;
    page.blobs.push(...message.blobs);
    for (const n of message.nodeChanges) {
      if (n.type === 'DOCUMENT') nodes.find((d) => d.type === 'DOCUMENT').sourceLibraryKey ??= n.sourceLibraryKey;
      else if (!have.has(id(n.guid))) moveBlobs(n, by), nodes.push(n), have.add(id(n.guid)); // sets share styles and icons
    }
  }
  const under = family(nodes);
  const byId = new Map(nodes.map((n) => [id(n.guid), n]));
  const gone = new Set();
  let made = 0;
  for (const { guid, assetKey, variantProps: props = {} } of instances) {
    const node = byId.get(guid);
    const lib = sets.get(assetKey);
    if (!node || !lib?.set || gone.has(guid)) continue;
    // The variant that matches most of the page's variant properties.
    const names = new Set((lib.set.stateGroupPropertyValueOrders ?? []).map((o) => o.property));
    const score = (v) => Object.entries(variantOf(v.name)).filter(([k, val]) => names.has(k) && String(props[k]) === val).length;
    const variant = lib.under(id(lib.set.guid)).filter((n) => n.type === 'SYMBOL' && id(n.parentIndex.guid) === id(lib.set.guid)).reduce((a, b) => (!a || score(b) > score(a) ? b : a), null);
    if (!variant) continue;
    // Its text and icons, as overrides on the layers its properties drive (a variant's own property points at the set's).
    const symbolOverrides = [];
    const inside = lib.under(id(variant.guid));
    for (const def of lib.set.componentPropDefs ?? []) {
      if (!(def.name in props) || !['TEXT', 'BOOL'].includes(def.type)) continue;
      const own = (variant.componentPropDefs ?? []).find((d) => d.parentPropDefId && id(d.parentPropDefId) === id(def.id));
      const ids = new Set([id(def.id), own && id(own.id)].filter(Boolean));
      const field = def.type === 'TEXT' ? 'TEXT_DATA' : 'VISIBLE';
      for (const n of inside.filter((n) => n.componentPropRefs?.some((r) => r.componentPropNodeField === field && ids.has(id(r.defID)))))
        symbolOverrides.push({ guidPath: { guids: [n.guid] }, ...(field === 'TEXT_DATA' ? { textData: { characters: String(props[def.name]) } } : { visible: !!props[def.name] }) });
    }
    for (const d of under(guid)) gone.add(id(d.guid));
    const keep = Object.fromEntries(Object.entries(node).filter(([k]) => /^(guid|phase|parentIndex|name|visible|opacity|size|transform|horizontalConstraint|verticalConstraint|stackPositioning|stackChild\w*)$/.test(k)));
    for (const k of Object.keys(node)) delete node[k];
    Object.assign(node, keep, { type: 'INSTANCE', symbolData: { symbolID: variant.guid, symbolOverrides } });
    made++;
  }
  page.nodeChanges = nodes.filter((n) => !gone.has(id(n.guid)));
  return { html: composeClipboardHtml(encodeFigmaData(page).base64), made };
}
