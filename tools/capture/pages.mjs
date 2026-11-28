// A whole site's pages, for site.mjs and the extension's "Copy the whole site": which pages to capture, and the pages'
// snapshots (snapshot.mjs) merged into one copy, side by side. Runs in Node and in the extension's worker.

const NOT_PAGES = /\.(pdf|png|jpe?g|gif|svg|webp|avif|ico|zip|gz|xml|txt|json|rss|atom|css|js|mjs|mp3|mp4|webm|mov|woff2?)$/i;
export const host = (u) => new URL(u).hostname.replace(/^www\./, '');
const sectionOf = (path) => (path.split('/').filter(Boolean).length > 1 ? `/${path.split('/')[1]}` : '/');
const pathOf = (u) => u.pathname.replace(/\/+$/, '') || '/';

// The pages worth capturing from a list of addresses: on start's site, deduplicated, one per kind, home first, at most
// limit. Returns each with its path, a label, its section, and how many pages of its kind it stands for. Pages that share
// a template count once: everything in a section of three or more pages (a shop's products, a wiki's articles, at any
// depth below it), or under a number (a blog's /2026/11/ posts), keeps its first. A wiki's tool pages (Special:Search)
// and a script's addresses with a query (/w/index.php?action=edit) aren't pages to copy.
// shortcut: guesses templates from addresses alone; compare the pages' layouts if it keeps near-identical pages.
const SCRIPT = /\.(php|aspx?|cgi|jsp)$/i;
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
    if (decodeURIComponent(u.pathname).split('/').some((s) => s.includes(':')) || (u.search && SCRIPT.test(u.pathname))) continue;
    const path = pathOf(u);
    if (!paths.includes(path)) paths.push(path);
  }
  // A page's kind: its address with numbers made wild, cut after the first section holding 3 or more pages, or after the
  // first part followed by a number.
  const parts = (p) => p.split('/').filter(Boolean).map((s) => (/\d/.test(s) ? '*' : s));
  const under = {}; // pages below each section, at any depth
  for (const p of paths) parts(p).slice(0, -1).forEach((_, d, ps) => (under[ps.slice(0, d + 1).join('/')] = (under[ps.slice(0, d + 1).join('/')] ?? 0) + 1));
  const kindOf = (p) => {
    const ps = parts(p);
    for (let d = 1; d < ps.length; d++) if (under[ps.slice(0, d).join('/')] >= 3 || ps[d] === '*') return `${ps.slice(0, d).join('/')}/*`;
    return ps.join('/');
  };
  const kinds = new Map();
  for (const p of paths) {
    const kind = kindOf(p);
    kinds.has(kind) ? kinds.get(kind).like++ : kinds.set(kind, { path: p, like: 1 });
  }
  const depth = (p) => parts(p).length;
  return [...kinds.values()]
    .sort((a, b) => depth(a.path) - depth(b.path)) // stable, so the sitemap's own order holds within a depth
    .slice(0, limit)
    .map(({ path, like }) => ({
      path,
      label: like > 1 ? `${path} (and ${like - 1} like it)` : path,
      section: sectionOf(path),
    }));
}

// pick's pages at the addresses their server sends them on to, so two addresses for one page show and copy once:
// tailwindcss.com's /docs and /docs/installation both send you to /docs/installation/using-vite (28 Nov 2026). The first
// of them keeps its place under the address it ends at. A page sent to another site goes; one that can't be reached
// keeps its address. init goes to fetch (the extension sends the reader's cookies, so pages behind a login stay).
// shortcut: follows the server's redirects only, not a script's or a meta refresh's; read the HTML if those turn up.
export async function settle(pages, start, init = {}) {
  const site = new URL(start);
  const ends = [];
  let next = 0;
  const one = async () => {
    for (let i; (i = next++) < pages.length; ) {
      const at = new URL(pages[i].path, site);
      ends[i] = await fetch(at, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(10000), ...init }).then((r) => new URL(r.url || at), () => at);
    }
  };
  await Promise.all(Array.from({ length: 8 }, one)); // 8 at a time
  const seen = new Set();
  return pages.flatMap((page, i) => {
    const path = pathOf(ends[i]);
    if (host(ends[i]) !== host(site) || seen.has(path)) return [];
    seen.add(path);
    return [{ ...page, path, label: path + page.label.slice(page.path.length), section: sectionOf(path) }];
  });
}

