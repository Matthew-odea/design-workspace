// Finds the Figma library to paste a page's components as, by itself, through the reader's signed-in figma.com session:
// Figma's own search over every library they can use (/api/search/library_assets, the address Figma's web app uses),
// for each component the page has ("Button", "Chip"); the library with most of them; and each set's variants, text and
// icons, from the set's canvas (the file data Figma inserts it from). These addresses aren't Figma's public API, so
// anything unexpected gives null, and worker.js falls back to the library linked in the options. Built to figma.js.
import { decodeFigmaData } from '@figit/fig-kiwi';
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
  for (const { name, set } of found.filter((f) => f.set.library_key === library)) {
    const id = `${set.key}@${set.version}`;
    if (!cache[id]) {
      for (const fv of FORMATS) {
        const r = await get(`/api/file_proxy/state_group/${set.key}/canvas?ver=${encodeURIComponent(set.version)}&fv=${fv}`);
        if (!r.ok) continue;
        const bytes = new Uint8Array(await r.arrayBuffer());
        try {
          cache[id] = entryFromCanvas(set.key, bytes);
        } catch {}
        if (cache[id]) break;
      }
    }
    if (cache[id]) components[name] = fuller(components[name], cache[id]);
  }
  return Object.keys(components).length ? { name: 'your Figma library', key: library, components } : null;
}
