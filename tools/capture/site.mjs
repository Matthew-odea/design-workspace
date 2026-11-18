// Capture a whole site: find its pages, keep one of each kind, and capture them all as one screen set.
//   node site.mjs <url> [--limit 20] [--page <figma page id>]
// The pages come from the site's sitemap (sitemap.xml, or those robots.txt names), else from following its own links
// from <url>. Only pages on the same site are kept. Pages that share a template count once: a section with three or
// more pages at the same depth (a shop's products), or under a number (a blog's /2026/11/ posts), keeps its first.
// shortcut: guesses templates from addresses alone; compare the pages' layouts if it keeps near-identical pages. It writes the set to
// out/sites/<host>.mjs and captures it to out/<host>/, like any set (capture.mjs). Then, as for any set: paste
// out/<host>/ (copy.mjs, or cdp.py's paste), and `node layout.mjs out/sites/<host>.mjs` lays the frames out as a site
// map on --page (the paste page by default): a column per top-level section, each frame named by its address.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { workspace } from './workspace.mjs';

const here = new URL('.', import.meta.url).pathname;
const NOT_PAGES = /\.(pdf|png|jpe?g|gif|svg|webp|avif|ico|zip|gz|xml|txt|json|rss|atom|css|js|mjs|mp3|mp4|webm|mov|woff2?)$/i;
const host = (u) => u.hostname.replace(/^www\./, '');

// The pages worth capturing from a list of addresses: on start's site, deduplicated, one per kind, home first,
// at most limit. Returns each with its path, a label, its section, and how many pages of its kind it stands for.
export function pick(urls, start, limit) {
  const site = new URL(start);
  const paths = [];
  for (const raw of urls) {
    let u;
    try {
      u = new URL(raw, site);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol) || host(u) !== host(site) || NOT_PAGES.test(u.pathname)) continue;
    const path = u.pathname.replace(/\/+$/, '') || '/';
    if (!paths.includes(path)) paths.push(path);
  }
  // A page's kind: its address with numbers made wild, and, in a section of 3 or more pages, its last part too.
  const parts = (p) => p.split('/').filter(Boolean).map((s) => (/\d/.test(s) ? '*' : s));
  const parent = (p) => parts(p).slice(0, -1).join('/');
  const siblings = {};
  for (const p of paths) if (parts(p).length > 1) siblings[parent(p)] = (siblings[parent(p)] ?? 0) + 1;
  const kinds = new Map();
  for (const p of paths) {
    const kind = siblings[parent(p)] >= 3 || parent(p).includes('*') ? `${parent(p)}/*` : parts(p).join('/');
    kinds.has(kind) ? kinds.get(kind).like++ : kinds.set(kind, { path: p, like: 1 });
  }
  const depth = (p) => parts(p).length;
  return [...kinds.values()]
    .sort((a, b) => depth(a.path) - depth(b.path)) // stable, so the sitemap's own order holds within a depth
    .slice(0, limit)
    .map(({ path, like }) => ({
      path,
      label: like > 1 ? `${path} (and ${like - 1} like it)` : path,
      section: depth(path) > 1 ? `/${path.split('/')[1]}` : '/',
    }));
}

const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const get = (url) => fetch(url, { redirect: 'follow' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');

// Every address in the site's sitemaps, following sitemap indexes (at most 20 sitemaps).
export async function fromSitemaps(site) {
  const robots = await get(new URL('/robots.txt', site));
  const queue = [...robots.matchAll(/^sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  if (!queue.length) queue.push(new URL('/sitemap.xml', site).href);
  const pages = [];
  for (let i = 0; i < queue.length && i < 20; i++) {
    for (const loc of locs(await get(queue[i]))) (/\.xml(\.gz)?$/i.test(loc) ? queue : pages).push(loc);
  }
  return pages;
}

// No sitemap: the links on start, then on the pages it links to, in the order found, visiting at most `visits` pages.
export async function fromLinks(start, visits) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const found = [start];
  try {
    for (let i = 0; i < found.length && i < visits; i++) {
      if (pick(found.slice(i, i + 1), start, 1).length === 0) continue; // another site's page: don't visit it
      await page.goto(found[i], { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
      for (const href of await page.evaluate(() => [...document.links].map((a) => a.href)).catch(() => [])) if (!found.includes(href)) found.push(href);
    }
  } finally {
    await browser.close();
  }
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const option = (name, fallback) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : fallback);
  const limit = Number(option('--limit', 20));
  const figmaPage = option('--page', workspace.figma.pastePage);
  const [start] = args;
  if (!start?.includes('://')) {
    console.error('Usage: node site.mjs <url> [--limit 20] [--page <figma page id>]');
    process.exit(1);
  }
  let urls = await fromSitemaps(start);
  const source = urls.length ? 'its sitemap' : 'its links';
  if (!urls.length) urls = await fromLinks(start, limit * 2);
  const pages = pick([start, ...urls], start, limit);
  console.log(`${pages.length} pages from ${source} (${urls.length} addresses found):\n${pages.map((p) => `  ${p.label}`).join('\n')}`);

  const name = host(new URL(start));
  const screens = pages.map((p, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${p.path.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'home'}`, ...p }));
  const sections = [...new Set(screens.map((s) => s.section))];
  const flow = {
    page: figmaPage,
    row: name,
    stages: sections.map((sec) => [sec, screens.filter((s) => s.section === sec).map((s) => s.name)]),
    labels: Object.fromEntries(screens.map((s) => [s.name, s.label])),
  };
  mkdirSync(`${here}out/sites`, { recursive: true });
  const file = `${here}out/sites/${name}.mjs`;
  writeFileSync(file, `// Written by site.mjs from ${start}.\nexport const baseUrl = ${JSON.stringify(new URL(start).origin)};\nexport default ${JSON.stringify(screens.map(({ name, path }) => ({ name, path })), null, 1)};\nexport const flow = ${JSON.stringify(flow, null, 1)};\n`);
  console.log(`Wrote ${file}. Capturing it…`);
  execFileSync(process.execPath, [`${here}capture.mjs`, file], { stdio: 'inherit' });
  console.log(`Next: paste out/${name}/, then node layout.mjs ${file}`);
}