const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const get = (url) => fetch(url, { redirect: 'follow' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');

// Every address in the site's sitemaps (sitemap.xml, or those robots.txt names), following sitemap indexes, at most 20.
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

// What a page's HTML says about itself, for the whole site's chooser: its title, description and share picture, read
// from the HTML alone, without running or drawing the page.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (s) => s?.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(1).replace(/^x/i, ''), /^#x/i.test(e) ? 16 : 10)) : ENTITIES[e.toLowerCase()] ?? m)).replace(/\s+/g, ' ').trim() || null;
export function about(html, url) {
  const metas = {};
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, k, a, b]) => [k.toLowerCase(), a ?? b]));
    const key = (attrs.property ?? attrs.name)?.toLowerCase();
    if (key && attrs.content != null) metas[key] ??= attrs.content;
  }
  const image = metas['og:image'] ?? metas['twitter:image'];
  let picture = null;
  try {
    picture = image ? new URL(text(image), url).href : null;
  } catch {}
  return {
    title: text(metas['og:title'] ?? html.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1]),
    description: text(metas['og:description'] ?? metas.description),
    image: picture,
  };
}

const field = (html, name) => html.match(new RegExp(`\\(${name}\\)(.*?)\\(/${name}\\)`))?.[1];
const decode = (b64) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
const encode = (value) => {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

// Several pages' clipboard snapshots (snapshot.mjs's snapshotHtml) as one, which pastes as one frame named title with a
// frame per page, side by side and named by names. Figma reads only the first snapshot in a copy, so one copy with
// several snapshots in it pastes one page (tried 19 Nov 2026).
export function merge(htmls, names, title) {
  const GAP = 200;
  let next = 0;
  let x = 0;
  const pages = [];
  const assets = {};
  const fonts = {};
  let source = 'mcp';
  let first;
  for (const [i, html] of htmls.entries()) {
    const meta = decode(field(html, 'figmeta'));
    if (meta.source !== 'mcp') source = meta.source; // a page with library tags makes the whole copy say so
    const doc = decode(field(html, 'figh2d'));
    first ??= doc;
    (function walk(node) {
      node.id = `h2d-node-${next++}`; // unique across the pages
      if (node.rect) node.rect = { ...node.rect, x: node.rect.x + x };
      // Fixed to the window (a floating chat button) means fixed to its own page here, not to the whole paste.
      if (node.styles?.position === 'fixed') node.styles.position = 'absolute';
      node.childNodes?.forEach(walk);
    })(doc.root);
    // Each page's root becomes its frame. Figma drops a box with no look of its own, so it clips and has the page's
    // background; and it's a stacking context, or what the page draws behind it (a negative z-index) lands behind the
    // whole paste instead (both seen on a company site, 20 Nov 2026).
    const body = doc.root.childNodes.find((n) => n.tag === 'BODY');
    const clear = (c) => !c || /^(transparent|rgba\(0, 0, 0, 0\))$/.test(c);
    const background = [doc.root.styles.backgroundColor, body?.styles?.backgroundColor].find((c) => !clear(c)) ?? 'rgb(255, 255, 255)';
    Object.assign(doc.root, { tag: 'DIV', owningReactComponent: names[i] });
    Object.assign(doc.root.styles, { position: 'absolute', left: `${x}px`, top: '0px', zIndex: '0', overflow: 'hidden', backgroundColor: background });
    pages.push(doc.root);
    Object.assign(assets, doc.assets);
    for (const [k, f] of Object.entries(doc.fonts)) fonts[k] ? fonts[k].usages.push(...f.usages) : (fonts[k] = f);
    x += doc.documentRect.width + GAP;
  }
  const whole = { x: 0, y: 0, width: x - GAP, height: Math.max(...pages.map((p) => p.rect.height)) };
  const styles = { position: 'relative', backgroundColor: 'rgba(0, 0, 0, 0)', width: `${whole.width}px`, height: `${whole.height}px` };
  const root = { nodeType: 1, id: `h2d-node-${next++}`, tag: 'HTML', attributes: {}, styles, rect: whole, childNodes: pages };
  const doc = { ...first, documentTitle: title, root, documentRect: whole, assets, fonts };
  return (
    `<meta charset="utf-8"><span data-metadata="<!--(figmeta)${encode({ dataType: 'h2d', source, capturedAtIso: new Date().toISOString() })}(/figmeta)-->"></span>` +
    `<span data-h2d="<!--(figh2d)${encode(doc)}(/figh2d)-->"></span>`
  );
}
