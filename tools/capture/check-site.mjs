// Self-check for pages.mjs's choice of pages: same site only, no files, one page per kind, home first, the limit.
//   node check-site.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { about, merge, pick, settle } from './pages.mjs';

const start = 'https://shop.test/';
const got = pick(
  [
    'https://shop.test/',
    'https://www.shop.test/about/',
    'https://shop.test/about#team',
    'https://other.test/pricing',
    'mailto:hi@shop.test',
    'https://shop.test/brochure.pdf',
    'https://shop.test/products/red-hat',
    'https://shop.test/products/blue-shirt',
    'https://shop.test/products/green-sock',
    'https://shop.test/blog/2026/11/launch',
    'https://shop.test/blog/2025/01/hello',
    'https://shop.test/help/returns',
  ],
  start,
  10,
);
assert.deepEqual(got, [
  { path: '/', label: '/', section: '/' },
  { path: '/about', label: '/about', section: '/' },
  { path: '/products/red-hat', label: '/products/red-hat (and 2 like it)', section: '/products' },
  { path: '/help/returns', label: '/help/returns', section: '/help' },
  { path: '/blog/2026/11/launch', label: '/blog/2026/11/launch (and 1 like it)', section: '/blog' },
]);
assert.equal(pick(['https://shop.test/a', 'https://shop.test/b', 'https://shop.test/c'], start, 2).length, 2);
// A wiki: its articles are one kind, titles with a slash too; its tool pages and a script's edit links aren't pages.
const wiki = 'https://wiki.test/wiki/Sun';
assert.deepEqual(
  pick([wiki, 'https://wiki.test/wiki/Moon', 'https://wiki.test/wiki/Herbig_Ae/Be_star', 'https://wiki.test/wiki/Special:Search', 'https://wiki.test/wiki/Talk%3ASun', 'https://wiki.test/w/index.php?title=Sun&action=edit', 'https://wiki.test/'], wiki, 10).map((p) => p.label),
  ['/', '/wiki/Sun (and 2 like it)'],
);
console.log('pages.mjs picks pages as expected');

// settle(): two addresses the server sends to one page (tailwindcss.com's /docs and /docs/installation) show once, at
// the address they end at; a page sent to another site (localhost is another host than 127.0.0.1) goes.
const moves = { '/docs': '/docs/installation/using-vite', '/docs/installation': '/docs/installation/using-vite/' };
const server = createServer((req, res) => (moves[req.url] ? res.writeHead(307, { location: moves[req.url] }) : res.writeHead(200)).end());
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const local = `http://127.0.0.1:${server.address().port}/`;
moves['/login'] = `http://localhost:${server.address().port}/`;
try {
  const found = pick([local, `${local}docs`, `${local}docs/installation`, `${local}login`, `${local}docs/installation/using-vite`, `${local}about`], local, 10);
  assert.deepEqual((await settle(found, local)).map((p) => [p.path, p.section]), [['/', '/'], ['/docs/installation/using-vite', '/docs'], ['/about', '/']]);
} finally {
  server.close();
}
console.log('pages.mjs follows redirects as expected');

// merge(): two pages' snapshots as one, side by side, each named, ids unique, a library tag kept, text intact.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64');
const snap = (text, source, width) => {
  const leaf = { nodeType: 3, id: 'h2d-node-2', text, rect: { x: 10, y: 10, width: 50, height: 20 } };
  const chat = { nodeType: 1, id: 'h2d-node-3', tag: 'DIV', attributes: {}, styles: { position: 'fixed' }, rect: { x: 900, y: 80, width: 40, height: 20 }, childNodes: [] };
  const body = { nodeType: 1, id: 'h2d-node-1', tag: 'BODY', attributes: {}, styles: {}, rect: { x: 0, y: 0, width, height: 100 }, childNodes: [leaf, chat] };
  const root = { nodeType: 1, id: 'h2d-node-0', tag: 'HTML', attributes: {}, styles: {}, rect: { x: 0, y: 0, width, height: 100 }, childNodes: [body] };
  const doc = { documentTitle: text, root, documentRect: root.rect, viewportRect: root.rect, devicePixelRatio: 2, version: 2, assets: { [text]: {} }, fonts: { inter: { familyName: 'Inter', faces: [], usages: [text] } } };
  return `<span data-metadata="<!--(figmeta)${b64({ dataType: 'h2d', source })}(/figmeta)-->"></span><span data-h2d="<!--(figh2d)${b64(doc)}(/figh2d)-->"></span>`;
};
const html = merge([snap('Café ✓', 'mcp', 1440), snap('Two', 'make-local', 1000)], ['/', '/two'], 'shop.test');
const read = (name) => JSON.parse(Buffer.from(html.match(new RegExp(`\\(${name}\\)(.*?)\\(/${name}\\)`))[1], 'base64').toString('utf8'));
const doc = read('figh2d');
const ids = [];
(function walk(n) { ids.push(n.id); n.childNodes?.forEach(walk); })(doc.root);
assert.equal(new Set(ids).size, ids.length, 'ids are unique');
assert.equal(read('figmeta').source, 'make-local');
assert.deepEqual(doc.root.rect, { x: 0, y: 0, width: 2640, height: 100 });
assert.deepEqual(doc.root.childNodes.map((p) => [p.tag, p.rect.x, p.owningReactComponent, p.styles.zIndex, p.styles.overflow, p.styles.backgroundColor]), [['DIV', 0, '/', '0', 'hidden', 'rgb(255, 255, 255)'], ['DIV', 1640, '/two', '0', 'hidden', 'rgb(255, 255, 255)']]);
assert.equal(doc.root.childNodes[1].childNodes[0].childNodes[1].styles.position, 'absolute'); // fixed to its own page
assert.equal(doc.root.childNodes[1].childNodes[0].childNodes[0].rect.x, 1650);
assert.equal(doc.root.childNodes[0].childNodes[0].childNodes[0].text, 'Café ✓');
assert.deepEqual(Object.keys(doc.assets), ['Café ✓', 'Two']);
assert.deepEqual(doc.fonts.inter.usages, ['Café ✓', 'Two']);
assert.equal(doc.documentTitle, 'shop.test');
console.log('pages.mjs merges snapshots as expected');

// about(): a page's title, description and share picture from its HTML, attributes in any order, entities decoded.
assert.deepEqual(
  about(`<head><title>Old &amp; plain</title><meta content="Shop &#8211; hats" property="og:title"><meta name='description' content='Red &quot;hats&quot;'><meta property="og:image" content="/img/share.png"></head>`, 'https://shop.test/hats'),
  { title: 'Shop – hats', description: 'Red "hats"', image: 'https://shop.test/img/share.png' },
);
assert.deepEqual(about('<title>\n  Just a title </title>', 'https://shop.test/'), { title: 'Just a title', description: null, image: null });
console.log('pages.mjs reads a page about itself as expected');
